import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  NormalizedLogDocument,
  PiiMasker,
  REDIS_KEYS,
  REDIS_TTL_SECONDS,
  buildDailyLogIndexName,
} from '@csla/shared';
import { ElasticsearchClientService } from './infrastructure/clients/elasticsearch.service';
import { RedisService } from './infrastructure/clients/redis.service';

const MAX_BATCH_SIZE = 500;
const FLUSH_INTERVAL_MS = 1000;
const MAX_BUFFER_BACKPRESSURE = 5000;
const MAX_RETRY_ATTEMPTS = 3;

/**
 * High-Throughput Elasticsearch Bulk Writer with Mandatory PII Gate & Backpressure (STR-017).
 * - Guarantees 100% PII redaction (`raw_masked = true`, BR-04) prior to entering disk buffer.
 * - Flushes batches of 500 documents or every 1,000ms into daily time-series indices `logs-YYYY.MM.DD`.
 * - Applies backpressure at 5,000 queued docs to prevent container OOM under 100,000 events/min.
 */
@Injectable()
export class ElasticsearchBulkWriter implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ElasticsearchBulkWriter.name);
  private buffer: NormalizedLogDocument[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private inflightFlush: Promise<number> | null = null;

  constructor(
    private readonly esService: ElasticsearchClientService,
    private readonly redis: RedisService,
  ) {}

  onModuleInit(): void {
    this.flushTimer = setInterval(() => {
      if (this.buffer.length > 0 && !this.inflightFlush) {
        void this.flush();
      }
    }, FLUSH_INTERVAL_MS);
    this.flushTimer.unref?.();
    this.logger.log(
      `ElasticsearchBulkWriter ready (batchSize=${MAX_BATCH_SIZE}, flushInterval=${FLUSH_INTERVAL_MS}ms, backpressureCap=${MAX_BUFFER_BACKPRESSURE})`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    // Drain all remaining buffered documents before process exit
    while (this.buffer.length > 0 || this.inflightFlush) {
      await this.flush();
    }
    this.logger.log('ElasticsearchBulkWriter flushed all pending records and stopped');
  }

  /**
   * Enqueues a normalized document after enforcing mandatory PII masking (BR-04).
   * Applies natural backpressure if buffer reaches threshold.
   */
  async enqueue(doc: NormalizedLogDocument): Promise<void> {
    const safeDoc = doc.raw_masked ? doc : PiiMasker.maskDocument(doc);
    this.buffer.push(safeDoc);

    if (this.buffer.length >= MAX_BUFFER_BACKPRESSURE) {
      await this.flush();
    } else if (this.buffer.length >= MAX_BATCH_SIZE && !this.inflightFlush) {
      await this.flush();
    }
  }

  /**
   * Flushes all buffered documents in chunks of 500 via Elasticsearch `_bulk` API.
   */
  async flush(): Promise<number> {
    if (this.inflightFlush) {
      await this.inflightFlush;
    }
    if (this.buffer.length === 0) {
      return 0;
    }

    const work = this.drainBuffer();
    this.inflightFlush = work;
    try {
      return await work;
    } finally {
      this.inflightFlush = null;
    }
  }

  private async drainBuffer(): Promise<number> {
    let totalIndexed = 0;

    while (this.buffer.length > 0) {
      const chunk = this.buffer.splice(0, MAX_BATCH_SIZE);
      const indexed = await this.sendBulkWithRetry(chunk);
      totalIndexed += indexed;
    }

    return totalIndexed;
  }

  private async sendBulkWithRetry(docs: NormalizedLogDocument[]): Promise<number> {
    if (docs.length === 0) return 0;

    const operations: Array<Record<string, unknown>> = [];
    for (const doc of docs) {
      // Defensive double-check: never write unmasked document to Elasticsearch
      const masked = doc.raw_masked ? doc : PiiMasker.maskDocument(doc);
      const indexName = buildDailyLogIndexName(masked['@timestamp']);
      operations.push({ index: { _index: indexName } });
      operations.push(masked as unknown as Record<string, unknown>);
    }

    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt += 1) {
      try {
        const res = await this.esService.client.bulk({
          refresh: false,
          operations,
        });

        let failedCount = 0;
        if (res.errors && Array.isArray(res.items)) {
          for (const item of res.items) {
            if (item.index?.error) {
              failedCount += 1;
            }
          }
          if (failedCount > 0) {
            this.logger.warn(
              `Elasticsearch _bulk partial errors: ${failedCount}/${docs.length} failed`,
            );
          }
        }

        const successCount = docs.length - failedCount;
        if (successCount > 0) {
          await this.recordIngestMetrics(successCount);
        }
        return successCount;
      } catch (err) {
        lastError = err as Error;
        this.logger.warn(
          `Elasticsearch _bulk attempt ${attempt}/${MAX_RETRY_ATTEMPTS} failed: ${lastError.message}`,
        );
        if (attempt < MAX_RETRY_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, 250 * attempt));
        }
      }
    }

    throw lastError || new Error('Elasticsearch bulk indexing failed after retries');
  }

  private async recordIngestMetrics(count: number): Promise<void> {
    try {
      const minuteKey = this.buildMinuteBucketKey();
      const pipe = this.redis.client.pipeline();
      pipe.incrby(REDIS_KEYS.METRICS_INGESTED_COUNT, count);
      pipe.incrby(minuteKey, count);
      pipe.expire(minuteKey, REDIS_TTL_SECONDS.INGEST_WINDOW);
      await pipe.exec();
    } catch (err) {
      this.logger.warn(`Failed updating Redis ingest metrics: ${(err as Error).message}`);
    }
  }

  private buildMinuteBucketKey(date = new Date()): string {
    const yyyy = date.getUTCFullYear();
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const hh = String(date.getUTCHours()).padStart(2, '0');
    const mi = String(date.getUTCMinutes()).padStart(2, '0');
    return `${REDIS_KEYS.METRICS_INGEST_WINDOW_PREFIX}${yyyy}${mm}${dd}${hh}${mi}`;
  }
}
