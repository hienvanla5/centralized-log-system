import { LogSeverity, NormalizedLogDocument, RawLogEvent } from '@csla/shared';
import { ILogParser, LogParseError } from './parser.interface';

export class JsonLogParser implements ILogParser {
  public readonly formatName = 'json' as const;

  canParse(rawLine: string): boolean {
    return rawLine.trimStart().startsWith('{');
  }

  parse(rawLine: string, fallbackTimestamp?: string): NormalizedLogDocument {
    let parsed: RawLogEvent;
    try {
      const value: unknown = JSON.parse(rawLine);
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new LogParseError('JSON payload must be a non-null object');
      }
      parsed = value as RawLogEvent;
    } catch (err) {
      if (err instanceof LogParseError) throw err;
      throw new LogParseError(`Invalid JSON syntax: ${(err as Error).message}`);
    }

    const hasLogSemantics = Boolean(
      parsed.message ||
        parsed.raw ||
        parsed.severity ||
        parsed.service_name ||
        parsed.host ||
        parsed.error_code,
    );
    if (!hasLogSemantics) {
      throw new LogParseError('JSON object is missing canonical log fields');
    }

    const rawTs = parsed['@timestamp'] || parsed.timestamp || fallbackTimestamp;
    const timestamp = this.normalizeIsoTimestamp(rawTs);
    const severity = this.normalizeSeverity(parsed.severity);
    const message = String(parsed.message ?? parsed.raw ?? '');
    if (!message.trim()) {
      throw new LogParseError('JSON log message is empty');
    }

    return {
      '@timestamp': timestamp,
      host: String(parsed.host || 'unknown-host'),
      service_name: String(parsed.service_name || 'unknown-service'),
      severity,
      trace_id: String(parsed.trace_id || 'no-trace'),
      error_code: parsed.error_code ? String(parsed.error_code) : null,
      message,
      raw_masked: false,
      metadata: {
        ...(parsed.metadata || {}),
        source_format: 'json',
      },
    };
  }

  private normalizeIsoTimestamp(value?: string): string {
    if (value) {
      const ms = Date.parse(value);
      if (!Number.isNaN(ms)) {
        return new Date(ms).toISOString();
      }
    }
    return new Date().toISOString();
  }

  private normalizeSeverity(value?: string): LogSeverity {
    const upper = String(value || 'INFO').toUpperCase();
    if (upper === 'FATAL' || upper === 'CRITICAL' || upper === 'ERROR' || upper === 'WARN' || upper === 'INFO') {
      return upper;
    }
    if (upper === 'WARNING') return 'WARN';
    if (upper === 'ERR') return 'ERROR';
    return 'INFO';
  }
}
