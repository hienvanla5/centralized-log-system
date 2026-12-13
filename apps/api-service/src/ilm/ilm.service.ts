import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ELASTICSEARCH_CONSTANTS } from '@csla/shared';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ElasticsearchClientService } from '../infrastructure/clients/elasticsearch.service';

export interface IlmPhaseSummaryDto {
  phase: 'hot' | 'warm' | 'cold' | 'delete';
  label: string;
  minAge: string;
  ageWindow: string;
  codec: string;
  readOnly: boolean;
  actions: string[];
  description: string;
}

export interface IlmIndexSummaryDto {
  index: string;
  tier: 'hot' | 'warm' | 'cold' | 'delete';
  docsCount: number;
  storeSizeBytes: number;
  codec: string;
  isReadOnly: boolean;
  ilmPolicy: string | null;
  ilmPhase: string | null;
}

export interface ColdCompressionResultDto {
  simulatedAt: string;
  sourceIndex: string;
  coldIndex: string;
  docsCompressed: number;
  avgRawDocBytes: number;
  rawPayloadBytes: number;
  hotStoreSizeBytes: number;
  coldStoreSizeBytes: number;
  compressionRatioVsRawPercent: number;
  compressionRatioVsHotPercent: number;
  codec: 'best_compression';
  isReadOnly: boolean;
  maxNumSegments: number;
  meetsTarget60Percent: boolean;
  durationMs: number;
}

export interface IlmStatusResponseDto {
  policyName: string;
  policyExists: boolean;
  deleteAfterDays: number;
  phases: IlmPhaseSummaryDto[];
  indices: IlmIndexSummaryDto[];
  totals: {
    indexCount: number;
    totalDocs: number;
    totalStoreSizeBytes: number;
  };
  lastColdSimulation: ColdCompressionResultDto | null;
}

const COLD_SIM_INDEX_NAME = 'logs-cold-sim-demo';

/**
 * Elasticsearch 4-Tier ILM Status & Cold Compression Demo Service (API-015 / BR-08 / TC-F05 / TC-NFR06).
 * Reads live `csla-ilm-policy` (Hot 1-7d, Warm 8-30d, Cold 31-90d best_compression, Delete >90d)
 * and runs a real reindex + best_compression + forcemerge(1) + readonly benchmark on demand.
 */
@Injectable()
export class IlmService {
  private readonly logger = new Logger(IlmService.name);
  private lastColdSimulation: ColdCompressionResultDto | null = null;

  constructor(
    private readonly es: ElasticsearchClientService,
    private readonly auditService: AuditService,
  ) {}

  async getStatus(): Promise<IlmStatusResponseDto> {
    const policyName = ELASTICSEARCH_CONSTANTS.ILM_POLICY_NAME;
    let policyExists = false;
    let rawPhases: Record<string, { min_age?: string; actions?: Record<string, unknown> }> = {};

    try {
      const policyRes = await this.es.client.ilm.getLifecycle({ name: policyName });
      const entry = (
        policyRes as unknown as Record<string, { policy?: { phases?: typeof rawPhases } }>
      )[policyName];
      if (entry?.policy?.phases) {
        policyExists = true;
        rawPhases = entry.policy.phases;
      }
    } catch (error) {
      this.logger.warn(
        `ILM policy '${policyName}' lookup warning: ${(error as Error).message}`,
      );
    }

    const phases = this.buildPhaseSummaries(rawPhases);
    const indices = await this.listManagedIndices();

    const totalDocs = indices.reduce((acc, idx) => acc + idx.docsCount, 0);
    const totalStoreSizeBytes = indices.reduce((acc, idx) => acc + idx.storeSizeBytes, 0);

    return {
      policyName,
      policyExists,
      deleteAfterDays: 90,
      phases,
      indices,
      totals: {
        indexCount: indices.length,
        totalDocs,
        totalStoreSizeBytes,
      },
      lastColdSimulation: this.lastColdSimulation,
    };
  }

