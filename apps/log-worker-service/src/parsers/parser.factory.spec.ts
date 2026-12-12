import assert from 'node:assert/strict';
import test from 'node:test';
import { PiiMasker } from '@csla/shared';
import { ParserFactory } from './parser.factory';
import { LogParseError } from './parser.interface';

const factory = new ParserFactory();

test('ParserFactory parses JSON log & masks PII with raw_masked=true', () => {
  const raw = JSON.stringify({
    '@timestamp': '2026-12-12T14:30:00.000Z',
    host: 'srv-auth-01',
    service_name: 'auth-service',
    severity: 'WARN',
    trace_id: 'tr-json-01',
    error_code: 'ERR_AUTH_RETRY',
    message: 'Login email=alice@ictu.edu.vn phone=0912345678 password=SecretPass123',
    metadata: { password: 'HiddenPassword', email: 'bob@gmail.com' },
  });

  const doc = PiiMasker.maskDocument(factory.parse(raw));
  assert.equal(doc.host, 'srv-auth-01');
  assert.equal(doc.service_name, 'auth-service');
  assert.equal(doc.severity, 'WARN');
  assert.equal(doc.trace_id, 'tr-json-01');
  assert.equal(doc.error_code, 'ERR_AUTH_RETRY');
  assert.equal(doc.raw_masked, true);
  assert.equal(PiiMasker.hasUnmaskedPii(JSON.stringify(doc)), false);
});

test('ParserFactory parses Nginx access log with 5xx -> ERROR', () => {
  const raw =
    '10.24.0.15 - - [12/Dec/2026:14:30:00 +0000] "POST /api/v1/payments/charge HTTP/1.1" 502 512 "-" "CSLA" host=srv-gateway-01 service=gateway-service trace_id=tr-nginx-01 rt=0.412';
  const doc = PiiMasker.maskDocument(factory.parse(raw));

  assert.equal(doc['@timestamp'], '2026-12-12T14:30:00.000Z');
  assert.equal(doc.host, 'srv-gateway-01');
  assert.equal(doc.service_name, 'gateway-service');
  assert.equal(doc.severity, 'ERROR');
  assert.equal(doc.error_code, 'HTTP_502');
  assert.equal(doc.trace_id, 'tr-nginx-01');
  assert.equal(doc.raw_masked, true);
});

test('ParserFactory parses RFC 3164 Syslog format', () => {
  const raw =
    '<131>Dec 12 14:30:05 srv-order-02 order-service[4521]: ERROR [ERR_SOCKET_RESET] Connection reset by peer trace_id=tr-syslog-01';
  const doc = PiiMasker.maskDocument(factory.parse(raw, '2026-12-12T14:30:05.000Z'));

  assert.equal(doc.host, 'srv-order-02');
  assert.equal(doc.service_name, 'order-service');
  assert.equal(doc.severity, 'ERROR');
  assert.equal(doc.error_code, 'ERR_SOCKET_RESET');
  assert.equal(doc.trace_id, 'tr-syslog-01');
  assert.equal(doc.raw_masked, true);
});

test('ParserFactory parses Multiline Stack-trace Exception format', () => {
  const raw = [
    '2026-12-12T14:30:10.000Z ERROR [payment-service] [srv-payment-02] [trace_id=tr-multi-01] [ERR_UPSTREAM_TIMEOUT] TimeoutException: Gateway timed out',
    '    at PaymentClient.charge (/app/src/payment.ts:84:15)',
    '    at CheckoutService.run (/app/src/checkout.ts:120:9)',
  ].join('\n');

  const doc = PiiMasker.maskDocument(factory.parse(raw));
  assert.equal(doc.host, 'srv-payment-02');
  assert.equal(doc.service_name, 'payment-service');
  assert.equal(doc.severity, 'ERROR');
  assert.equal(doc.error_code, 'ERR_UPSTREAM_TIMEOUT');
  assert.equal(doc.trace_id, 'tr-multi-01');
  assert.equal(doc.metadata?.stack_frames, 2);
  assert.equal(doc.raw_masked, true);
});

test('ParserFactory unwraps Fluent Bit envelope and rejects malformed logs for DLQ', () => {
  const fbWrapped = JSON.stringify({
    '@timestamp': '2026-12-12T14:31:00.000Z',
    log: '<134>Dec 12 14:31:00 srv-cart-01 cart-service[123]: INFO Cart updated trace_id=tr-fb-01',
  });
  const doc = factory.parse(fbWrapped);
  assert.equal(doc.service_name, 'cart-service');
  assert.equal(doc.trace_id, 'tr-fb-01');

  assert.throws(() => factory.parse('{"broken_json": true'), LogParseError);
  assert.throws(() => factory.parse('###CORRUPTED_BINARY_FRAME###'), LogParseError);
});
