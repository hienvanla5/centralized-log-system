import { randomUUID } from 'node:crypto';
import { RawLogEvent, buildKafkaPartitionKey } from '@csla/shared';
import { GeneratedLogRecord } from './templates';

/**
 * Scenario 1: FATAL Burst (`--fatal-burst=true --duplicates=100`) for TC-F03, TC-F04 & TC-NFR01.
 * Emits N identical FATAL events for `payment-service` / `srv-payment-01` / `ERR_PAYMENT_GATEWAY_TIMEOUT`
 * with a shared root `trace_id` so Redis atomic dedup (`SET NX EX 60`) groups all 100 into 1 Incident
 * and sends exactly 1 Telegram alert with Deep-link.
 */
export function buildFatalBurstRecords(
  duplicates = 100,
  options?: {
    serviceName?: string;
    host?: string;
    errorCode?: string;
    traceId?: string;
  },
): GeneratedLogRecord[] {
  const serviceName = options?.serviceName || 'payment-service';
  const host = options?.host || 'srv-payment-01';
  const errorCode = options?.errorCode || 'ERR_PAYMENT_GATEWAY_TIMEOUT';
  const traceId = options?.traceId || `tr-fatal-${randomUUID().slice(0, 12)}`;
  const key = buildKafkaPartitionKey(serviceName, host);
  const nowIso = new Date().toISOString();

  const records: GeneratedLogRecord[] = [];
  for (let i = 1; i <= duplicates; i += 1) {
    const payload: RawLogEvent = {
      '@timestamp': nowIso,
      host,
      service_name: serviceName,
      severity: 'FATAL',
      trace_id: traceId,
      error_code: errorCode,
      message: `Payment gateway connection timeout after 30000ms (burst_event=${i}/${duplicates}, gateway=vnpay-prod)`,
      format: 'json',
      metadata: {
        burst_sequence: i,
        burst_total: duplicates,
        order_id: `ORD-2026-9901`,
        gateway: 'vnpay-prod',
        origin_epoch_ms: Date.now(),
      },
    };

    records.push({
      key,
      value: JSON.stringify(payload),
      format: 'json',
      severity: 'FATAL',
      serviceName,
      host,
      malformed: false,
      isFatal: true,
    });
  }

  return records;
}

/**
 * Scenario 2: Unique FATAL Latency Probe (`--unique-fatal=<N>`) for TC-NFR01 (20 distinct alerts).
 * Each record uses a distinct `error_code` suffix so each passes Redis dedup and triggers an alert.
 */
export function buildUniqueFatalRecords(count: number): GeneratedLogRecord[] {
  const records: GeneratedLogRecord[] = [];
  const runTag = Date.now().toString(36).toUpperCase();

  for (let i = 1; i <= count; i += 1) {
    const serviceName = 'payment-service';
    const host = `srv-payment-${String((i % 5) + 1).padStart(2, '0')}`;
    const errorCode = `ERR_PAYMENT_TIMEOUT_${runTag}_${i}`;
    const traceId = `tr-nfr01-${runTag}-${i}`;
    const nowIso = new Date().toISOString();

    const payload: RawLogEvent = {
      '@timestamp': nowIso,
      host,
      service_name: serviceName,
      severity: 'FATAL',
      trace_id: traceId,
      error_code: errorCode,
      message: `Latency benchmark FATAL probe #${i}/${count} on ${host}`,
      format: 'json',
      metadata: {
        probe_index: i,
        origin_epoch_ms: Date.now(),
      },
    };

    records.push({
      key: buildKafkaPartitionKey(serviceName, host),
      value: JSON.stringify(payload),
      format: 'json',
      severity: 'FATAL',
      serviceName,
      host,
      malformed: false,
      isFatal: true,
    });
  }

  return records;
}

/**
 * Scenario 3: PII Compliance Sample Set (`--pii-sample=true`) for TC-F02 & TC-NFR06.
 * Covers all 4 formats (JSON, Nginx, Syslog, Multiline) embedded with realistic passwords,
 * Bearer JWTs, email addresses, and Vietnamese phone numbers to verify 100% masking to `***`.
 */
