import { LogSeverity, NormalizedLogDocument } from '@csla/shared';
import { ILogParser, LogParseError } from './parser.interface';

const NGINX_ACCESS_RE =
  /^(\S+)\s+\S+\s+(\S+)\s+\[([^\]]+)\]\s+"([A-Z]+)\s+(\S+)\s+HTTP\/[0-9.]+"\s+(\d{3})\s+(\d+)(?:\s+"([^"]*)"\s+"([^"]*)")?(.*)$/;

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

export class NginxLogParser implements ILogParser {
  public readonly formatName = 'nginx' as const;

  canParse(rawLine: string): boolean {
    return NGINX_ACCESS_RE.test(rawLine.trim());
  }

  parse(rawLine: string, fallbackTimestamp?: string): NormalizedLogDocument {
    const trimmed = rawLine.trim();
    const match = trimmed.match(NGINX_ACCESS_RE);
    if (!match) {
      throw new LogParseError('Line does not match Nginx access log format');
    }

    const [
      ,
      clientIp,
      remoteUser,
      nginxTime,
      method,
      requestUri,
      statusStr,
      bytesStr,
      referer = '-',
      userAgent = '-',
      extras = '',
    ] = match;

    const status = Number(statusStr);
    const bytes = Number(bytesStr);
    const severity: LogSeverity =
      status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'INFO';
    const errorCode = status >= 400 ? `HTTP_${status}` : null;

    const host = this.extractTag(extras, 'host') || 'nginx-edge';
    const serviceName = this.extractTag(extras, 'service') || 'gateway-service';
    const traceId = this.extractTag(extras, 'trace_id') || 'no-trace';
    const responseTime = this.extractTag(extras, 'rt');

    return {
      '@timestamp': this.parseNginxTime(nginxTime, fallbackTimestamp),
      host,
      service_name: serviceName,
      severity,
      trace_id: traceId,
      error_code: errorCode,
      message: `${method} ${requestUri} -> HTTP ${status} (${bytes} bytes) from ${clientIp}`,
      raw_masked: false,
      metadata: {
        source_format: 'nginx',
        client_ip: clientIp,
        remote_user: remoteUser,
        http_method: method,
        http_status: status,
        response_bytes: bytes,
        referer,
        user_agent: userAgent,
        ...(responseTime ? { response_time_s: Number(responseTime) || responseTime } : {}),
      },
    };
  }

  private extractTag(extras: string, key: string): string | undefined {
    const m = extras.match(new RegExp(`\\b${key}=([^\\s]+)`, 'i'));
    return m?.[1];
  }

  private parseNginxTime(raw: string, fallbackTimestamp?: string): string {
    // Example: 12/Dec/2026:14:30:00 +0000
    const m = raw.match(
      /^(\d{2})\/([A-Z][a-z]{2})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})\s+([+-]\d{4})$/,
    );
    if (m) {
      const [, dd, mon, yyyy, hh, mi, ss] = m;
      const monthIdx = MONTH_INDEX[mon];
      if (monthIdx !== undefined) {
        const dt = new Date(
          Date.UTC(Number(yyyy), monthIdx, Number(dd), Number(hh), Number(mi), Number(ss)),
        );
        if (!Number.isNaN(dt.getTime())) {
          return dt.toISOString();
        }
      }
    }
    if (fallbackTimestamp && !Number.isNaN(Date.parse(fallbackTimestamp))) {
      return new Date(fallbackTimestamp).toISOString();
    }
    return new Date().toISOString();
  }
}
