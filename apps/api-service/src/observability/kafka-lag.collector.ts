import { Injectable, Logger } from '@nestjs/common';
import {
  KAFKA_CONSUMER_GROUPS,
  KAFKA_TOPICS,
  REDIS_KEYS,
} from '@csla/shared';
import { KafkaAdminService } from '../infrastructure/clients/kafka-admin.service';
import { RedisService } from '../infrastructure/clients/redis.service';

export interface KafkaLagSnapshot {
  healthy: boolean;
  hotPathGroupLag: number;
  coldPathGroupLag: number;
  totalQueueBacklog: number;
  ingestionRatePerMin: number;
  rawLogsTotalMessages: number;
  dlqTopicMessages: number;
  partitions: Array<{
    partition: number;
    highOffset: number;
    hotCommitted: number;
    coldCommitted: number;
    hotLag: number;
    coldLag: number;
  }>;
}

/**
 * Kafka Consumer Lag & Ingestion Throughput Collector (API-016 / FR-08 / BR-10).
 * Reads real partition high-watermarks & committed group offsets via KafkaJS Admin API
 * for both independent consumer groups (`alert-hot-path-group` & `log-worker-cold-path-group`)
 * and combines Redis sliding minute buckets with Kafka offset deltas for responsive events/min.
 */
@Injectable()
export class KafkaLagCollector {
  private readonly logger = new Logger(KafkaLagCollector.name);
  private lastSampleAtMs = 0;
  private lastRawLogsTotal = 0;

  constructor(
    private readonly kafkaAdmin: KafkaAdminService,
    private readonly redis: RedisService,
  ) {}

  async collect(): Promise<KafkaLagSnapshot> {
    try {
      const admin = await this.kafkaAdmin.getAdmin();
      const topics = await admin.listTopics();
      const hasRawLogs = topics.includes(KAFKA_TOPICS.RAW_LOGS);
      const hasDlq = topics.includes(KAFKA_TOPICS.DEAD_LETTER_QUEUE);

      const [rawOffsets, dlqOffsets, hotGroupOffsets, coldGroupOffsets, redisRate] =
        await Promise.all([
          hasRawLogs ? admin.fetchTopicOffsets(KAFKA_TOPICS.RAW_LOGS) : Promise.resolve([]),
          hasDlq
            ? admin.fetchTopicOffsets(KAFKA_TOPICS.DEAD_LETTER_QUEUE)
            : Promise.resolve([]),
          hasRawLogs
            ? admin
                .fetchOffsets({
                  groupId: KAFKA_CONSUMER_GROUPS.ALERT_HOT_PATH,
                  topics: [KAFKA_TOPICS.RAW_LOGS],
                })
                .catch(() => [])
            : Promise.resolve([]),
          hasRawLogs
            ? admin
                .fetchOffsets({
                  groupId: KAFKA_CONSUMER_GROUPS.LOG_WORKER_COLD_PATH,
                  topics: [KAFKA_TOPICS.RAW_LOGS],
                })
                .catch(() => [])
            : Promise.resolve([]),
          this.readRedisSlidingRatePerMin(),
        ]);

      const hotOffsetByPart = this.indexGroupOffsets(hotGroupOffsets, KAFKA_TOPICS.RAW_LOGS);
      const coldOffsetByPart = this.indexGroupOffsets(coldGroupOffsets, KAFKA_TOPICS.RAW_LOGS);

      let hotPathGroupLag = 0;
      let coldPathGroupLag = 0;
      let rawLogsTotalMessages = 0;
      const partitions: KafkaLagSnapshot['partitions'] = [];

      for (const part of rawOffsets) {
        const high = this.safeInt(part.high);
        const low = this.safeInt(part.low);
        const partMessages = Math.max(0, high - low);
        rawLogsTotalMessages += partMessages;

        const hotCommitted = hotOffsetByPart.get(part.partition) ?? -1;
        const coldCommitted = coldOffsetByPart.get(part.partition) ?? -1;

        const hotLag = this.computePartitionLag(high, low, hotCommitted);
        const coldLag = this.computePartitionLag(high, low, coldCommitted);

        hotPathGroupLag += hotLag;
        coldPathGroupLag += coldLag;

        partitions.push({
          partition: part.partition,
          highOffset: high,
          hotCommitted,
          coldCommitted,
          hotLag,
          coldLag,
        });
      }

      const dlqTopicMessages = dlqOffsets.reduce((sum, p) => {
        return sum + Math.max(0, this.safeInt(p.high) - this.safeInt(p.low));
      }, 0);

      // Compute Kafka offset delta rate per minute for immediate burst responsiveness
      const nowMs = Date.now();
      let kafkaDeltaRatePerMin = 0;
      if (this.lastSampleAtMs > 0 && rawLogsTotalMessages >= this.lastRawLogsTotal) {
        const elapsedSec = (nowMs - this.lastSampleAtMs) / 1000;
        if (elapsedSec >= 1) {
          const deltaMsgs = rawLogsTotalMessages - this.lastRawLogsTotal;
          kafkaDeltaRatePerMin = Math.round((deltaMsgs / elapsedSec) * 60);
        }
      }
      this.lastSampleAtMs = nowMs;
      this.lastRawLogsTotal = rawLogsTotalMessages;

      const ingestionRatePerMin = Math.max(redisRate, kafkaDeltaRatePerMin);

      return {
        healthy: true,
        hotPathGroupLag,
        coldPathGroupLag,
        totalQueueBacklog: hotPathGroupLag + coldPathGroupLag,
        ingestionRatePerMin,
        rawLogsTotalMessages,
        dlqTopicMessages,
        partitions: partitions.sort((a, b) => a.partition - b.partition),
      };
    } catch (error) {
      this.logger.warn(
        `KafkaLagCollector collection warning: ${(error as Error).message}`,
      );
      const fallbackRate = await this.readRedisSlidingRatePerMin();
      return {
        healthy: false,
        hotPathGroupLag: 0,
        coldPathGroupLag: 0,
        totalQueueBacklog: 0,
        ingestionRatePerMin: fallbackRate,
        rawLogsTotalMessages: this.lastRawLogsTotal,
        dlqTopicMessages: 0,
        partitions: [],
      };
    }
  }

