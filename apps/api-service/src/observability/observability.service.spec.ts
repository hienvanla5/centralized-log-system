import assert from 'node:assert/strict';
import test from 'node:test';
import { ObservabilityService } from './observability.service';

test('ObservabilityService triggers diskHighWarning (>=80%) and backlogHighWarning (>=10000)', async () => {
  const mockKafkaCollector = {
    collect: async () => ({
      healthy: true,
      hotPathGroupLag: 4000,
      coldPathGroupLag: 7500,
      totalQueueBacklog: 11500,
      ingestionRatePerMin: 95000,
      rawLogsTotalMessages: 120000,
      dlqTopicMessages: 1000,
      partitions: [],
    }),
  };

  const mockStorageCollector = {
    collect: async () => ({
      elasticsearchHealthy: true,
      redisHealthy: true,
      totalIngested: 9000,
      dlq: {
        dlqCount: 1000,
        parseErrorCount: 1000,
        parseErrorRatePercent: 10,
      },
      alertSentCount: 5,
      elasticsearch: {
        status: 'green',
        totalDocs: 9000,
        storeSizeBytes: 5_242_880,
        diskTotalBytes: 100_000_000_000,
        diskAvailableBytes: 15_000_000_000,
        diskUsedPercent: 85,
        activeShards: 2,
        numberOfNodes: 1,
      },
    }),
  };

  const mockPrisma = {
    $queryRaw: async () => [{ '?column?': 1 }],
  };

  const mockConfig = {
    get: () => undefined,
  };

  const service = new ObservabilityService(
    mockKafkaCollector as never,
    mockStorageCollector as never,
    mockPrisma as never,
    mockConfig as never,
  );

  const metrics = await service.getMetrics(true);

  assert.equal(metrics.ingestionRatePerMin, 95000);
  assert.equal(metrics.kafkaLag.totalQueueBacklog, 11500);
  assert.equal(metrics.dlq.dlqCount, 1000);
  assert.equal(metrics.dlq.parseErrorRatePercent, 10);
  assert.equal(metrics.elasticsearch.diskUsedPercent, 85);
  assert.equal(metrics.alerts.diskHighWarning, true);
  assert.equal(metrics.alerts.backlogHighWarning, true);
  assert.equal(metrics.serviceHealth.kafka, true);
  assert.equal(metrics.serviceHealth.postgres, true);
  assert.equal(metrics.history.length, 1);
});

test('ObservabilityService keeps warnings false when disk < 80% and backlog < 10000', async () => {
  const service = new ObservabilityService(
    {
      collect: async () => ({
        healthy: true,
        hotPathGroupLag: 0,
        coldPathGroupLag: 12,
        totalQueueBacklog: 12,
        ingestionRatePerMin: 1200,
        rawLogsTotalMessages: 20000,
        dlqTopicMessages: 40,
        partitions: [],
      }),
    } as never,
    {
      collect: async () => ({
        elasticsearchHealthy: true,
        redisHealthy: true,
        totalIngested: 19960,
        dlq: {
          dlqCount: 40,
          parseErrorCount: 40,
          parseErrorRatePercent: 0.2,
        },
        alertSentCount: 1,
        elasticsearch: {
          status: 'green',
          totalDocs: 19960,
          storeSizeBytes: 1_048_576,
          diskTotalBytes: 100_000_000_000,
          diskAvailableBytes: 70_000_000_000,
          diskUsedPercent: 30,
          activeShards: 2,
          numberOfNodes: 1,
        },
      }),
    } as never,
    { $queryRaw: async () => [{ '?column?': 1 }] } as never,
    { get: () => undefined } as never,
  );

  const metrics = await service.getMetrics(true);
  assert.equal(metrics.alerts.diskHighWarning, false);
  assert.equal(metrics.alerts.backlogHighWarning, false);
});
