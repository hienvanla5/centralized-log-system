import { randomUUID } from 'node:crypto';
import {
  LogSeverity,
  RawLogEvent,
  RawLogSourceFormat,
  buildKafkaPartitionKey,
} from '@csla/shared';

export interface GeneratedLogRecord {
  key: string;
  value: string;
  format: RawLogSourceFormat | 'malformed';
  severity: LogSeverity | 'MALFORMED';
  serviceName: string;
  host: string;
  malformed: boolean;
  isFatal: boolean;
}

const SERVICES = [
  'auth-service',
  'cart-service',
  'order-service',
  'payment-service',
  'gateway-service',
  'inventory-service',
] as const;

const HTTP_ENDPOINTS = [
  '/api/v1/auth/login',
  '/api/v1/cart/items',
  '/api/v1/orders/checkout',
  '/api/v1/payments/charge',
  '/api/v1/inventory/reserve',
  '/api/v1/catalog/search',
] as const;

const ERROR_CATALOG = [
  { code: 'ERR_DB_CONN_TIMEOUT', severity: 'ERROR' as LogSeverity, msg: 'Connection pool wait timeout after 3000ms' },
  { code: 'HTTP_502_BAD_GATEWAY', severity: 'ERROR' as LogSeverity, msg: 'Upstream gateway returned HTTP 502 Bad Gateway' },
  { code: 'HTTP_503_UNAVAILABLE', severity: 'ERROR' as LogSeverity, msg: 'Downstream service temporarily unavailable (503)' },
  { code: 'ERR_REDIS_LATENCY', severity: 'WARN' as LogSeverity, msg: 'Redis command latency exceeded 150ms threshold' },
  { code: 'ERR_INVENTORY_LOCK', severity: 'WARN' as LogSeverity, msg: 'Optimistic lock retry #2 on SKU-94821' },
  { code: 'ERR_DB_DEADLOCK', severity: 'CRITICAL' as LogSeverity, msg: 'PostgreSQL transaction deadlock detected on orders table' },
] as const;

const SYSLOG_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/**
 * Generates a deterministic pool of 100-500 simulated server hostnames (e.g., srv-payment-01..srv-payment-40).
 */
export function buildHostPool(hostCount = 200): Array<{ host: string; serviceName: string }> {
  const clamped = Math.max(100, Math.min(500, hostCount));
  const pool: Array<{ host: string; serviceName: string }> = [];
  for (let i = 0; i < clamped; i += 1) {
    const serviceName = SERVICES[i % SERVICES.length];
    const shortSvc = serviceName.replace('-service', '');
    const indexNum = String(Math.floor(i / SERVICES.length) + 1).padStart(2, '0');
    pool.push({
      host: `srv-${shortSvc}-${indexNum}`,
      serviceName,
    });
  }
  return pool;
}

function fastTraceId(seq: number): string {
  return `tr-${Date.now().toString(36)}-${seq.toString(36)}-${Math.floor(Math.random() * 1e6)
    .toString(36)
    .padStart(4, '0')}`;
}

function formatNginxDate(date: Date): string {
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const mon = SYSLOG_MONTHS[date.getUTCMonth()];
  const yyyy = date.getUTCFullYear();
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mi = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${dd}/${mon}/${yyyy}:${hh}:${mi}:${ss} +0000`;
}

function formatSyslogDate(date: Date): string {
  const mon = SYSLOG_MONTHS[date.getUTCMonth()];
  const day = String(date.getUTCDate()).padStart(2, ' ');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mi = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${mon} ${day} ${hh}:${mi}:${ss}`;
}

/**
 * 1. Application JSON Log Format (Table 3.10 RawLogEvent)
 */
export function generateJsonLog(
  host: string,
  serviceName: string,
  seq: number,
  now = new Date(),
): GeneratedLogRecord {
  const roll = seq % 20;
  let severity: LogSeverity = 'INFO';
  let errorCode: string | null = null;
  let message = `Processed request on ${serviceName} in ${12 + (seq % 140)}ms`;

  if (roll === 0) {
    const err = ERROR_CATALOG[seq % 3]; // ERROR
    severity = err.severity;
    errorCode = err.code;
    message = `${err.msg} (request_seq=${seq})`;
  } else if (roll === 1 || roll === 2) {
    const warn = ERROR_CATALOG[3 + (seq % 2)]; // WARN
    severity = warn.severity;
    errorCode = warn.code;
    message = `${warn.msg} (request_seq=${seq})`;
  }

  const traceId = fastTraceId(seq);
  const event: RawLogEvent = {
    '@timestamp': now.toISOString(),
    host,
    service_name: serviceName,
    severity,
    trace_id: traceId,
    error_code: errorCode,
    message,
    format: 'json',
    metadata: {
      http_method: seq % 3 === 0 ? 'POST' : 'GET',
      endpoint: HTTP_ENDPOINTS[seq % HTTP_ENDPOINTS.length],
      latency_ms: 10 + (seq % 250),
    },
  };

  return {
    key: buildKafkaPartitionKey(serviceName, host),
    value: JSON.stringify(event),
    format: 'json',
    severity,
    serviceName,
    host,
    malformed: false,
    isFatal: severity === 'FATAL',
  };
}

/**
 * 2. Nginx Combined Access Log Format
 */