export function buildPiiSampleRecords(): GeneratedLogRecord[] {
  const now = new Date();
  const nowIso = now.toISOString();
  const runId = randomUUID().slice(0, 8);
  const sampleJwt =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEwMSIsInJvbGUiOiJBRE1JTiJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

  const jsonPayload: RawLogEvent = {
    '@timestamp': nowIso,
    host: 'srv-auth-01',
    service_name: 'auth-service',
    severity: 'WARN',
    trace_id: `tr-pii-json-${runId}`,
    error_code: 'ERR_AUTH_RETRY',
    message: `Login retry for email=nguyenvana@ictu.edu.vn phone=0912345678 password=SuperSecret@2026! Authorization: Bearer ${sampleJwt}`,
    format: 'json',
    metadata: {
      email: 'khachhang.vip@gmail.com',
      phone: '+84987654321',
      password: 'MyDbPassword#99',
      access_token: sampleJwt,
      client_ip: '10.10.2.15',
    },
  };

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const mon = months[now.getUTCMonth()];
  const yyyy = now.getUTCFullYear();
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mi = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  const nginxTs = `${dd}/${mon}/${yyyy}:${hh}:${mi}:${ss} +0000`;
  const syslogTs = `${mon} ${String(now.getUTCDate()).padStart(2, ' ')} ${hh}:${mi}:${ss}`;

  const nginxRaw =
    `10.24.0.15 - - [${nginxTs}] "POST /api/v1/auth/login?email=tester@company.vn&phone=0987.654.321&token=${sampleJwt} HTTP/1.1" 401 512 "-" "Mozilla/5.0" host=srv-gateway-01 service=gateway-service trace_id=tr-pii-nginx-${runId}`;

  const syslogRaw =
    `<132>${syslogTs} srv-order-02 order-service[4521]: WARN Checkout retry password=OrderPass123 email=buyer01@shop.vn sdt=0388123456 trace_id=tr-pii-syslog-${runId}`;

  const multilineRaw = [
    `${nowIso} ERROR [payment-service] [srv-payment-02] [trace_id=tr-pii-multi-${runId}] [ERR_TOKEN_EXPIRED] AuthException: Failed validating Bearer ${sampleJwt} for user@bank.vn phone=+84912345678`,
    `    at TokenVerifier.verify (/app/src/auth/verifier.ts:52:11) api_key=sk_live_987654321abcdef`,
    `    at PaymentController.pay (/app/src/payment/controller.ts:109:19)`,
  ].join('\n');

  return [
    {
      key: buildKafkaPartitionKey('auth-service', 'srv-auth-01'),
      value: JSON.stringify(jsonPayload),
      format: 'json',
      severity: 'WARN',
      serviceName: 'auth-service',
      host: 'srv-auth-01',
      malformed: false,
      isFatal: false,
    },
    {
      key: buildKafkaPartitionKey('gateway-service', 'srv-gateway-01'),
      value: nginxRaw,
      format: 'nginx',
      severity: 'WARN',
      serviceName: 'gateway-service',
      host: 'srv-gateway-01',
      malformed: false,
      isFatal: false,
    },
    {
      key: buildKafkaPartitionKey('order-service', 'srv-order-02'),
      value: syslogRaw,
      format: 'syslog',
      severity: 'WARN',
      serviceName: 'order-service',
      host: 'srv-order-02',
      malformed: false,
      isFatal: false,
    },
    {
      key: buildKafkaPartitionKey('payment-service', 'srv-payment-02'),
      value: multilineRaw,
      format: 'multiline',
      severity: 'ERROR',
      serviceName: 'payment-service',
      host: 'srv-payment-02',
      malformed: false,
      isFatal: false,
    },
  ];
}

/**
 * Scenario 4: HTTP 5xx Error Burst (`--http5xx-burst=true`) to verify threshold-based rules (threshold=5 in 60s).
 */
export function buildHttp5xxBurstRecords(count = 6): GeneratedLogRecord[] {
  const serviceName = 'gateway-service';
  const host = 'srv-gateway-01';
  const traceId = `tr-5xx-${randomUUID().slice(0, 10)}`;
  const nowIso = new Date().toISOString();

  return Array.from({ length: count }, (_, idx) => {
    const payload: RawLogEvent = {
      '@timestamp': nowIso,
      host,
      service_name: serviceName,
      severity: 'ERROR',
      trace_id: traceId,
      error_code: 'HTTP_503',
      message: `Upstream API returned HTTP 503 Service Unavailable (${idx + 1}/${count})`,
      format: 'json',
      metadata: { http_status: 503, attempt: idx + 1 },
    };

    return {
      key: buildKafkaPartitionKey(serviceName, host),
      value: JSON.stringify(payload),
      format: 'json',
      severity: 'ERROR',
      serviceName,
      host,
      malformed: false,
      isFatal: false,
    };
  });
}
