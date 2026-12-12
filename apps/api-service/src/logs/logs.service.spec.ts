import assert from 'node:assert/strict';
import test from 'node:test';
import { REDIS_TTL_SECONDS } from '@csla/shared';
import type { RedisService } from '../infrastructure/clients/redis.service';
import type { ElasticsearchSearchAdapter, EsSearchResult } from './elasticsearch-search.adapter';
import { LogsService } from './logs.service';

test('LogsService produces identical deterministic search:{sha256} key regardless of alias/whitespace', () => {
  const service = new LogsService(
    {} as ElasticsearchSearchAdapter,
    {} as RedisService,
  );

  const key1 = service.buildCacheKey(
    service.normalizeCriteria({
      query: '  TIMEOUT  ',
      host: 'srv-payment-01',
      service_name: 'payment-service',
      severity: 'FATAL',
    }),
  );
  const key2 = service.buildCacheKey(
    service.normalizeCriteria({
      serviceName: 'payment-service',
      host: 'srv-payment-01',
      severities: ['FATAL'],
      query: 'TIMEOUT',
      page: 1,
      pageSize: 25,
    }),
  );

  assert.match(key1, /^search:[a-f0-9]{64}$/);
  assert.equal(key1, key2);
});

test('LogsService executes Cache Miss -> SETEX 30s -> Cache Hit bypassing Elasticsearch (BR-07)', async () => {
  let esCalls = 0;
  const store = new Map<string, { value: string; ttl: number }>();

  const mockEsAdapter = {
    searchLogs: async (): Promise<EsSearchResult> => {
      esCalls += 1;
      return {
        total: 42,
        esTookMs: 12,
        items: [
          {
            '@timestamp': '2026-12-12T15:00:00.000Z',
            host: 'srv-payment-01',
            service_name: 'payment-service',
            severity: 'FATAL',
            trace_id: 'tr-cache-test',
            error_code: 'ERR_PAYMENT_GATEWAY_TIMEOUT',
            message: 'Payment gateway timeout',
            raw_masked: true,
          },
        ],
        histogram: [{ timestamp: '2026-12-12T15:00:00.000Z', count: 42, errorCount: 42 }],
      };
    },
  } as unknown as ElasticsearchSearchAdapter;

  const mockRedis = {
    client: {
      get: async (key: string) => store.get(key)?.value ?? null,
      setex: async (key: string, ttl: number, value: string) => {
        store.set(key, { value, ttl });
        return 'OK';
      },
    },
  } as unknown as RedisService;

  const service = new LogsService(mockEsAdapter, mockRedis);

  const first = await service.search({ query: 'TIMEOUT', host: 'srv-payment-01' });
  assert.equal(first.cacheHit, false);
  assert.equal(first.total, 42);
  assert.equal(esCalls, 1);

  const keys = [...store.keys()];
  assert.equal(keys.length, 1);
  assert.match(keys[0], /^search:[a-f0-9]{64}$/);
  assert.equal(store.get(keys[0])?.ttl, REDIS_TTL_SECONDS.SEARCH_CACHE);

  const second = await service.search({ query: 'TIMEOUT', host: 'srv-payment-01' });
  assert.equal(second.cacheHit, true);
  assert.equal(second.total, 42);
  assert.equal(esCalls, 1, 'Second identical query within 30s must NOT hit Elasticsearch');
});
