/**
 * Centralized Kafka topics, consumer groups, Redis keys, Elasticsearch ILM,
 * and RBAC role constants shared across all CSLA services (DRY principle).
 */

export const KAFKA_TOPICS = {
  RAW_LOGS: 'raw-logs',
  DEAD_LETTER_QUEUE: 'dead-letter-queue',
} as const;

export const KAFKA_CONSUMER_GROUPS = {
  ALERT_HOT_PATH: 'alert-hot-path-group',
  LOG_WORKER_COLD_PATH: 'log-worker-cold-path-group',
} as const;

export const REDIS_KEYS = {
  RULES_UPDATED_CHANNEL: 'rules:updated',
  INCIDENT_LOCK_PREFIX: 'incident:',
  SEARCH_CACHE_PREFIX: 'search:',
  METRICS_DLQ_COUNT: 'metrics:dlq_count',
  METRICS_INGESTED_COUNT: 'metrics:ingested_count',
  METRICS_PARSE_ERROR_COUNT: 'metrics:parse_error_count',
  METRICS_ALERT_SENT_COUNT: 'metrics:alert_sent_count',
  METRICS_INGEST_WINDOW_PREFIX: 'metrics:ingest_min:',
} as const;

export const REDIS_TTL_SECONDS = {
  ALERT_DEDUP: 60,
  SEARCH_CACHE: 30,
  INGEST_WINDOW: 300,
} as const;

export const ELASTICSEARCH_CONSTANTS = {
  INDEX_PREFIX: 'logs-',
  ILM_POLICY_NAME: 'csla-ilm-policy',
  INDEX_TEMPLATE_NAME: 'csla-logs-template',
} as const;

export const RBAC_ROLES = {
  ADMIN: 'ADMIN',
  SRE_DEV: 'SRE_DEV',
  MANAGER: 'MANAGER',
} as const;

export const API_PREFIX = '/api/v1' as const;

/**
 * Build deterministic daily time-series index name: `logs-YYYY.MM.DD` (UTC).
 */
export function buildDailyLogIndexName(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safeDate.getUTCFullYear();
  const mm = String(safeDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(safeDate.getUTCDate()).padStart(2, '0');
  return `${ELASTICSEARCH_CONSTANTS.INDEX_PREFIX}${yyyy}.${mm}.${dd}`;
}

/**
 * Build Kafka partition key `${service_name}:${host}` to mitigate hot partitions (R2).
 */
export function buildKafkaPartitionKey(serviceName: string, host: string): string {
  return `${serviceName || 'unknown-service'}:${host || 'unknown-host'}`;
}
