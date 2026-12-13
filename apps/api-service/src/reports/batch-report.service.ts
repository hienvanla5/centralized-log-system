import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ElasticsearchClientService } from '../infrastructure/clients/elasticsearch.service';
import { PrismaService } from '../infrastructure/clients/prisma.service';
import { ReportExporterService } from './report-exporter.service';
import type {
  DailyReportDto,
  DailyReportSummaryDto,
  HourlyTrendBucketDto,
  ServiceHealthItemDto,
  SeverityCountMap,
  TopErrorItemDto,
} from './report.types';

const LOG_INDEX_PATTERN = 'logs-*,-logs-cold-sim-*';
const ERROR_SEVERITIES = ['ERROR', 'CRITICAL', 'FATAL'];

interface TermsBucket {
  key: string;
  doc_count: number;
  service_errors?: { doc_count?: number };
  top_service?: { buckets?: Array<{ key: string; doc_count: number }> };
}

interface HistogramBucket {
  key_as_string?: string;
  key: number;
  doc_count: number;
  hourly_errors?: { doc_count?: number };
}

/**
 * Cold Path Batch Report Cron Service (API-012 / BR-01 / BR-09 / TC-F07 / TC-NFR03).
 * Runs automatically at 01:00 AM daily and supports on-demand triggering for Demo.
 *
 * Architectural Invariant (BR-01):
 *   100% of log analytics aggregations run exclusively on Elasticsearch 8.x (`logs-*`).
 *   0% log search or log aggregation queries touch PostgreSQL or any operational DB.
 *   PostgreSQL only stores the 1-row summary metadata in admin table `daily_reports`.
 */
@Injectable()
export class BatchReportCronService {
  private readonly logger = new Logger(BatchReportCronService.name);

