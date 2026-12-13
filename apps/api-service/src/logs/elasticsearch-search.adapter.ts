import { Injectable, Logger } from '@nestjs/common';
import {
  ELASTICSEARCH_CONSTANTS,
  type HistogramBucketDto,
  type LogSeverity,
  type NormalizedLogDocument,
} from '@csla/shared';
import { ElasticsearchClientService } from '../infrastructure/clients/elasticsearch.service';

export interface NormalizedSearchCriteria {
  query?: string;
  host?: string;
  service_name?: string;
  severities?: LogSeverity[];
  trace_id?: string;
  error_code?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface EsSearchResult {
  total: number;
  esTookMs: number;
  items: NormalizedLogDocument[];
  histogram: HistogramBucketDto[];
}

export interface LogFacetsDto {
  hosts: string[];
  services: string[];
  severities: string[];
  errorCodes: string[];
}

interface EsHistogramBucketRaw {
  key: number;
  key_as_string?: string;
  doc_count: number;
  error_count?: { doc_count?: number };
}

interface EsTermsBucketRaw {
  key: string;
  doc_count: number;
}

function escapeWildcardValue(value: string): string {
  return value.replace(/([*?\\])/g, '\\$1');
}

/**
 * GoF Adapter Pattern (Table 3.14):
 * Wraps Elasticsearch 8.x Query DSL compilation & `auto_date_histogram` aggregation
 * strictly against `logs-*` indices (0% PostgreSQL log queries per BR-01 & ADR-03).
 */
@Injectable()
export class ElasticsearchSearchAdapter {
  private readonly logger = new Logger(ElasticsearchSearchAdapter.name);
  private readonly indexPattern = `${ELASTICSEARCH_CONSTANTS.INDEX_PREFIX}*,-logs-cold-sim-*`;

  constructor(private readonly esClientService: ElasticsearchClientService) {}

  async searchLogs(criteria: NormalizedSearchCriteria): Promise<EsSearchResult> {
    const mustClauses: Record<string, unknown>[] = [];
    const filterClauses: Record<string, unknown>[] = [];

    if (criteria.query) {
      const q = criteria.query;
      const shouldClauses: Record<string, unknown>[] = [
        {
          simple_query_string: {
            query: q,
            fields: ['message^2', 'error_code^2', 'trace_id', 'service_name', 'host'],
            default_operator: 'AND',
            lenient: true,
          },
        },
      ];

      if (!/\s/.test(q)) {
        shouldClauses.push(
          {
            wildcard: {
              error_code: {
                value: `*${escapeWildcardValue(q)}*`,
                case_insensitive: true,
              },
            },
          },
          {
            term: {
              trace_id: {
                value: q,
                case_insensitive: true,
              },
            },
          },
        );
      }

      mustClauses.push({
        bool: {
          should: shouldClauses,
          minimum_should_match: 1,
        },
      });
    }

    if (criteria.host) {
      filterClauses.push({ term: { host: criteria.host } });
    }
    if (criteria.service_name) {
      filterClauses.push({ term: { service_name: criteria.service_name } });
    }
    if (criteria.severities && criteria.severities.length > 0) {
      filterClauses.push(
        criteria.severities.length === 1
          ? { term: { severity: criteria.severities[0] } }
          : { terms: { severity: criteria.severities } },
      );
    }
    if (criteria.trace_id) {
      filterClauses.push({ term: { trace_id: criteria.trace_id } });
    }
    if (criteria.error_code) {
      filterClauses.push({ term: { error_code: criteria.error_code } });
    }
    if (criteria.from || criteria.to) {
      const rangeBody: Record<string, string> = {};
      if (criteria.from) rangeBody.gte = criteria.from;
      if (criteria.to) rangeBody.lte = criteria.to;
      filterClauses.push({ range: { '@timestamp': rangeBody } });
    }

    const queryDsl =
      mustClauses.length === 0 && filterClauses.length === 0
        ? { match_all: {} }
        : {
            bool: {
              ...(mustClauses.length > 0 ? { must: mustClauses } : {}),
              ...(filterClauses.length > 0 ? { filter: filterClauses } : {}),
            },
          };

    const offset = (criteria.page - 1) * criteria.pageSize;

    try {
      const response = await this.esClientService.client.search<NormalizedLogDocument>({
        index: this.indexPattern,
        ignore_unavailable: true,
        allow_no_indices: true,
        from: offset,
        size: criteria.pageSize,
        track_total_hits: true,
        query: queryDsl as never,
        sort: [{ '@timestamp': { order: 'desc', unmapped_type: 'date' } }] as never,
        aggs: {
          timeline: {
            auto_date_histogram: {
              field: '@timestamp',
              buckets: 24,
            },
            aggs: {
              error_count: {
                filter: {
                  terms: {
                    severity: ['ERROR', 'CRITICAL', 'FATAL'],
                  },
                },
              },
            },
          },
        } as never,
      });

      const rawTotal = response.hits.total;
      const total = typeof rawTotal === 'number' ? rawTotal : (rawTotal?.value ?? 0);

      const items: NormalizedLogDocument[] = response.hits.hits
        .map((hit) => hit._source)
        .filter((doc): doc is NormalizedLogDocument => Boolean(doc));

      const timelineAgg = (
        response.aggregations as { timeline?: { buckets?: EsHistogramBucketRaw[] } } | undefined
      )?.timeline;

      const histogram: HistogramBucketDto[] = (timelineAgg?.buckets ?? []).map((bucket) => ({
        timestamp: bucket.key_as_string ?? new Date(bucket.key).toISOString(),
        count: bucket.doc_count,
        errorCount: bucket.error_count?.doc_count ?? 0,
      }));

      return {
        total,
        esTookMs: response.took ?? 0,
        items,
        histogram,
      };
    } catch (error) {
      const msg = (error as Error).message || '';
      if (msg.includes('index_not_found_exception')) {
        this.logger.warn(`No Elasticsearch indices matched ${this.indexPattern}; returning empty result`);
        return { total: 0, esTookMs: 0, items: [], histogram: [] };
      }
      throw error;
    }
  }

  async getFacets(): Promise<LogFacetsDto> {
    try {
      const response = await this.esClientService.client.search({
        index: this.indexPattern,
        ignore_unavailable: true,
        allow_no_indices: true,
        size: 0,
        aggs: {
          hosts: { terms: { field: 'host', size: 100 } },
          services: { terms: { field: 'service_name', size: 50 } },
          severities: { terms: { field: 'severity', size: 10 } },
          errorCodes: { terms: { field: 'error_code', size: 50 } },
        },
      });

      const aggs = (response.aggregations ?? {}) as Record<
        string,
        { buckets?: EsTermsBucketRaw[] }
      >;

      return {
        hosts: (aggs.hosts?.buckets ?? []).map((b) => String(b.key)).sort(),
        services: (aggs.services?.buckets ?? []).map((b) => String(b.key)).sort(),
        severities: (aggs.severities?.buckets ?? []).map((b) => String(b.key)),
        errorCodes: (aggs.errorCodes?.buckets ?? []).map((b) => String(b.key)).sort(),
      };
    } catch (error) {
      this.logger.warn(`Failed to collect log facets: ${(error as Error).message}`);
      return { hosts: [], services: [], severities: [], errorCodes: [] };
    }
  }
}
