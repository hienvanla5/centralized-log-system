import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import type { ObservabilityMetricsDto } from '@csla/shared';
import { PrismaService } from '../infrastructure/clients/prisma.service';
import { KafkaLagCollector } from './kafka-lag.collector';
import { StorageHealthCollector } from './storage-health.collector';

export interface ObservabilityHistoryPoint {
  timestamp: string;
  ingestionRatePerMin: number;
  hotPathGroupLag: number;
  coldPathGroupLag: number;
  totalQueueBacklog: number;
  dlqCount: number;
  parseErrorRatePercent: number;
  diskUsedPercent: number;
}

export interface ObservabilityMetricsResponseDto extends ObservabilityMetricsDto {
  collectedAgeMs: number;
  refreshIntervalSeconds: number;
  thresholds: {
    diskWarnPercent: number;
    backlogWarnThreshold: number;
  };
  serviceHealth: {
    kafka: boolean;
    elasticsearch: boolean;
    redis: boolean;
    postgres: boolean;
  };
  alertSentCount: number;
  history: ObservabilityHistoryPoint[];
}

const REFRESH_INTERVAL_MS = 5000;
const MAX_HISTORY_POINTS = 60;

/**
 * Pipeline Self-Observability Aggregator Service (API-018 / FR-08 / BR-10 / TC-F08 / TC-NFR05).
 * Polls KafkaLagCollector & StorageHealthCollector every 5 seconds (strictly <= 10s SLA),
 * triggers health warning flags when Elasticsearch disk >= 80% or Kafka backlog >= threshold,
 * and maintains a 5-minute ring buffer for real-time Recharts streaming charts on `/observability`.
 */
@Injectable()
export class ObservabilityService implements OnModuleInit {
  private readonly logger = new Logger(ObservabilityService.name);
  private readonly diskWarnPercent: number;
  private readonly backlogWarnThreshold: number;

  private latestSnapshot: Omit<ObservabilityMetricsResponseDto, 'collectedAgeMs' | 'history'> | null =
    null;
  private lastCollectedAtMs = 0;
  private collecting = false;
  private readonly history: ObservabilityHistoryPoint[] = [];

  constructor(
    private readonly kafkaLagCollector: KafkaLagCollector,
    private readonly storageHealthCollector: StorageHealthCollector,
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    this.diskWarnPercent = Number(configService.get<string>('OBS_DISK_WARN_PERCENT') || 80);
    this.backlogWarnThreshold = Number(
      configService.get<string>('OBS_BACKLOG_WARN_THRESHOLD') || 10000,
    );
  }

  async onModuleInit(): Promise<void> {
    // Non-blocking initial warmup so API starts fast and has immediate metrics
    void this.collectMetrics();
  }

  @Interval(REFRESH_INTERVAL_MS)
  async handleScheduledCollection(): Promise<void> {
    await this.collectMetrics();
  }

  async getMetrics(forceRefresh = false): Promise<ObservabilityMetricsResponseDto> {
    const staleMs = Date.now() - this.lastCollectedAtMs;
    if (forceRefresh || !this.latestSnapshot || staleMs > REFRESH_INTERVAL_MS * 2) {
      await this.collectMetrics();
    }

    if (!this.latestSnapshot) {
      return this.buildEmptyResponse();
    }

    return {
      ...this.latestSnapshot,
      collectedAgeMs: Math.max(0, Date.now() - this.lastCollectedAtMs),
      history: [...this.history],
    };
  }

