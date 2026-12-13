import { Injectable, Logger } from '@nestjs/common';
import { REDIS_KEYS } from '@csla/shared';
import { ElasticsearchClientService } from '../infrastructure/clients/elasticsearch.service';
import { RedisService } from '../infrastructure/clients/redis.service';

export interface StorageHealthSnapshot {
  elasticsearchHealthy: boolean;
  redisHealthy: boolean;
  totalIngested: number;
  dlq: {
    dlqCount: number;
    parseErrorCount: number;
    parseErrorRatePercent: number;
  };
  alertSentCount: number;
  elasticsearch: {
    status: string;
    totalDocs: number;
    storeSizeBytes: number;
    diskTotalBytes: number;
    diskAvailableBytes: number;
    diskUsedPercent: number;
    activeShards: number;
    numberOfNodes: number;
  };
}

/**
 * Elasticsearch Cluster Storage & DLQ/Parse-Error Health Collector (API-017 / FR-08 / BR-05 / BR-10).
 * Aggregates real disk utilization, shard health, indexed log counts from Elasticsearch Stats API
 * and live worker ingestion / DLQ / parse error counters from Redis 7.
 */
@Injectable()
export class StorageHealthCollector {
  private readonly logger = new Logger(StorageHealthCollector.name);

  constructor(
    private readonly es: ElasticsearchClientService,
    private readonly redis: RedisService,
  ) {}

  async collect(kafkaDlqMessages = 0): Promise<StorageHealthSnapshot> {
    const [esHealth, esIndexStats, esNodeFs, redisCounters] = await Promise.all([
      this.fetchEsClusterHealth(),
      this.fetchEsLogIndexStats(),
      this.fetchEsDiskUsage(),
      this.fetchRedisCounters(),
    ]);

    const totalIngested = Math.max(redisCounters.ingestedCount, esIndexStats.totalDocs);
    const dlqCount = Math.max(redisCounters.dlqCount, kafkaDlqMessages);
    const parseErrorCount = Math.max(redisCounters.parseErrorCount, dlqCount);
    const denominator = totalIngested + dlqCount;
    const parseErrorRatePercent =
      denominator > 0
        ? Math.round((dlqCount / denominator) * 10_000) / 100
        : 0;

    return {
      elasticsearchHealthy: esHealth.healthy,
      redisHealthy: redisCounters.healthy,
      totalIngested,
      dlq: {
        dlqCount,
        parseErrorCount,
        parseErrorRatePercent,
      },
      alertSentCount: redisCounters.alertSentCount,
      elasticsearch: {
        status: esHealth.status,
        totalDocs: esIndexStats.totalDocs,
        storeSizeBytes: esIndexStats.storeSizeBytes,
        diskTotalBytes: esNodeFs.totalBytes,
        diskAvailableBytes: esNodeFs.availableBytes,
        diskUsedPercent: esNodeFs.usedPercent,
        activeShards: esHealth.activeShards,
        numberOfNodes: esHealth.numberOfNodes,
      },
    };
  }

  private async fetchEsClusterHealth(): Promise<{
    healthy: boolean;
    status: string;
    activeShards: number;
    numberOfNodes: number;
  }> {
    try {
      const health = await this.es.client.cluster.health();
      return {
        healthy: health.status === 'green' || health.status === 'yellow',
        status: health.status,
        activeShards: health.active_shards ?? 0,
        numberOfNodes: health.number_of_nodes ?? 0,
      };
    } catch (error) {
      this.logger.warn(`ES cluster.health warning: ${(error as Error).message}`);
      return {
        healthy: false,
        status: 'unreachable',
        activeShards: 0,
        numberOfNodes: 0,
      };
    }
  }

  private async fetchEsLogIndexStats(): Promise<{
    totalDocs: number;
    storeSizeBytes: number;
  }> {
    try {
      const stats = await this.es.client.indices.stats({
        index: 'logs-*,-logs-cold-sim-*',
        metric: ['docs', 'store'],
      });
      const primaries = stats._all?.primaries;
      return {
        totalDocs: primaries?.docs?.count ?? 0,
        storeSizeBytes: primaries?.store?.size_in_bytes ?? 0,
      };
    } catch (error) {
      this.logger.warn(`ES indices.stats warning: ${(error as Error).message}`);
      return { totalDocs: 0, storeSizeBytes: 0 };
    }
  }

  private async fetchEsDiskUsage(): Promise<{
    totalBytes: number;
    availableBytes: number;
    usedPercent: number;
  }> {
    try {
      const nodesStats = await this.es.client.nodes.stats({ metric: ['fs'] });
      const nodes = Object.values(nodesStats.nodes ?? {});
      let totalBytes = 0;
      let availableBytes = 0;

      for (const node of nodes) {
        const fsTotal = node.fs?.total;
        if (fsTotal) {
          totalBytes += Number(fsTotal.total_in_bytes ?? 0);
          availableBytes += Number(fsTotal.available_in_bytes ?? 0);
        }
      }

      const usedPercent =
        totalBytes > 0
          ? Math.round(((totalBytes - availableBytes) / totalBytes) * 10_000) / 100
          : 0;

      return { totalBytes, availableBytes, usedPercent };
    } catch (error) {
      this.logger.warn(`ES nodes.stats(fs) warning: ${(error as Error).message}`);
      return { totalBytes: 0, availableBytes: 0, usedPercent: 0 };
    }
  }

  private async fetchRedisCounters(): Promise<{
    healthy: boolean;
    ingestedCount: number;
    dlqCount: number;
    parseErrorCount: number;
    alertSentCount: number;
  }> {
    try {
      const [ingested, dlq, parseErr, alertsSent] = await this.redis.client.mget(
        REDIS_KEYS.METRICS_INGESTED_COUNT,
        REDIS_KEYS.METRICS_DLQ_COUNT,
        REDIS_KEYS.METRICS_PARSE_ERROR_COUNT,
        REDIS_KEYS.METRICS_ALERT_SENT_COUNT,
      );
      return {
        healthy: true,
        ingestedCount: Number(ingested || 0),
        dlqCount: Number(dlq || 0),
        parseErrorCount: Number(parseErr || 0),
        alertSentCount: Number(alertsSent || 0),
      };
    } catch (error) {
      this.logger.warn(`Redis metrics mget warning: ${(error as Error).message}`);
      return {
        healthy: false,
        ingestedCount: 0,
        dlqCount: 0,
        parseErrorCount: 0,
        alertSentCount: 0,
      };
    }
  }
}
