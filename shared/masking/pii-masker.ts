import { NormalizedLogDocument } from '../dtos/log-event.dto';

const MASK = '***';

/**
 * Linear-time O(n) regular expressions for PII & secret redaction (BR-04, R4 mitigation).
 * Designed with no nested quantifiers to avoid catastrophic backtracking under 100k events/min.
 */
const BEARER_TOKEN_RE = /(Bearer\s+)[A-Za-z0-9\-_]+(?:\.[A-Za-z0-9\-_]+){0,2}/gi;
const RAW_JWT_RE = /\beyJ[A-Za-z0-9\-_]{6,}\.[A-Za-z0-9\-_]{6,}\.[A-Za-z0-9\-_]{6,}\b/g;
const JSON_SECRET_RE =
  /("(?:password|passwd|pwd|secret|token|access_token|refresh_token|api_key|apikey|authorization)"\s*:\s*")[^"]*(")/gi;
const KV_SECRET_RE =
  /(\b(?:password|passwd|pwd|secret|token|access_token|refresh_token|api_key|apikey)\b\s*[:=]\s*['"]?)([^'"\s,&;}\]]+)(['"]?)/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const VN_PHONE_RE =
  /(?<!\d)(?:\+84|84|0)(?:[35789]\d{8}|[35789]\d{2}[-.\s]\d{3}[-.\s]\d{3})(?!\d)/g;

const SENSITIVE_KEY_RE =
  /^(?:password|passwd|pwd|secret|token|access_token|refresh_token|api_key|apikey|authorization|email|phone|phone_number|sdt|cccd|credit_card)$/i;

export class PiiMasker {
  /**
   * Redacts passwords, Bearer/JWT tokens, API keys, emails, and phone numbers in raw text.
   */
  static maskText(input: string): string {
    if (!input) {
      return input;
    }

    let result = input;
    result = result.replace(BEARER_TOKEN_RE, `$1${MASK}`);
    result = result.replace(RAW_JWT_RE, MASK);
    result = result.replace(JSON_SECRET_RE, `$1${MASK}$2`);
    result = result.replace(KV_SECRET_RE, `$1${MASK}$3`);
    result = result.replace(EMAIL_RE, MASK);
    result = result.replace(VN_PHONE_RE, MASK);
    return result;
  }

  /**
   * Safely masks nested metadata objects up to maxDepth (default 5) with cycle protection.
   */
  static maskObject<T>(value: T, maxDepth = 5, seen = new WeakSet<object>()): T {
    if (value === null || value === undefined) {
      return value;
    }
    if (typeof value === 'string') {
      return PiiMasker.maskText(value) as unknown as T;
    }
    if (typeof value !== 'object') {
      return value;
    }
    if (seen.has(value as object)) {
      return '[Circular]' as unknown as T;
    }
    if (maxDepth <= 0) {
      return '[MaxDepth]' as unknown as T;
    }

    seen.add(value as object);

    if (Array.isArray(value)) {
      return value.map((item) => PiiMasker.maskObject(item, maxDepth - 1, seen)) as unknown as T;
    }

    const inputRecord = value as Record<string, unknown>;
    const maskedRecord: Record<string, unknown> = {};
    for (const [key, fieldValue] of Object.entries(inputRecord)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        maskedRecord[key] = MASK;
      } else {
        maskedRecord[key] = PiiMasker.maskObject(fieldValue, maxDepth - 1, seen);
      }
    }
    return maskedRecord as T;
  }

  /**
   * Masks a normalized log document prior to Elasticsearch bulk indexing (BR-04).
   * Always sets `raw_masked = true`.
   */
  static maskDocument(doc: NormalizedLogDocument): NormalizedLogDocument {
    return {
      ...doc,
      message: PiiMasker.maskText(doc.message),
      metadata: doc.metadata ? PiiMasker.maskObject(doc.metadata) : undefined,
      raw_masked: true,
    };
  }

  /**
   * Helper for Chapter 5 audit checks (TC-F02 / TC-NFR06): verifies no raw PII remains.
   */
  static hasUnmaskedPii(text: string): boolean {
    if (!text) {
      return false;
    }
    const checks = [
      /Bearer\s+(?!\*\*\*)(?:[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)/i,
      /\beyJ[A-Za-z0-9\-_]{6,}\.[A-Za-z0-9\-_]{6,}\.[A-Za-z0-9\-_]{6,}\b/,
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
      /(?<!\d)(?:\+84|84|0)(?:[35789]\d{8}|[35789]\d{2}[-.\s]\d{3}[-.\s]\d{3})(?!\d)/,
      /\b(?:password|passwd|pwd|secret|api_key|access_token)\b\s*[:=]\s*['"]?(?!\*\*\*)[^'"\s,&;}\]]+/i,
    ];
    return checks.some((regex) => regex.test(text));
  }
}