  async collectMetrics(): Promise<void> {
    if (this.collecting) return;
    this.collecting = true;

    try {
      const kafka = await this.kafkaLagCollector.collect();
      const [storage, pgHealthy] = await Promise.all([
        this.storageHealthCollector.collect(kafka.dlqTopicMessages),
        this.checkPostgresHealth(),
      ]);

      const nowIso = new Date().toISOString();
      const diskHighWarning = storage.elasticsearch.diskUsedPercent >= this.diskWarnPercent;
      const backlogHighWarning = kafka.totalQueueBacklog >= this.backlogWarnThreshold;

      if (diskHighWarning) {
        this.logger.warn(
          `[BR-10 HEALTH ALERT] Elasticsearch disk utilization ${storage.elasticsearch.diskUsedPercent}% >= ${this.diskWarnPercent}% threshold`,
        );
      }
      if (backlogHighWarning) {
        this.logger.warn(
          `[BR-10 HEALTH ALERT] Kafka Queue Backlog ${kafka.totalQueueBacklog} >= ${this.backlogWarnThreshold} threshold`,
        );
      }

      this.latestSnapshot = {
        timestamp: nowIso,
        ingestionRatePerMin: kafka.ingestionRatePerMin,
        totalIngested: storage.totalIngested,
        kafkaLag: {
          hotPathGroupLag: kafka.hotPathGroupLag,
          coldPathGroupLag: kafka.coldPathGroupLag,
          totalQueueBacklog: kafka.totalQueueBacklog,
        },
        dlq: {
          dlqCount: storage.dlq.dlqCount,
          parseErrorRatePercent: storage.dlq.parseErrorRatePercent,
        },
        elasticsearch: {
          status: storage.elasticsearch.status,
          totalDocs: storage.elasticsearch.totalDocs,
          storeSizeBytes: storage.elasticsearch.storeSizeBytes,
          diskUsedPercent: storage.elasticsearch.diskUsedPercent,
          activeShards: storage.elasticsearch.activeShards,
        },
        alerts: {
          diskHighWarning,
          backlogHighWarning,
        },
        refreshIntervalSeconds: REFRESH_INTERVAL_MS / 1000,
        thresholds: {
          diskWarnPercent: this.diskWarnPercent,
          backlogWarnThreshold: this.backlogWarnThreshold,
        },
        serviceHealth: {
          kafka: kafka.healthy,
          elasticsearch: storage.elasticsearchHealthy,
          redis: storage.redisHealthy,
          postgres: pgHealthy,
        },
        alertSentCount: storage.alertSentCount,
      };

      this.lastCollectedAtMs = Date.now();
      this.history.push({
        timestamp: nowIso,
        ingestionRatePerMin: kafka.ingestionRatePerMin,
        hotPathGroupLag: kafka.hotPathGroupLag,
        coldPathGroupLag: kafka.coldPathGroupLag,
        totalQueueBacklog: kafka.totalQueueBacklog,
        dlqCount: storage.dlq.dlqCount,
        parseErrorRatePercent: storage.dlq.parseErrorRatePercent,
        diskUsedPercent: storage.elasticsearch.diskUsedPercent,
      });

      if (this.history.length > MAX_HISTORY_POINTS) {
        this.history.splice(0, this.history.length - MAX_HISTORY_POINTS);
      }
    } catch (error) {
      this.logger.warn(
        `Observability collection tick failed: ${(error as Error).message}`,
      );
    } finally {
      this.collecting = false;
    }
  }

  private async checkPostgresHealth(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  private buildEmptyResponse(): ObservabilityMetricsResponseDto {
    return {
      timestamp: new Date().toISOString(),
      ingestionRatePerMin: 0,
      totalIngested: 0,
      kafkaLag: {
        hotPathGroupLag: 0,
        coldPathGroupLag: 0,
        totalQueueBacklog: 0,
      },
      dlq: {
        dlqCount: 0,
        parseErrorRatePercent: 0,
      },
      elasticsearch: {
        status: 'unknown',
        totalDocs: 0,
        storeSizeBytes: 0,
        diskUsedPercent: 0,
        activeShards: 0,
      },
      alerts: {
        diskHighWarning: false,
        backlogHighWarning: false,
      },
      collectedAgeMs: 0,
      refreshIntervalSeconds: REFRESH_INTERVAL_MS / 1000,
      thresholds: {
        diskWarnPercent: this.diskWarnPercent,
        backlogWarnThreshold: this.backlogWarnThreshold,
      },
      serviceHealth: {
        kafka: false,
        elasticsearch: false,
        redis: false,
        postgres: false,
      },
      alertSentCount: 0,
      history: [],
    };
  }
}
