import { LogSeverity, NormalizedLogDocument } from '@csla/shared';
import { ILogParser, LogParseError } from './parser.interface';

const STRUCTURED_MULTILINE_RE =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))\s+(INFO|WARN|ERROR|CRITICAL|FATAL)\s+\[([^\]]+)\]\s+\[([^\]]+)\](?:\s+\[trace_id=([^\]]+)\])?(?:\s+\[([A-Z0-9_]+)\])?\s+([\s\S]+)$/;

const STACK_FRAME_RE = /^\s+(?:at\s+|Caused by:)/m;

export class MultilineLogParser implements ILogParser {
  public readonly formatName = 'multiline' as const;

  canParse(rawLine: string): boolean {
    const trimmed = rawLine.trim();
    if (STRUCTURED_MULTILINE_RE.test(trimmed)) {
      return true;
    }
    return trimmed.includes('\n') && STACK_FRAME_RE.test(trimmed);
  }

  parse(rawLine: string, fallbackTimestamp?: string): NormalizedLogDocument {
    const trimmed = rawLine.trim();
    const structured = trimmed.match(STRUCTURED_MULTILINE_RE);

    if (structured) {
      const [, ts, sev, serviceName, host, traceId, errorCode, fullMessage] = structured;
      const frames = fullMessage
        .split(/\r?\n/)
        .filter((line) => /^\s+at\s+/.test(line)).length;

      return {
        '@timestamp': Number.isNaN(Date.parse(ts))
          ? new Date().toISOString()
          : new Date(ts).toISOString(),
        host: host.trim(),
        service_name: serviceName.trim(),
        severity: sev.toUpperCase() as LogSeverity,
        trace_id: traceId?.trim() || 'no-trace',
        error_code: errorCode?.trim() || null,
        message: fullMessage.trim(),
        raw_masked: false,
        metadata: {
          source_format: 'multiline',
          stack_frames: frames,
          has_stack_trace: frames > 0,
        },
      };
    }

    if (trimmed.includes('\n') && STACK_FRAME_RE.test(trimmed)) {
      const severityMatch = trimmed.match(/\b(FATAL|CRITICAL|ERROR|WARN)\b/i);
      const traceMatch = trimmed.match(/\btrace_id=([^\s\]]+)/i);
      const errCodeMatch = trimmed.match(/\b(ERR_[A-Z0-9_]+)\b/);
      const frames = trimmed
        .split(/\r?\n/)
        .filter((line) => /^\s+at\s+/.test(line)).length;

      return {
        '@timestamp':
          fallbackTimestamp && !Number.isNaN(Date.parse(fallbackTimestamp))
            ? new Date(fallbackTimestamp).toISOString()
            : new Date().toISOString(),
        host: 'unknown-host',
        service_name: 'unknown-service',
        severity: (severityMatch?.[1]?.toUpperCase() as LogSeverity) || 'ERROR',
        trace_id: traceMatch?.[1] || 'no-trace',
        error_code: errCodeMatch?.[1] || 'ERR_UNHANDLED_EXCEPTION',
        message: trimmed,
        raw_masked: false,
        metadata: {
          source_format: 'multiline',
          stack_frames: frames,
          has_stack_trace: frames > 0,
        },
      };
    }

    throw new LogParseError('Payload does not match multiline stack-trace log format');
  }
}