export function generateNginxLog(
  host: string,
  serviceName: string,
  seq: number,
  now = new Date(),
): GeneratedLogRecord {
  const status = seq % 25 === 0 ? 502 : seq % 10 === 0 ? 404 : 200;
  const severity: LogSeverity = status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'INFO';
  const endpoint = HTTP_ENDPOINTS[seq % HTTP_ENDPOINTS.length];
  const traceId = fastTraceId(seq);
  const ip = `10.24.${(seq >> 8) & 255}.${(seq & 254) + 1}`;
  const bytes = 256 + (seq % 4096);
  const rt = ((10 + (seq % 400)) / 1000).toFixed(3);
  const rawLine = `${ip} - - [${formatNginxDate(now)}] "POST ${endpoint} HTTP/1.1" ${status} ${bytes} "-" "CSLA-LoadGen/1.0" host=${host} service=${serviceName} trace_id=${traceId} rt=${rt}`;

  return {
    key: buildKafkaPartitionKey(serviceName, host),
    value: rawLine,
    format: 'nginx',
    severity,
    serviceName,
    host,
    malformed: false,
    isFatal: false,
  };
}

/**
 * 3. RFC 3164 / Linux Syslog Format
 */
export function generateSyslogLog(
  host: string,
  serviceName: string,
  seq: number,
  now = new Date(),
): GeneratedLogRecord {
  const isWarn = seq % 8 === 0;
  const isError = seq % 20 === 0;
  const pri = isError ? 131 : isWarn ? 132 : 134;
  const severity: LogSeverity = isError ? 'ERROR' : isWarn ? 'WARN' : 'INFO';
  const pid = 1000 + (seq % 8999);
  const traceId = fastTraceId(seq);
  const msg = isError
    ? `ERROR [ERR_SOCKET_RESET] Connection reset by peer trace_id=${traceId}`
    : isWarn
      ? `WARN High file descriptor utilization (78%) trace_id=${traceId}`
      : `INFO Worker health probe OK latency=${5 + (seq % 35)}ms trace_id=${traceId}`;
  const rawLine = `<${pri}>${formatSyslogDate(now)} ${host} ${serviceName}[${pid}]: ${msg}`;

  return {
    key: buildKafkaPartitionKey(serviceName, host),
    value: rawLine,
    format: 'syslog',
    severity,
    serviceName,
    host,
    malformed: false,
    isFatal: false,
  };
}

/**
 * 4. Multiline Java/Node Stack-Trace Exception Format
 */
export function generateMultilineLog(
  host: string,
  serviceName: string,
  seq: number,
  now = new Date(),
): GeneratedLogRecord {
  const traceId = fastTraceId(seq);
  const rawLine = [
    `${now.toISOString()} ERROR [${serviceName}] [${host}] [trace_id=${traceId}] [ERR_UPSTREAM_TIMEOUT] TimeoutException: Gateway call failed after 5000ms`,
    `    at PaymentGatewayClient.charge (/app/src/clients/payment.client.ts:84:15)`,
    `    at OrderCheckoutService.execute (/app/src/application/checkout.service.ts:142:22)`,
    `    at processTicksAndRejections (node:internal/process/task_queues:95:5)`,
  ].join('\n');

  return {
    key: buildKafkaPartitionKey(serviceName, host),
    value: rawLine,
    format: 'multiline',
    severity: 'ERROR',
    serviceName,
    host,
    malformed: false,
    isFatal: false,
  };
}

/**
 * Generate a multi-format normal log rotating across JSON (45%), Nginx (25%), Syslog (20%), Multiline (10%).
 */
export function generateMixedFormatLog(
  pool: Array<{ host: string; serviceName: string }>,
  seq: number,
  now = new Date(),
): GeneratedLogRecord {
  const target = pool[seq % pool.length];
  const bucket = seq % 20;
  if (bucket < 9) {
    return generateJsonLog(target.host, target.serviceName, seq, now);
  }
  if (bucket < 14) {
    return generateNginxLog(target.host, target.serviceName, seq, now);
  }
  if (bucket < 18) {
    return generateSyslogLog(target.host, target.serviceName, seq, now);
  }
  return generateMultilineLog(target.host, target.serviceName, seq, now);
}

/**
 * Generate a corrupted/malformed log line that MUST fail parsing and route to `dead-letter-queue` (BR-05 / TC-NFR05).
 */
export function generateMalformedLog(
  pool: Array<{ host: string; serviceName: string }>,
  seq: number,
): GeneratedLogRecord {
  const target = pool[seq % pool.length];
  const variants = [
    `{"@timestamp":"2026-12-12T00:00:00Z","host":"${target.host}","message":"TRUNCATED_JSON_CORRUPT_SEQ_${seq}`,
    `###CORRUPTED_BINARY_STREAM_0xFF_0xFE### seq=${seq} unparseable_frame`,
    `{invalid_json_key: 'missing quotes', seq: ${seq}, broken: [1, 2,`,
    `MALFORMED_RAW_PAYLOAD:::NO_SCHEMA:::SEQ=${seq}:::${randomUUID().slice(0, 8)}`,
  ];

  return {
    key: buildKafkaPartitionKey(target.serviceName, target.host),
    value: variants[seq % variants.length],
    format: 'malformed',
    severity: 'MALFORMED',
    serviceName: target.serviceName,
    host: target.host,
    malformed: true,
    isFatal: false,
  };
}
