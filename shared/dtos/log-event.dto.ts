/**
 * Shared Log Event, Alerting, Search & Observability DTO contracts for CSLA.
 * Matches Table 3.10 (Normalized JSON Log Schema) & Appendix C (Core REST APIs).
 */

export type LogSeverity = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL' | 'FATAL';

export const LOG_SEVERITIES: readonly LogSeverity[] = [
  'INFO',
  'WARN',
  'ERROR',
  'CRITICAL',
  'FATAL',
] as const;

export const SEVERITY_RANK: Readonly<Record<LogSeverity, number>> = {
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  CRITICAL: 4,
  FATAL: 5,
};

export type RawLogSourceFormat = 'json' | 'nginx' | 'syslog' | 'multiline' | 'raw';

export type RbacRoleName = 'ADMIN' | 'SRE_DEV' | 'MANAGER';

export type AlertChannelType = 'TELEGRAM' | 'EMAIL' | 'BOTH';

export type IncidentStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED';

/**
 * 9-field canonical Elasticsearch log document (Table 3.10).
 * Every log persisted to Elasticsearch MUST pass through PiiMasker with raw_masked = true.
 */
export interface NormalizedLogDocument {
  '@timestamp': string;
  host: string;
  service_name: string;
  severity: LogSeverity;
  trace_id: string;
  error_code: string | null;
  message: string;
  raw_masked: boolean;
  metadata?: Record<string, unknown>;
}

/**
 * Envelope published to Kafka topic `raw-logs` by Fluent Bit or apps/log-generator.
 * Supports both structured JSON events and raw text lines (Nginx, Syslog, Multiline).
 */
export interface RawLogEvent {
  timestamp?: string;
  '@timestamp'?: string;
  host?: string;
  service_name?: string;
  severity?: LogSeverity | string;
  trace_id?: string;
  error_code?: string | null;
  message?: string;
  raw?: string;
  log?: string;
  format?: RawLogSourceFormat;
  metadata?: Record<string, unknown>;
}

/**
 * Fault-isolation envelope sent to Kafka topic `dead-letter-queue` (BR-05 / TC-NFR05).
 */
export interface DeadLetterEvent {
  rawPayload: string;
  errorReason: string;
  failedAt: string;
  sourceTopic: string;
  sourcePartition?: number;
  sourceOffset?: string;
}

export interface AlertRuleContract {
  id: string;
  ruleName: string;
  conditionExpr: string;
  severity: LogSeverity;
  threshold: number;
  windowSeconds: number;
  notifyChannel: AlertChannelType;
  isEnabled: boolean;
}

export interface AlertNotificationPayload {
  incidentId: string;
  ruleId: string;
  ruleName: string;
  severity: LogSeverity;
  host: string;
  serviceName: string;
  errorCode: string | null;
  traceId: string;
  message: string;
  incidentCount: number;
  originTimestamp: string;
  detectedAt: string;
  latencyMs: number;
  deepLinkUrl: string;
}

export interface IncidentSummaryDto {
  id: string;
  ruleId: string;
  ruleName?: string;
  serviceName: string;
  host: string;
  errorCode: string | null;
  incidentCount: number;
  status: IncidentStatus;
  triggeredAt: string;
}

export interface LogSearchRequestDto {
  query?: string;
  host?: string;
  service_name?: string;
  severity?: LogSeverity;
  trace_id?: string;
  error_code?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface HistogramBucketDto {
  timestamp: string;
  count: number;
  errorCount?: number;
}

export interface LogSearchResponseDto {
  total: number;
  tookMs: number;
  cacheHit: boolean;
  items: NormalizedLogDocument[];
  histogram: HistogramBucketDto[];
}

export interface ObservabilityMetricsDto {
  timestamp: string;
  ingestionRatePerMin: number;
  totalIngested: number;
  kafkaLag: {
    hotPathGroupLag: number;
    coldPathGroupLag: number;
    totalQueueBacklog: number;
  };
  dlq: {
    dlqCount: number;
    parseErrorRatePercent: number;
  };
  elasticsearch: {
    status: string;
    totalDocs: number;
    storeSizeBytes: number;
    diskUsedPercent: number;
    activeShards: number;
  };
  alerts: {
    diskHighWarning: boolean;
    backlogHighWarning: boolean;
  };
}
