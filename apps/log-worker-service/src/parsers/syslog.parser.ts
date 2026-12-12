import { LogSeverity, NormalizedLogDocument } from '@csla/shared';
import { ILogParser, LogParseError } from './parser.interface';

const SYSLOG_RE =
  /^(?:<(\d{1,3})>)?([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+(\S+)\s+([A-Za-z0-9_.\-/]+)(?:\[(\d+)\])?:\s*(.+)$/;

const MONTH_INDEX: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

export class SyslogParser implements ILogParser {
  public readonly formatName = 'syslog' as const;

  canParse(rawLine: string): boolean {
    return SYSLOG_RE.test(rawLine.trim());
  }

  parse(rawLine: string, fallbackTimestamp?: string): NormalizedLogDocument {
    const trimmed = rawLine.trim();
    const match = trimmed.match(SYSLOG_RE);
    if (!match) {
      throw new LogParseError('Line does not match RFC 3164 Syslog format');
    }

    const [, priStr, syslogTime, host, processName, pidStr, body] = match;
    const pri = priStr !== undefined ? Number(priStr) : 134;
    const severity = this.resolveSeverity(pri, body);

    const traceMatch = body.match(/\btrace_id=([^\s\]]+)/i);
    const errCodeMatch = body.match(/\b(ERR_[A-Z0-9_]+|HTTP_5\d{2})\b/);

    return {
      '@timestamp': this.parseSyslogTime(syslogTime, fallbackTimestamp),
      host,
      service_name: processName,
      severity,
      trace_id: traceMatch?.[1] || 'no-trace',
      error_code: errCodeMatch?.[1] || null,
      message: body.trim(),
      raw_masked: false,
      metadata: {
        source_format: 'syslog',
        syslog_pri: pri,
        syslog_facility: Math.floor(pri / 8),
        ...(pidStr ? { pid: Number(pidStr) } : {}),
      },
    };
  }

  private resolveSeverity(pri: number, body: string): LogSeverity {
    const explicit = body.match(/^\s*(FATAL|CRITICAL|ERROR|WARN|INFO)\b/i);
    if (explicit) {
      return explicit[1].toUpperCase() as LogSeverity;
    }

    const level = pri % 8;
    if (level <= 1) return 'FATAL';
    if (level === 2) return 'CRITICAL';
    if (level === 3) return 'ERROR';
    if (level === 4) return 'WARN';
    return 'INFO';
  }

  private parseSyslogTime(raw: string, fallbackTimestamp?: string): string {
    const m = raw.match(/^([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})$/);
    if (m) {
      const [, mon, day, hh, mi, ss] = m;
      const monthIdx = MONTH_INDEX[mon];
      if (monthIdx !== undefined) {
        const now = fallbackTimestamp ? new Date(fallbackTimestamp) : new Date();
        const year = Number.isNaN(now.getTime())
          ? new Date().getUTCFullYear()
          : now.getUTCFullYear();
        const dt = new Date(
          Date.UTC(year, monthIdx, Number(day), Number(hh), Number(mi), Number(ss)),
        );
        if (!Number.isNaN(dt.getTime())) {
          return dt.toISOString();
        }
      }
    }
    return fallbackTimestamp && !Number.isNaN(Date.parse(fallbackTimestamp))
      ? new Date(fallbackTimestamp).toISOString()
      : new Date().toISOString();
  }
}