  private indexGroupOffsets(
    groupOffsets: Array<{
      topic: string;
      partitions: Array<{ partition: number; offset: string }>;
    }>,
    topicName: string,
  ): Map<number, number> {
    const map = new Map<number, number>();
    const entry = groupOffsets.find((t) => t.topic === topicName);
    if (!entry) return map;
    for (const p of entry.partitions) {
      map.set(p.partition, this.safeInt(p.offset));
    }
    return map;
  }

  private computePartitionLag(high: number, low: number, committed: number): number {
    if (high <= low) return 0;
    if (committed < 0) {
      // Group has not committed yet for this partition
      return Math.max(0, high - low);
    }
    return Math.max(0, high - committed);
  }

  /**
   * Computes a smooth 60-second sliding ingestion rate from Redis UTC minute buckets
   * (`metrics:ingest_min:<YYYYMMDDHHmm>` written by `log-worker-service`).
   */
  private async readRedisSlidingRatePerMin(): Promise<number> {
    try {
      const now = new Date();
      const prev = new Date(now.getTime() - 60_000);
      const currKey = this.buildMinuteBucketKey(now);
      const prevKey = this.buildMinuteBucketKey(prev);
      const [currRaw, prevRaw] = await this.redis.client.mget(currKey, prevKey);
      const currCount = Number(currRaw || 0);
      const prevCount = Number(prevRaw || 0);
      const secondsElapsed = now.getUTCSeconds() + now.getUTCMilliseconds() / 1000;
      const prevWeight = Math.max(0, (60 - secondsElapsed) / 60);
      return Math.round(currCount + prevCount * prevWeight);
    } catch {
      return 0;
    }
  }

  private buildMinuteBucketKey(date: Date): string {
    const yyyy = date.getUTCFullYear();
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const hh = String(date.getUTCHours()).padStart(2, '0');
    const mi = String(date.getUTCMinutes()).padStart(2, '0');
    return `${REDIS_KEYS.METRICS_INGEST_WINDOW_PREFIX}${yyyy}${mm}${dd}${hh}${mi}`;
  }

  private safeInt(raw: string | number | undefined): number {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
}