  constructor(
    private readonly es: ElasticsearchClientService,
    private readonly prisma: PrismaService,
    private readonly exporter: ReportExporterService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Scheduled 01:00 AM daily operational SLA report (Asia/Ho_Chi_Minh, finishes well before 07:00 AM).
   */
  @Cron('0 1 * * *', {
    name: 'csla-daily-batch-report',
    timeZone: 'Asia/Ho_Chi_Minh',
  })
  async handleScheduledDailyReport(): Promise<void> {
    const yesterday = new Date(Date.now() - 86_400_000);
    const dateStr = this.formatUtcDate(yesterday);
    this.logger.log(`Scheduled 01:00 AM Cron triggered for report date ${dateStr}`);
    try {
      await this.generateDailyReport({
        date: dateStr,
        notifyEmail: true,
        actor: null,
        ipAddress: 'cron:01:00',
      });
    } catch (error) {
      this.logger.error(
        `Scheduled daily batch report failed for ${dateStr}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Generates (or refreshes) a daily operational report strictly from Elasticsearch aggregations,
   * writes PDF + Excel artifacts, and upserts summary metadata into PostgreSQL `daily_reports`.
   */
  async generateDailyReport(options: {
    date?: string;
    notifyEmail?: boolean;
    actor?: AuthenticatedUser | null;
    ipAddress?: string | null;
  } = {}): Promise<DailyReportDto> {
    const startedAt = Date.now();
    const targetDate = options.date
      ? options.date
      : await this.resolveBestOperationalDate();
    const windowStart = `${targetDate}T00:00:00.000Z`;
    const windowEnd = `${targetDate}T23:59:59.999Z`;

    const aggregation = await this.aggregateFromElasticsearch(windowStart, windowEnd);
    const durationMs = Date.now() - startedAt;

    const summary: DailyReportSummaryDto = {
      generatedAt: new Date().toISOString(),
      dataSource: 'elasticsearch',
      operationalDbQueries: 0,
      targetIndexPattern: LOG_INDEX_PATTERN,
      windowStart,
      windowEnd,
      durationMs,
      totalLogs: aggregation.totalLogs,
      errorCount: aggregation.errorCount,
      errorRate: aggregation.errorRate,
      slaPercentage: aggregation.slaPercentage,
      severityBreakdown: aggregation.severityBreakdown,
      topErrorCodes: aggregation.topErrorCodes,
      serviceBreakdown: aggregation.serviceBreakdown,
      hourlyTrend: aggregation.hourlyTrend,
      emailNotificationSent: false,
    };

    const reportDateValue = new Date(`${targetDate}T00:00:00.000Z`);
    const upserted = await this.prisma.dailyReport.upsert({
      where: { reportDate: reportDateValue },
      create: {
        reportDate: reportDateValue,
        totalLogs: BigInt(aggregation.totalLogs),
        errorRate: aggregation.errorRate,
        slaPercentage: aggregation.slaPercentage,
        summaryJson: summary as unknown as Prisma.InputJsonValue,
      },
      update: {
        totalLogs: BigInt(aggregation.totalLogs),
        errorRate: aggregation.errorRate,
        slaPercentage: aggregation.slaPercentage,
        summaryJson: summary as unknown as Prisma.InputJsonValue,
      },
    });

    const reportFileUrl = `/api/v1/reports/${upserted.id}/export?format=pdf`;
    const dto = this.toDto({
      ...upserted,
      reportFileUrl,
    });

    // Generate & persist PDF + Excel files on disk and optionally email summary
    const persisted = await this.exporter.persistReportFiles(dto);
    let emailSent = false;
    if (options.notifyEmail) {
      emailSent = await this.exporter.sendReportEmailIfConfigured(
        dto,
        persisted.pdfPath,
        persisted.xlsxPath,
      );
    }

    summary.emailNotificationSent = emailSent;

    const finalRecord = await this.prisma.dailyReport.update({
      where: { id: upserted.id },
      data: {
        reportFileUrl,
        summaryJson: summary as unknown as Prisma.InputJsonValue,
      },
    });

    await this.auditService.record({
      userId: options.actor?.id ?? null,
      action: 'DAILY_REPORT_GENERATED',
      targetResource: `daily_report:${finalRecord.id}:${targetDate}`,
      ipAddress: options.ipAddress ?? null,
    });

    this.logger.log(
      `Daily report ${targetDate} aggregated strictly from Elasticsearch in ${durationMs}ms: totalLogs=${aggregation.totalLogs}, errorRate=${aggregation.errorRate}%, SLA=${aggregation.slaPercentage}%, topErrors=${aggregation.topErrorCodes.length}`,
    );

    return this.toDto(finalRecord);
  }

  async listDailyReports(limit = 30): Promise<{ total: number; items: DailyReportDto[] }> {
    const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 90);
    const [total, rows] = await Promise.all([
      this.prisma.dailyReport.count(),
      this.prisma.dailyReport.findMany({
        take: safeLimit,
        orderBy: { reportDate: 'desc' },
      }),
    ]);

    return {
      total,
      items: rows.map((row) => this.toDto(row)),
    };
  }

  async getDailyReportById(id: string): Promise<DailyReportDto> {
    const row = await this.prisma.dailyReport.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException(`DailyReport with id '${id}' not found`);
    }
    return this.toDto(row);
  }

  /**
   * Resolves the best date for on-demand Demo generation:
   * prefers today UTC if logs exist today; otherwise falls back to the latest
   * date present in Elasticsearch `logs-*` so Demo never yields an empty 0-log report.
   */
  private async resolveBestOperationalDate(): Promise<string> {
    const todayStr = this.formatUtcDate(new Date());
    try {
      const todayCount = await this.es.client.count({
        index: LOG_INDEX_PATTERN,
        ignore_unavailable: true,
        query: {
          range: {
            '@timestamp': {
              gte: `${todayStr}T00:00:00.000Z`,
              lte: `${todayStr}T23:59:59.999Z`,
            },
          },
        },
      });
      if ((todayCount.count ?? 0) > 0) {
        return todayStr;
      }

      const latestAgg = await this.es.client.search({
        index: LOG_INDEX_PATTERN,
        ignore_unavailable: true,
        size: 0,
        aggs: {
          latest_ts: { max: { field: '@timestamp' } },
        },
      });

      const latestMs = (latestAgg.aggregations as { latest_ts?: { value?: number | null } })
        ?.latest_ts?.value;
      if (typeof latestMs === 'number' && !Number.isNaN(latestMs)) {
        return this.formatUtcDate(new Date(latestMs));
      }
    } catch (error) {
      this.logger.warn(
        `Could not inspect latest ES log timestamp, defaulting to today (${todayStr}): ${(error as Error).message}`,
      );
    }
    return todayStr;
  }

  /**
   * Executes a single read-only Elasticsearch aggregation across `logs-*`.
   * Zero operational/PostgreSQL log queries (BR-01 / TC-NFR03).
   */
  private async aggregateFromElasticsearch(
    windowStart: string,
    windowEnd: string,
  ): Promise<{
    totalLogs: number;
    errorCount: number;
    errorRate: number;
    slaPercentage: number;
    severityBreakdown: SeverityCountMap;
    topErrorCodes: TopErrorItemDto[];
    serviceBreakdown: ServiceHealthItemDto[];
    hourlyTrend: HourlyTrendBucketDto[];
  }> {
    const emptySeverity: SeverityCountMap = {
      INFO: 0,
      WARN: 0,
      ERROR: 0,
      CRITICAL: 0,
      FATAL: 0,
    };

    try {
      const response = await this.es.client.search({
        index: LOG_INDEX_PATTERN,
        ignore_unavailable: true,
        size: 0,
        track_total_hits: true,
        query: {
          range: {
            '@timestamp': {
              gte: windowStart,
              lte: windowEnd,
            },
          },
        },
        aggs: {
          by_severity: {
            terms: { field: 'severity', size: 10 },
          },
          errors_only: {
            filter: { terms: { severity: ERROR_SEVERITIES } },
          },
          top_error_codes: {
            filter: { exists: { field: 'error_code' } },
            aggs: {
              codes: {
                terms: { field: 'error_code', size: 10 },
                aggs: {
                  top_service: {
                    terms: { field: 'service_name', size: 1 },
                  },
                },
              },
            },
          },
          by_service: {
            terms: { field: 'service_name', size: 20 },
            aggs: {
              service_errors: {
                filter: { terms: { severity: ERROR_SEVERITIES } },
              },
            },
          },
          hourly_trend: {
            date_histogram: {
              field: '@timestamp',
              fixed_interval: '1h',
              min_doc_count: 1,
            },
            aggs: {
              hourly_errors: {
                filter: { terms: { severity: ERROR_SEVERITIES } },
              },
            },
          },
        },
      });

      const totalLogs =
        typeof response.hits.total === 'number'
          ? response.hits.total
          : (response.hits.total?.value ?? 0);

      const aggs = (response.aggregations ?? {}) as Record<string, unknown>;

      const severityBuckets =
        ((aggs.by_severity as { buckets?: TermsBucket[] } | undefined)?.buckets) ?? [];
      const severityBreakdown: SeverityCountMap = { ...emptySeverity };
      for (const bucket of severityBuckets) {
        const key = String(bucket.key).toUpperCase();
        if (key in severityBreakdown) {
          severityBreakdown[key as keyof SeverityCountMap] = bucket.doc_count;
        }
      }

      const errorCount =
        (aggs.errors_only as { doc_count?: number } | undefined)?.doc_count ??
        severityBreakdown.ERROR + severityBreakdown.CRITICAL + severityBreakdown.FATAL;

      const errorRate =
        totalLogs > 0 ? this.round2((errorCount / totalLogs) * 100) : 0;
      const slaPercentage =
        totalLogs > 0
          ? this.round2(Math.max(0, Math.min(100, ((totalLogs - errorCount) / totalLogs) * 100)))
          : 100;

      const topCodeBuckets =
        ((
          aggs.top_error_codes as
            | { codes?: { buckets?: TermsBucket[] } }
            | undefined
        )?.codes?.buckets) ?? [];
      const errorDenominator = errorCount > 0 ? errorCount : Math.max(totalLogs, 1);
      const topErrorCodes: TopErrorItemDto[] = topCodeBuckets
        .filter((b) => Boolean(b.key && b.key.trim()))
        .slice(0, 10)
        .map((b) => ({
          errorCode: b.key,
          count: b.doc_count,
          percentage: this.round2((b.doc_count / errorDenominator) * 100),
          primaryService: b.top_service?.buckets?.[0]?.key ?? 'unknown-service',
        }));

      const serviceBuckets =
        ((aggs.by_service as { buckets?: TermsBucket[] } | undefined)?.buckets) ?? [];
      const serviceBreakdown: ServiceHealthItemDto[] = serviceBuckets.map((b) => {
        const svcTotal = b.doc_count;
        const svcErrors = b.service_errors?.doc_count ?? 0;
        const svcErrRate = svcTotal > 0 ? this.round2((svcErrors / svcTotal) * 100) : 0;
        const svcSla =
          svcTotal > 0
            ? this.round2(Math.max(0, Math.min(100, ((svcTotal - svcErrors) / svcTotal) * 100)))
            : 100;
        return {
          serviceName: b.key,
          totalLogs: svcTotal,
          errorCount: svcErrors,
          errorRate: svcErrRate,
          slaPercentage: svcSla,
        };
      });

      const hourlyBuckets =
        ((aggs.hourly_trend as { buckets?: HistogramBucket[] } | undefined)?.buckets) ?? [];
      const hourlyTrend: HourlyTrendBucketDto[] = hourlyBuckets.map((b) => {
        const hTotal = b.doc_count;
        const hErrors = b.hourly_errors?.doc_count ?? 0;
        return {
          timestamp: b.key_as_string || new Date(b.key).toISOString(),
          totalLogs: hTotal,
          errorCount: hErrors,
          errorRate: hTotal > 0 ? this.round2((hErrors / hTotal) * 100) : 0,
        };
      });

      return {
        totalLogs,
        errorCount,
        errorRate,
        slaPercentage,
        severityBreakdown,
        topErrorCodes,
        serviceBreakdown,
        hourlyTrend,
      };
    } catch (error) {
      this.logger.warn(
        `Elasticsearch aggregation returned fallback empty stats for [${windowStart}..${windowEnd}]: ${(error as Error).message}`,
      );
      return {
        totalLogs: 0,
        errorCount: 0,
        errorRate: 0,
        slaPercentage: 100,
        severityBreakdown: emptySeverity,
        topErrorCodes: [],
        serviceBreakdown: [],
        hourlyTrend: [],
      };
    }
  }

  private toDto(row: {
    id: string;
    reportDate: Date;
    totalLogs: bigint;
    errorRate: number;
    slaPercentage: number;
    reportFileUrl: string | null;
    summaryJson: Prisma.JsonValue | null;
    createdAt: Date;
  }): DailyReportDto {
    const reportDateStr = this.formatUtcDate(row.reportDate);
    const totalLogs = Number(row.totalLogs);
    const rawSummary = (row.summaryJson ?? {}) as Partial<DailyReportSummaryDto>;

    const summary: DailyReportSummaryDto = {
      generatedAt: rawSummary.generatedAt ?? row.createdAt.toISOString(),
      dataSource: 'elasticsearch',
      operationalDbQueries: 0,
      targetIndexPattern: rawSummary.targetIndexPattern ?? LOG_INDEX_PATTERN,
      windowStart: rawSummary.windowStart ?? `${reportDateStr}T00:00:00.000Z`,
      windowEnd: rawSummary.windowEnd ?? `${reportDateStr}T23:59:59.999Z`,
      durationMs: rawSummary.durationMs ?? 0,
      totalLogs,
      errorCount: rawSummary.errorCount ?? Math.round((totalLogs * row.errorRate) / 100),
      errorRate: row.errorRate,
      slaPercentage: row.slaPercentage,
      severityBreakdown: rawSummary.severityBreakdown ?? {
        INFO: 0,
        WARN: 0,
        ERROR: 0,
        CRITICAL: 0,
        FATAL: 0,
      },
      topErrorCodes: rawSummary.topErrorCodes ?? [],
      serviceBreakdown: rawSummary.serviceBreakdown ?? [],
      hourlyTrend: rawSummary.hourlyTrend ?? [],
      emailNotificationSent: rawSummary.emailNotificationSent ?? false,
    };

    return {
      id: row.id,
      reportDate: reportDateStr,
      totalLogs,
      errorRate: row.errorRate,
      slaPercentage: row.slaPercentage,
      reportFileUrl: row.reportFileUrl,
      summary,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private formatUtcDate(date: Date): string {
    const yyyy = date.getUTCFullYear();
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(date.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
