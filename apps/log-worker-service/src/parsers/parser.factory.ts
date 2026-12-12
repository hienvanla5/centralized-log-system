import { Injectable } from '@nestjs/common';
import { NormalizedLogDocument } from '@csla/shared';
import { JsonLogParser } from './json.parser';
import { MultilineLogParser } from './multiline.parser';
import { NginxLogParser } from './nginx.parser';
import { ILogParser, LogParseError } from './parser.interface';
import { SyslogParser } from './syslog.parser';

/**
 * GoF Factory Method selecting the proper ILogParser Strategy (Table 3.14 / STR-015).
 * Automatically unwraps Fluent Bit `{"@timestamp":"...","log":"..."}` envelopes
 * and throws `LogParseError` on any corrupt/unrecognized payload for 100% DLQ isolation (BR-05).
 */
@Injectable()
export class ParserFactory {
  private readonly jsonParser = new JsonLogParser();
  private readonly syslogParser = new SyslogParser();
  private readonly nginxParser = new NginxLogParser();
  private readonly multilineParser = new MultilineLogParser();

  getParser(rawLine: string): ILogParser {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      throw new LogParseError('Empty log payload');
    }

    if (this.jsonParser.canParse(trimmed)) {
      return this.jsonParser;
    }
    if (this.syslogParser.canParse(trimmed)) {
      return this.syslogParser;
    }
    if (this.nginxParser.canParse(trimmed)) {
      return this.nginxParser;
    }
    if (this.multilineParser.canParse(trimmed)) {
      return this.multilineParser;
    }

    throw new LogParseError('Unrecognized log format (expected JSON, Nginx, Syslog, or Multiline)');
  }

  /**
   * Unwraps Fluent Bit tail envelope if present, selects the matching Strategy parser,
   * and returns a canonical 9-field NormalizedLogDocument (Table 3.10).
   */
  parse(rawPayload: string, fallbackTimestamp?: string): NormalizedLogDocument {
    const unwrapped = this.unwrapFluentBitEnvelope(rawPayload, fallbackTimestamp);
    const parser = this.getParser(unwrapped.payload);
    return parser.parse(unwrapped.payload, unwrapped.timestamp);
  }

  private unwrapFluentBitEnvelope(
    rawPayload: string,
    fallbackTimestamp?: string,
  ): { payload: string; timestamp?: string } {
    const trimmed = rawPayload.trim();
    if (!trimmed.startsWith('{')) {
      return { payload: trimmed, timestamp: fallbackTimestamp };
    }

    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        typeof parsed.log === 'string' &&
        parsed.service_name === undefined &&
        parsed.severity === undefined &&
        parsed.message === undefined
      ) {
        let inner = parsed.log.trim();
        // Restore escaped newlines produced by `--mode=file` flattened stack traces
        if (inner.includes('\\n    at ')) {
          inner = inner.replace(/\\n/g, '\n');
        }
        const outerTs =
          typeof parsed['@timestamp'] === 'string'
            ? parsed['@timestamp']
            : fallbackTimestamp;
        return { payload: inner, timestamp: outerTs };
      }
    } catch {
      // Leave corrupt JSON untouched so JsonLogParser throws LogParseError -> DLQ
    }

    return { payload: trimmed, timestamp: fallbackTimestamp };
  }
}