  /**
   * Simulates the Cold ILM phase on real indexed logs (TC-F05 / TC-NFR06):
   * 1. Selects an active Hot `logs-*` index (non-cold) with data.
   * 2. Measures real UTF-8 raw JSON payload size across sampled docs.
   * 3. Reindexes documents into `logs-cold-sim-demo` with `index.codec: best_compression`.
   * 4. Runs `_forcemerge?max_num_segments=1&flush=true` and marks index `readonly`.
   * 5. Computes real compression ratios vs raw JSON payload and vs Hot shard storage.
   */
  async simulateColdCompression(options: {
    sourceIndex?: string;
    maxDocs?: number;
    actor?: AuthenticatedUser | null;
    ipAddress?: string | null;
  } = {}): Promise<ColdCompressionResultDto> {
    const startedAt = Date.now();
    const indices = await this.listManagedIndices();
    const hotCandidates = indices
      .filter((idx) => !idx.index.startsWith('logs-cold-') && idx.docsCount > 0)
      .sort((a, b) => b.docsCount - a.docsCount);

    const chosenSource = options.sourceIndex
      ? indices.find((idx) => idx.index === options.sourceIndex)
      : hotCandidates[0];

    if (!chosenSource || chosenSource.docsCount === 0) {
      throw new BadRequestException(
        'No populated Hot log index (logs-*) found in Elasticsearch to simulate Cold compression',
      );
    }

    const sourceIndex = chosenSource.index;
    const maxDocs = Math.min(Math.max(Number(options.maxDocs) || 20000, 100), 50000);

    // Measure average raw JSON document size from real stored documents
    const sampleSize = Math.min(1000, chosenSource.docsCount);
    const sampleRes = await this.es.client.search({
      index: sourceIndex,
      size: sampleSize,
      _source: true,
      query: { match_all: {} },
    });
    const sampleHits = sampleRes.hits.hits ?? [];
    const totalSampleBytes = sampleHits.reduce((sum, hit) => {
      const json = JSON.stringify(hit._source ?? {});
      return sum + Buffer.byteLength(json, 'utf8');
    }, 0);
    const avgRawDocBytes =
      sampleHits.length > 0 ? Math.round(totalSampleBytes / sampleHits.length) : 380;

    // Recreate clean Cold simulation index with best_compression codec
    const coldExists = await this.es.client.indices.exists({
      index: COLD_SIM_INDEX_NAME,
    });
    if (coldExists) {
      await this.es.client.indices.delete({ index: COLD_SIM_INDEX_NAME });
    }

    await this.es.client.indices.create({
      index: COLD_SIM_INDEX_NAME,
      settings: {
        number_of_shards: 1,
        number_of_replicas: 0,
        'index.codec': 'best_compression',
        'index.refresh_interval': '-1',
        'index.lifecycle.name': ELASTICSEARCH_CONSTANTS.ILM_POLICY_NAME,
      },
    });

    // Reindex real documents into Cold index
    const reindexRes = await this.es.client.reindex({
      source: {
        index: sourceIndex,
        size: 2000,
      },
      dest: {
        index: COLD_SIM_INDEX_NAME,
      },
      max_docs: maxDocs,
      refresh: true,
      wait_for_completion: true,
    });

    const docsCompressed = Number(reindexRes.created ?? 0) || Math.min(chosenSource.docsCount, maxDocs);

    // Force-merge into 1 compressed segment, refresh searcher to release pre-merge segments,
    // flush to reclaim disk space, then mark Cold index readonly (TC-F05 / BR-08).
    await this.es.client.indices.forcemerge({
      index: COLD_SIM_INDEX_NAME,
      max_num_segments: 1,
      flush: true,
    });

    await this.es.client.indices.refresh({ index: COLD_SIM_INDEX_NAME });

    await this.es.client.indices.flush({
      index: COLD_SIM_INDEX_NAME,
      force: true,
    });

    await this.es.client.indices.putSettings({
      index: COLD_SIM_INDEX_NAME,
      settings: {
        'index.blocks.write': true,
      },
    });

    const coldStats = await this.es.client.indices.stats({
      index: COLD_SIM_INDEX_NAME,
      metric: ['docs', 'store'],
    });
    const coldIndexStat = coldStats.indices?.[COLD_SIM_INDEX_NAME];
    const coldStoreSizeBytes = coldIndexStat?.primaries?.store?.size_in_bytes ?? 0;

    const rawPayloadBytes = avgRawDocBytes * docsCompressed;
    const proRataHotStoreBytes =
      chosenSource.docsCount > 0
        ? Math.round((chosenSource.storeSizeBytes / chosenSource.docsCount) * docsCompressed)
        : chosenSource.storeSizeBytes;

    const compressionRatioVsRawPercent =
      rawPayloadBytes > 0
        ? this.round2(((rawPayloadBytes - coldStoreSizeBytes) / rawPayloadBytes) * 100)
        : 0;
    const compressionRatioVsHotPercent =
      proRataHotStoreBytes > 0
        ? this.round2(((proRataHotStoreBytes - coldStoreSizeBytes) / proRataHotStoreBytes) * 100)
        : 0;

    const result: ColdCompressionResultDto = {
      simulatedAt: new Date().toISOString(),
      sourceIndex,
      coldIndex: COLD_SIM_INDEX_NAME,
      docsCompressed,
      avgRawDocBytes,
      rawPayloadBytes,
      hotStoreSizeBytes: proRataHotStoreBytes,
      coldStoreSizeBytes,
      compressionRatioVsRawPercent,
      compressionRatioVsHotPercent,
      codec: 'best_compression',
      isReadOnly: true,
      maxNumSegments: 1,
      meetsTarget60Percent: compressionRatioVsRawPercent >= 60,
      durationMs: Date.now() - startedAt,
    };

    this.lastColdSimulation = result;

    await this.auditService.record({
      userId: options.actor?.id ?? null,
      action: 'ILM_COLD_SIMULATED',
      targetResource: `ilm:${sourceIndex}->${COLD_SIM_INDEX_NAME}`,
      ipAddress: options.ipAddress ?? null,
    });

    this.logger.log(
      `ILM Cold compression simulation completed (${sourceIndex} -> ${COLD_SIM_INDEX_NAME}): docs=${docsCompressed}, raw=${rawPayloadBytes}B, hot=${proRataHotStoreBytes}B, cold=${coldStoreSizeBytes}B, ratioVsRaw=${compressionRatioVsRawPercent}% (>=60%: ${result.meetsTarget60Percent})`,
    );

    return result;
  }

