import crypto from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  REDIS_KEYS,
  REDIS_TTL_SECONDS,
  type LogSearchResponseDto,
  type LogSeverity,
} from '@csla/shared';
import { RedisService } from '../infrastructure/clients/redis.service';
import type { SearchLogsDto } from './dto/search-logs.dto';
import {
  ElasticsearchSearchAdapter,
  type LogFacetsDto,
  type NormalizedSearchCriteria,
} from './elasticsearch-search.adapter';

export interface PaginatedLogSearchResponseDto extends LogSearchResponseDto {
  page: number;
  pageSize: number;
}

interface CachedSearchPayload {
  total: number;
  items: PaginatedLogSearchResponseDto['items'];
  histogram: PaginatedLogSearchResponseDto['histogram'];
  page: number;
  pageSize: number;
}

@Injectable()
export class LogsService {
  private readonly logger = new Logger(LogsService.name);

  constructor(
    private readonly esSearchAdapter: ElasticsearchSearchAdapter,
    private readonly redisService: RedisService,
  ) {}

  normalizeCriteria(dto: SearchLogsDto): NormalizedSearchCriteria {
    const severities: LogSeverity[] = [];
    if (dto.severity) {
      severities.push(dto.severity);
    }
    if (dto.severities?.length) {
      for (const s of dto.severities) {
        if (!severities.includes(s)) severities.push(s);
      }
    }

    const query = dto.query?.trim() || undefined;
    const host = dto.host?.trim() || undefined;
    const serviceName = (dto.service_name ?? dto.serviceName)?.trim() || undefined;
    const traceId = (dto.trace_id ?? dto.traceId)?.trim() || undefined;
    const errorCode = (dto.error_code ?? dto.errorCode)?.trim() || undefined;
    const from = dto.from?.trim() || undefined;
    const to = dto.to?.trim() || undefined;

    return {
      query,
      host,
      service_name: serviceName,
      severities: severities.length > 0 ? severities.sort() : undefined,
      trace_id: traceId,
      error_code: errorCode,
      from,
      to,
      page: dto.page ?? 1,
      pageSize: dto.pageSize ?? 25,
    };
  }

  /**
   * Builds deterministic Redis cache key `search:{sha256(canonicalCriteria)}` (Figure 3.7 / BR-07).
   */
  buildCacheKey(criteria: NormalizedSearchCriteria): string {
    const canonical = {
      error_code: criteria.error_code ?? null,
      from: criteria.from ?? null,
      host: criteria.host ?? null,
      page: criteria.page,
      pageSize: criteria.pageSize,
      query: criteria.query ?? null,
      service_name: criteria.service_name ?? null,
      severities: criteria.severities ?? null,
      to: criteria.to ?? null,
      trace_id: criteria.trace_id ?? null,
    };
    const digest = crypto
      .createHash('sha256')
      .update(JSON.stringify(canonical))
      .digest('hex');
    return `${REDIS_KEYS.SEARCH_CACHE_PREFIX}${digest}`;
  }

  /**
   * Executes log search with Redis 30s Cache-Aside (alt [Cache Hit / Cache Miss] — Figure 3.7).
   */
  async search(dto: SearchLogsDto): Promise<PaginatedLogSearchResponseDto> {
    const startedAt = Date.now();
    const criteria = this.normalizeCriteria(dto);
    const cacheKey = this.buildCacheKey(criteria);

    // 1. alt [Cache Hit]: Check Redis `search:{sha256}` first
    try {
      const cachedRaw = await this.redisService.client.get(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as CachedSearchPayload;
        return {
          total: cached.total,
          tookMs: Math.max(Date.now() - startedAt, 1),
          cacheHit: true,
          items: cached.items,
          histogram: cached.histogram,
          page: cached.page,
          pageSize: cached.pageSize,
        };
      }
    } catch (error) {
      this.logger.warn(
        `Redis cache GET bypassed for ${cacheKey}: ${(error as Error).message}`,
      );
    }

    // 2. alt [Cache Miss]: Query Elasticsearch Query DSL + auto_date_histogram (0% PostgreSQL)
    const esResult = await this.esSearchAdapter.searchLogs(criteria);
    const payload: CachedSearchPayload = {
      total: esResult.total,
      items: esResult.items,
      histogram: esResult.histogram,
      page: criteria.page,
      pageSize: criteria.pageSize,
    };

    // 3. Populate Redis with SETEX search:{hash} 30
    try {
      await this.redisService.client.setex(
        cacheKey,
        REDIS_TTL_SECONDS.SEARCH_CACHE,
        JSON.stringify(payload),
      );
    } catch (error) {
      this.logger.warn(
        `Redis cache SETEX bypassed for ${cacheKey}: ${(error as Error).message}`,
      );
    }

    return {
      ...payload,
      tookMs: Math.max(Date.now() - startedAt, esResult.esTookMs),
      cacheHit: false,
    };
  }

  async getFacets(): Promise<LogFacetsDto> {
    return this.esSearchAdapter.getFacets();
  }
}
