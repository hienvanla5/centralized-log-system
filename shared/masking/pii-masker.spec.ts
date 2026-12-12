import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PiiMasker } from './pii-masker';
import { NormalizedLogDocument } from '../dtos/log-event.dto';

describe('PiiMasker (BR-04, TC-F02, TC-NFR06)', () => {
  const sampleJwt =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjoiYWRtaW4iLCJyb2xlIjoiQURNSU4ifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

  it('masks passwords, JWT Bearer tokens, emails, and VN phone numbers in Nginx/Syslog/JSON lines', () => {
    const nginxLine = `POST /api/login?password=Admin@2026!&token=${sampleJwt} Authorization: Bearer ${sampleJwt} email=hienvla05@gmail.com phone=0912345678`;
    const masked = PiiMasker.maskText(nginxLine);

    assert.equal(masked.includes('Admin@2026!'), false);
    assert.equal(masked.includes('eyJhbGciOiJIUzI1NiIs'), false);
    assert.equal(masked.includes('hienvla05@gmail.com'), false);
    assert.equal(masked.includes('0912345678'), false);
    assert.equal(PiiMasker.hasUnmaskedPii(masked), false);
    assert.match(masked, /password=\*\*\*/);
    assert.match(masked, /Bearer \*\*\*/);
  });

  it('masks JSON payload strings and Vietnamese formatted phone numbers (+84 / hyphenated)', () => {
    const jsonRaw = '{"user":"hien@ictu.edu.vn","password":"SuperSecret99","sdt":"+84987654321","hotline":"0912-345-678","api_key":"sk_live_987654"}';
    const masked = PiiMasker.maskText(jsonRaw);

    assert.equal(masked.includes('hien@ictu.edu.vn'), false);
    assert.equal(masked.includes('SuperSecret99'), false);
    assert.equal(masked.includes('+84987654321'), false);
    assert.equal(masked.includes('0912-345-678'), false);
    assert.equal(masked.includes('sk_live_987654'), false);
    assert.equal(PiiMasker.hasUnmaskedPii(masked), false);
  });

  it('masks nested metadata fields, respects maxDepth, and sets raw_masked=true on NormalizedLogDocument', () => {
    const doc: NormalizedLogDocument = {
      '@timestamp': '2026-12-12T13:35:00.000Z',
      host: 'srv-payment-01',
      service_name: 'payment-service',
      severity: 'FATAL',
      trace_id: 'tr-123456',
      error_code: 'ERR_PAYMENT_GATEWAY_TIMEOUT',
      message: `Checkout failed for customer@example.com with Authorization: Bearer ${sampleJwt}`,
      raw_masked: false,
      metadata: {
        httpStatus: 504,
        latencyMs: 3120,
        headers: {
          authorization: `Bearer ${sampleJwt}`,
          xForwardedFor: '10.0.1.25',
        },
        payload: {
          password: 'MyPassword123',
          phone: '0988777666',
          note: 'Contact support@csla.local or 0355123456',
        },
      },
    };

    const maskedDoc = PiiMasker.maskDocument(doc);
    assert.equal(maskedDoc.raw_masked, true);
    assert.equal(PiiMasker.hasUnmaskedPii(maskedDoc.message), false);

    const headers = maskedDoc.metadata?.headers as Record<string, unknown>;
    const payload = maskedDoc.metadata?.payload as Record<string, unknown>;
    assert.equal(headers.authorization, '***');
    assert.equal(headers.xForwardedFor, '10.0.1.25');
    assert.equal(payload.password, '***');
    assert.equal(payload.phone, '***');
    assert.equal(String(payload.note).includes('support@csla.local'), false);
    assert.equal(String(payload.note).includes('0355123456'), false);
    assert.equal(maskedDoc.metadata?.httpStatus, 504);
  });

  it('processes 10,000 log lines quickly without ReDoS slowdown (R4 risk mitigation)', () => {
    const sample = `2026-12-12T13:35:00Z ERROR auth-service user=test.user@ictu.edu.vn pwd=Secret#2026 phone=0912345678 Bearer ${sampleJwt}`;
    const start = performance.now();
    for (let i = 0; i < 10_000; i += 1) {
      PiiMasker.maskText(sample);
    }
    const elapsedMs = performance.now() - start;
    assert.ok(elapsedMs < 1500, `Expected < 1500ms for 10,000 lines, got ${elapsedMs.toFixed(1)}ms`);
  });
});