  private async listManagedIndices(): Promise<IlmIndexSummaryDto[]> {
    try {
      const [statsRes, settingsRes, explainRes] = await Promise.all([
        this.es.client.indices.stats({
          index: 'logs-*',
          metric: ['docs', 'store'],
        }),
        this.es.client.indices.getSettings({
          index: 'logs-*',
          ignore_unavailable: true,
          include_defaults: true,
        }),
        this.es.client.ilm.explainLifecycle({
          index: 'logs-*',
        }),
      ]);

      const statsIndices = statsRes.indices ?? {};
      const settingsMap = settingsRes as unknown as Record<
        string,
        {
          settings?: { index?: Record<string, unknown> };
          defaults?: { index?: Record<string, unknown> };
        }
      >;
      const explainMap =
        ((explainRes.indices ?? {}) as Record<
          string,
          { policy?: string; phase?: string; managed?: boolean }
        >);

      return Object.entries(statsIndices)
        .map(([indexName, stat]) => {
          const idxSettings = settingsMap[indexName]?.settings?.index ?? {};
          const defaultSettings = settingsMap[indexName]?.defaults?.index ?? {};
          const codec = String(
            idxSettings.codec ?? defaultSettings.codec ?? 'default',
          );
          const blocks = (idxSettings.blocks ?? {}) as Record<string, unknown>;
          const isReadOnly =
            blocks.write === 'true' ||
            blocks.write === true ||
            blocks.read_only === 'true' ||
            blocks.read_only === true;
          const explain = explainMap[indexName];
          const ilmPhase = explain?.phase ?? null;

          let tier: 'hot' | 'warm' | 'cold' | 'delete' = 'hot';
          if (indexName.startsWith('logs-cold-') || codec === 'best_compression') {
            tier = 'cold';
          } else if (ilmPhase === 'warm' || isReadOnly) {
            tier = 'warm';
          } else if (ilmPhase === 'cold') {
            tier = 'cold';
          } else if (ilmPhase === 'delete') {
            tier = 'delete';
          }

          return {
            index: indexName,
            tier,
            docsCount: stat.primaries?.docs?.count ?? 0,
            storeSizeBytes: stat.primaries?.store?.size_in_bytes ?? 0,
            codec,
            isReadOnly,
            ilmPolicy: explain?.policy ?? null,
            ilmPhase,
          };
        })
        .sort((a, b) => b.index.localeCompare(a.index));
    } catch (error) {
      this.logger.warn(`Failed listing managed ILM indices: ${(error as Error).message}`);
      return [];
    }
  }

  private buildPhaseSummaries(
    rawPhases: Record<string, { min_age?: string; actions?: Record<string, unknown> }>,
  ): IlmPhaseSummaryDto[] {
    return [
      {
        phase: 'hot',
        label: 'Hot Tier (Truy vấn nhanh)',
        minAge: rawPhases.hot?.min_age ?? '0ms',
        ageWindow: '1 – 7 ngày',
        codec: 'default (LZ4)',
        readOnly: false,
        actions: Object.keys(rawPhases.hot?.actions ?? { set_priority: {} }),
        description: 'Ghi/đọc trực tiếp tốc độ cao, phục vụ điều tra sự cố p95 <= 3 giây.',
      },
      {
        phase: 'warm',
        label: 'Warm Tier (Chỉ đọc & Gộp phân đoạn)',
        minAge: rawPhases.warm?.min_age ?? '7d',
        ageWindow: '8 – 30 ngày',
        codec: 'default (LZ4)',
        readOnly: true,
        actions: Object.keys(
          rawPhases.warm?.actions ?? { readonly: {}, forcemerge: {}, set_priority: {} },
        ),
        description: 'Chuyển sang trạng thái chỉ đọc (readonly) và gộp segment (forcemerge=1) giảm RAM.',
      },
      {
        phase: 'cold',
        label: 'Cold Tier (Nén sâu >= 60%)',
        minAge: rawPhases.cold?.min_age ?? '30d',
        ageWindow: '31 – 90 ngày',
        codec: 'best_compression (DEFLATE)',
        readOnly: true,
        actions: ['readonly', 'forcemerge(1)', 'best_compression'],
        description: 'Lưu trữ dài hạn bằng thuật toán nén best_compression giảm >= 60% dung lượng so với log thô.',
      },
      {
        phase: 'delete',
        label: 'Delete Tier (Tự động giải phóng)',
        minAge: rawPhases.delete?.min_age ?? '90d',
        ageWindow: '> 90 ngày',
        codec: 'N/A',
        readOnly: true,
        actions: Object.keys(rawPhases.delete?.actions ?? { delete: {} }),
        description: 'Tự động xóa vĩnh viễn chỉ mục quá 90 ngày, ngăn tràn ổ cứng cụm Elasticsearch.',
      },
    ];
  }

  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
