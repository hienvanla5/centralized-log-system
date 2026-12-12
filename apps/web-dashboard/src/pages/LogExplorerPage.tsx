import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Database,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  LOG_SEVERITIES,
  type HistogramBucketDto,
  type LogSearchRequestDto,
  type LogSeverity,
  type NormalizedLogDocument,
} from '@csla/shared';
import { LogDetailRow } from '../components/LogDetailRow';
import { SeverityBadge } from '../components/SeverityBadge';
import { extractApiErrorMessage } from '../lib/api-client';
import {
  fetchLogFacetsApi,
  searchLogsApi,
  type LogFacetsResponse,
  type PaginatedLogSearchResponse,
} from '../lib/logs-api';
import { CSLA_CHART_COLORS, SOFT_UI_TOOLTIP_STYLE } from '../theme/charts';

type TimeRangePreset = 'all' | '15m' | '1h' | '24h' | '7d';

const TIME_RANGE_OPTIONS: readonly { value: TimeRangePreset; label: string; ms?: number }[] = [
  { value: 'all', label: 'Tất cả thời gian' },
  { value: '15m', label: '15 phút gần đây', ms: 15 * 60 * 1000 },
  { value: '1h', label: '1 giờ gần đây', ms: 60 * 60 * 1000 },
  { value: '24h', label: '24 giờ gần đây', ms: 24 * 60 * 60 * 1000 },
  { value: '7d', label: '7 ngày gần đây', ms: 7 * 24 * 60 * 60 * 1000 },
] as const;

interface SearchFiltersState {
  query: string;
  host: string;
  service_name: string;
  severity: '' | LogSeverity;
  trace_id: string;
  error_code: string;
  timeRange: TimeRangePreset;
  from: string;
  to: string;
}

const DEFAULT_FILTERS: SearchFiltersState = {
  query: '',
  host: '',
  service_name: '',
  severity: '',
  trace_id: '',
  error_code: '',
  timeRange: 'all',
  from: '',
  to: '',
};

function parseFiltersFromUrl(params: URLSearchParams): {
  filters: SearchFiltersState;
  hasDeepLinkContext: boolean;
} {
  const rawSeverity = (params.get('severity') || '').toUpperCase() as LogSeverity;
  const severity: '' | LogSeverity = LOG_SEVERITIES.includes(rawSeverity) ? rawSeverity : '';

  const rawTimeRange = params.get('timeRange') as TimeRangePreset | null;
  const validRanges: TimeRangePreset[] = ['all', '15m', '1h', '24h', '7d'];
  const timeRange: TimeRangePreset =
    rawTimeRange && validRanges.includes(rawTimeRange) ? rawTimeRange : 'all';

  const parsed: SearchFiltersState = {
    query: (params.get('query') ?? params.get('q') ?? '').trim(),
    host: (params.get('host') ?? '').trim(),
    service_name: (params.get('service') ?? params.get('service_name') ?? '').trim(),
    severity,
    trace_id: (params.get('trace_id') ?? params.get('traceId') ?? '').trim(),
    error_code: (params.get('error_code') ?? params.get('errorCode') ?? '').trim(),
    timeRange,
    from: (params.get('from') ?? '').trim(),
    to: (params.get('to') ?? '').trim(),
  };

  const hasDeepLinkContext = Boolean(
    parsed.host ||
      parsed.service_name ||
      parsed.severity ||
      parsed.trace_id ||
      parsed.error_code ||
      parsed.query,
  );

  return { filters: parsed, hasDeepLinkContext };
}

function serializeFiltersToParams(filters: SearchFiltersState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('query', filters.query.trim());
  if (filters.host.trim()) params.set('host', filters.host.trim());
  if (filters.service_name.trim()) params.set('service', filters.service_name.trim());
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.trace_id.trim()) params.set('trace_id', filters.trace_id.trim());
  if (filters.error_code.trim()) params.set('error_code', filters.error_code.trim());
  if (filters.timeRange !== 'all') params.set('timeRange', filters.timeRange);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  return params;
}

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.${pad(
    date.getUTCMilliseconds(),
    3,
  )}`;
}

function formatHistogramTick(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function buildSearchPayload(
  filters: SearchFiltersState,
  page: number,
  pageSize: number,
): LogSearchRequestDto {
  const payload: LogSearchRequestDto = { page, pageSize };
  if (filters.query.trim()) payload.query = filters.query.trim();
  if (filters.host.trim()) payload.host = filters.host.trim();
  if (filters.service_name.trim()) payload.service_name = filters.service_name.trim();
  if (filters.severity) payload.severity = filters.severity;
  if (filters.trace_id.trim()) payload.trace_id = filters.trace_id.trim();
  if (filters.error_code.trim()) payload.error_code = filters.error_code.trim();

  if (filters.from || filters.to) {
    if (filters.from) payload.from = filters.from;
    if (filters.to) payload.to = filters.to;
  } else {
    const preset = TIME_RANGE_OPTIONS.find((opt) => opt.value === filters.timeRange);
    if (preset?.ms) {
      const now = Date.now();
      payload.from = new Date(now - preset.ms).toISOString();
      payload.to = new Date(now).toISOString();
    }
  }
  return payload;
}

export const LogExplorerPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlKey = searchParams.toString();

  const initialParsed = useMemo(() => parseFiltersFromUrl(searchParams), [urlKey]);

  const [filters, setFilters] = useState<SearchFiltersState>(initialParsed.filters);
  const [appliedFilters, setAppliedFilters] = useState<SearchFiltersState>(initialParsed.filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
  const [deepLinkMode, setDeepLinkMode] = useState<boolean>(initialParsed.hasDeepLinkContext);
  const [traceDrilldownDone, setTraceDrilldownDone] = useState<boolean>(false);

  const [facets, setFacets] = useState<LogFacetsResponse>({
    hosts: [],
    services: [],
    severities: [],
    errorCodes: [],
  });

  const [result, setResult] = useState<PaginatedLogSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Click 1 (Deep-link Auto-Hydration): Keep filter state synchronized with URL query params
  useEffect(() => {
    const parsed = parseFiltersFromUrl(searchParams);
    setFilters(parsed.filters);
    setAppliedFilters(parsed.filters);
    setPage(1);
    setExpandedRowKey(null);
    if (parsed.hasDeepLinkContext) {
      setDeepLinkMode(true);
    }
  }, [urlKey]);

  const executeSearch = useCallback(
    async (nextFilters: SearchFiltersState, nextPage: number, nextPageSize: number) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const payload = buildSearchPayload(nextFilters, nextPage, nextPageSize);
        const data = await searchLogsApi(payload);
        setResult(data);
      } catch (err) {
        setErrorMsg(extractApiErrorMessage(err, 'Không thể truy vấn dữ liệu log từ Elasticsearch.'));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void fetchLogFacetsApi()
      .then(setFacets)
      .catch(() => {
        // Facets are best-effort; manual search still works if facets fail.
      });
  }, []);

  useEffect(() => {
    void executeSearch(appliedFilters, page, pageSize);
  }, [appliedFilters, page, pageSize, executeSearch]);

  const applyAndSyncFilters = (nextFilters: SearchFiltersState) => {
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setPage(1);
    setExpandedRowKey(null);
    setSearchParams(serializeFiltersToParams(nextFilters), { replace: false });
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    applyAndSyncFilters({ ...filters });
  };

  const handleReset = () => {
    setDeepLinkMode(false);
    setTraceDrilldownDone(false);
    applyAndSyncFilters(DEFAULT_FILTERS);
  };

  const clearSingleFilter = (key: keyof SearchFiltersState) => {
    const updated: SearchFiltersState = {
      ...appliedFilters,
      [key]: key === 'timeRange' ? 'all' : '',
    };
    if (key === 'trace_id') {
      setTraceDrilldownDone(false);
    }
    applyAndSyncFilters(updated);
  };

  /**
   * Click 3 (BR-12 / NFR-09): 1-click "Filter by trace_id" inside expanded row.
   * Clears narrower host/service/severity constraints so the engineer views
   * the FULL cross-service distributed trace chain immediately.
   */
  const handleFilterByTraceId = (traceId: string) => {
    setTraceDrilldownDone(true);
    applyAndSyncFilters({
      ...DEFAULT_FILTERS,
      trace_id: traceId,
    });
  };

  const handleFilterByHost = (host: string) => {
    applyAndSyncFilters({ ...appliedFilters, host });
  };

  const handleFilterByService = (serviceName: string) => {
    applyAndSyncFilters({ ...appliedFilters, service_name: serviceName });
  };

  const hostOptions = useMemo(() => {
    const set = new Set(facets.hosts);
    if (filters.host) set.add(filters.host);
    return [...set].sort();
  }, [facets.hosts, filters.host]);

  const serviceOptions = useMemo(() => {
    const set = new Set(facets.services);
    if (filters.service_name) set.add(filters.service_name);
    return [...set].sort();
  }, [facets.services, filters.service_name]);

  const histogramData = useMemo(() => {
    const buckets: HistogramBucketDto[] = result?.histogram ?? [];
    return buckets.map((bucket) => {
      const errorCount = bucket.errorCount ?? 0;
      return {
        label: formatHistogramTick(bucket.timestamp),
        fullTimestamp: formatUtcTimestamp(bucket.timestamp),
        normalCount: Math.max(0, bucket.count - errorCount),
        errorCount,
        total: bucket.count,
      };
    });
  }, [result?.histogram]);

  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / pageSize));
  const items: NormalizedLogDocument[] = result?.items ?? [];

  const activeChips = useMemo(() => {
    const chips: { key: keyof SearchFiltersState; label: string; value: string }[] = [];
    if (appliedFilters.query) chips.push({ key: 'query', label: 'Từ khóa', value: appliedFilters.query });
    if (appliedFilters.host) chips.push({ key: 'host', label: 'Host', value: appliedFilters.host });
    if (appliedFilters.service_name) {
      chips.push({ key: 'service_name', label: 'Service', value: appliedFilters.service_name });
    }
    if (appliedFilters.severity) {
      chips.push({ key: 'severity', label: 'Severity', value: appliedFilters.severity });
    }
    if (appliedFilters.trace_id) {
      chips.push({ key: 'trace_id', label: 'Trace ID', value: appliedFilters.trace_id });
    }
    if (appliedFilters.error_code) {
      chips.push({ key: 'error_code', label: 'Error Code', value: appliedFilters.error_code });
    }
    if (appliedFilters.timeRange !== 'all') {
      const lbl =
        TIME_RANGE_OPTIONS.find((t) => t.value === appliedFilters.timeRange)?.label ??
        appliedFilters.timeRange;
      chips.push({ key: 'timeRange', label: 'Khung giờ', value: lbl });
    }
    return chips;
  }, [appliedFilters]);

  return (
    <div className="space-y-4">
      {/* Deep-Link <= 3 Clicks Investigation Banner (NFR-09 / BR-12 / Figure 5.2) */}
      {deepLinkMode && (
        <div className="neu-card px-4 py-3 border-brand-teal/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <div className="h-8 w-8 rounded-xl bg-brand-teal/15 text-brand-teal flex items-center justify-center shrink-0">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="font-bold text-ink-primary">
                Luồng điều tra nhanh Deep-link (&lt;= 3 clicks — NFR-09)
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary mt-0.5">
                <span className="inline-flex items-center gap-1 font-semibold text-brand-teal">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  1. Đã nạp ngữ cảnh từ URL
                </span>
                <span>→</span>
                <span
                  className={
                    expandedRowKey || traceDrilldownDone
                      ? 'inline-flex items-center gap-1 font-semibold text-brand-teal'
                      : 'font-semibold text-brand-navy'
                  }
                >
                  {(expandedRowKey || traceDrilldownDone) && <CheckCircle2 className="h-3.5 w-3.5" />}
                  2. Nhấp dòng log xem Stack Trace
                </span>
                <span>→</span>
                <span
                  className={
                    traceDrilldownDone
                      ? 'inline-flex items-center gap-1 font-semibold text-brand-teal'
                      : 'text-ink-muted'
                  }
                >
                  {traceDrilldownDone && <CheckCircle2 className="h-3.5 w-3.5" />}
                  3. Bấm &quot;Filter by trace_id&quot;
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDeepLinkMode(false)}
            className="neu-btn px-2.5 py-1 text-xs"
            aria-label="Đóng thanh hướng dẫn Deep-link"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 1. Search & Multi-Dimensional Filter Panel */}
      <section className="neu-card p-4 sm:p-5 space-y-4" aria-label="Bộ lọc tìm kiếm log">
        <form onSubmit={handleSearchSubmit} className="space-y-3.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={filters.query}
                onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                placeholder="Tìm kiếm toàn văn trên message, error_code, trace_id (vd: TIMEOUT, ERR_PAYMENT_GATEWAY_TIMEOUT)..."
                className="neu-input pl-10 pr-9 font-mono text-xs sm:text-sm"
                aria-label="Từ khóa tìm kiếm log"
              />
              {filters.query && (
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, query: '' }))}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-ink-muted hover:text-ink-primary"
                  aria-label="Xóa từ khóa"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button type="submit" disabled={loading} className="neu-btn-primary px-5">
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Tìm kiếm</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="neu-btn px-3.5"
                title="Đặt lại toàn bộ bộ lọc"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Đặt lại</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Khung thời gian
              </label>
              <div className="relative">
                <Clock
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted"
                  aria-hidden="true"
                />
                <select
                  value={filters.timeRange}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      timeRange: e.target.value as TimeRangePreset,
                      from: '',
                      to: '',
                    }))
                  }
                  className="neu-input pl-8 py-2 text-xs sm:text-sm"
                  aria-label="Chọn khung thời gian"
                >
                  {TIME_RANGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Máy chủ (Host)
              </label>
              <select
                value={filters.host}
                onChange={(e) => setFilters((prev) => ({ ...prev, host: e.target.value }))}
                className="neu-input py-2 text-xs sm:text-sm font-mono"
                aria-label="Lọc theo máy chủ"
              >
                <option value="">Tất cả Host ({hostOptions.length})</option>
                {hostOptions.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Dịch vụ (Service)
              </label>
              <select
                value={filters.service_name}
                onChange={(e) => setFilters((prev) => ({ ...prev, service_name: e.target.value }))}
                className="neu-input py-2 text-xs sm:text-sm font-mono"
                aria-label="Lọc theo dịch vụ"
              >
                <option value="">Tất cả Service ({serviceOptions.length})</option>
                {serviceOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Mức lỗi (Severity)
              </label>
              <select
                value={filters.severity}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, severity: e.target.value as '' | LogSeverity }))
                }
                className="neu-input py-2 text-xs sm:text-sm font-mono"
                aria-label="Lọc theo mức độ lỗi"
              >
                <option value="">Tất cả mức độ</option>
                {LOG_SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Trace ID
              </label>
              <input
                type="text"
                value={filters.trace_id}
                onChange={(e) => setFilters((prev) => ({ ...prev, trace_id: e.target.value }))}
                placeholder="vd: tr-fatal-..."
                className="neu-input py-2 text-xs sm:text-sm font-mono"
                aria-label="Lọc chính xác theo Trace ID"
              />
            </div>
          </div>
        </form>

        {/* Telemetry & Active Filter Chips Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-neu-border/80 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary font-mono tabular-nums">
              <Filter className="h-3.5 w-3.5 text-brand-navy" aria-hidden="true" />
              {(result?.total ?? 0).toLocaleString('vi-VN')} bản ghi khớp
            </span>

            {result && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                  result.cacheHit
                    ? 'bg-brand-teal/10 text-brand-teal border-brand-teal/40'
                    : 'bg-brand-navy/10 text-brand-navy border-brand-navy/30'
                }`}
              >
                {result.cacheHit ? (
                  <>
                    <Zap className="h-3 w-3" aria-hidden="true" />
                    Redis Cache HIT (30s) · {result.tookMs} ms
                  </>
                ) : (
                  <>
                    <Database className="h-3 w-3" aria-hidden="true" />
                    Elasticsearch Live · {result.tookMs} ms
                  </>
                )}
              </span>
            )}

            <span className="inline-flex items-center gap-1 rounded-lg border border-brand-teal/30 bg-neu-inset px-2 py-0.5 font-mono text-[11px] text-brand-teal">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              100% PII Masked
            </span>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => clearSingleFilter(chip.key)}
                  className="inline-flex items-center gap-1 rounded-lg bg-neu-inset border border-brand-navy/25 px-2 py-0.5 text-[11px] text-brand-navy hover:border-brand-navy"
                  title={`Bỏ lọc ${chip.label}`}
                >
                  <span className="font-semibold">{chip.label}:</span>
                  <span className="font-mono max-w-[140px] truncate">{chip.value}</span>
                  <X className="h-3 w-3 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="neu-card border-sev-fatalBorder/50 bg-sev-fatalBg/80 px-4 py-3 text-sm text-sev-fatalText flex items-center gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 2. Recharts Timeline Histogram (Figure 5.2) */}
      <section className="neu-card p-4 sm:p-5 space-y-3" aria-label="Biểu đồ mật độ log theo thời gian">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand-navy" aria-hidden="true" />
            <h2 className="text-sm font-bold text-ink-primary">
              Biểu đồ Mật độ Log theo Thời gian (Timeline Histogram)
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: CSLA_CHART_COLORS.histogramInfo }}
              />
              INFO / WARN
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: CSLA_CHART_COLORS.histogramError }}
              />
              ERROR / CRITICAL / FATAL
            </span>
          </div>
        </div>

        <div className="h-[195px] w-full">
          {histogramData.length === 0 ? (
            <div className="h-full neu-inset flex items-center justify-center text-xs text-ink-muted">
              {loading
                ? 'Đang tổng hợp biểu đồ date_histogram từ Elasticsearch...'
                : 'Chưa có dữ liệu phân bố thời gian cho bộ lọc hiện tại.'}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData} margin={{ top: 8, right: 12, left: 0, bottom: 2 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={CSLA_CHART_COLORS.gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fill: CSLA_CHART_COLORS.axisTick,
                    fontSize: 11,
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                  axisLine={{ stroke: CSLA_CHART_COLORS.gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  width={46}
                  tick={{
                    fill: CSLA_CHART_COLORS.axisTick,
                    fontSize: 11,
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={SOFT_UI_TOOLTIP_STYLE}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullTimestamp
                      ? `UTC: ${payload[0].payload.fullTimestamp}`
                      : ''
                  }
                />
                <Bar
                  dataKey="normalCount"
                  stackId="logs"
                  name="Log thường (INFO/WARN)"
                  fill={CSLA_CHART_COLORS.histogramInfo}
                  maxBarSize={34}
                />
                <Bar
                  dataKey="errorCount"
                  stackId="logs"
                  name="Log lỗi (ERROR/CRIT/FATAL)"
                  fill={CSLA_CHART_COLORS.histogramError}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={34}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 3. Expandable Log Events Table (Click 2 -> LogDetailRow -> Click 3 Filter by trace_id) */}
      <section className="neu-card overflow-hidden" aria-label="Bảng kết quả bản ghi log">
        <div className="px-4 py-2.5 border-b border-neu-border/80 flex items-center justify-between text-xs text-ink-secondary">
          <span>
            Nhấp bất kỳ dòng log nào để bung xem <strong className="text-ink-primary">Stack Trace</strong>,{' '}
            <strong className="text-ink-primary">JSON Payload</strong> và lọc nhanh{' '}
            <strong className="font-mono text-brand-navy">trace_id</strong>.
          </span>
          {expandedRowKey && (
            <button
              type="button"
              onClick={() => setExpandedRowKey(null)}
              className="text-brand-navy font-semibold hover:underline"
            >
              Thu gọn chi tiết
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neu-border bg-neu-inset/60 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <th className="py-2.5 pl-3 pr-1 w-8" aria-label="Mở rộng" />
                <th className="py-2.5 px-3 whitespace-nowrap">Thời gian (UTC)</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Mức độ</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Service / Host</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Mã lỗi / Trace ID</th>
                <th className="py-2.5 px-3">Nội dung Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neu-border/70 text-xs">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-ink-muted">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Đang tải bản ghi log từ Elasticsearch...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-ink-muted">
                    Không tìm thấy bản ghi log phù hợp với điều kiện lọc hiện tại.
                  </td>
                </tr>
              ) : (
                items.map((doc, idx) => {
                  const rowKey = `${doc['@timestamp']}-${doc.trace_id}-${idx}`;
                  const isExpanded = expandedRowKey === rowKey;
                  const firstLine = doc.message.split(/\r?\n/)[0];
                  return (
                    <React.Fragment key={rowKey}>
                      <tr
                        onClick={() => setExpandedRowKey(isExpanded ? null : rowKey)}
                        className={`cursor-pointer transition-colors ${
                          isExpanded
                            ? 'bg-brand-navy/[0.06]'
                            : 'hover:bg-neu-inset/60'
                        }`}
                        aria-expanded={isExpanded}
                      >
                        <td className="py-2.5 pl-3 pr-1 text-ink-muted">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-ink-secondary whitespace-nowrap tabular-nums">
                          {formatUtcTimestamp(doc['@timestamp'])}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <SeverityBadge severity={doc.severity} compact />
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          <div className="font-semibold text-ink-primary">{doc.service_name}</div>
                          <div className="text-[11px] text-ink-muted">{doc.host}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          {doc.error_code ? (
                            <div className="text-[11px] font-semibold text-sev-fatalText">
                              {doc.error_code}
                            </div>
                          ) : (
                            <div className="text-[11px] text-ink-muted">—</div>
                          )}
                          <div className="text-[11px] text-brand-navy truncate max-w-[175px]">
                            {doc.trace_id}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-ink-primary max-w-md truncate">
                          {firstLine}
                        </td>
                      </tr>

                      {isExpanded && (
                        <LogDetailRow
                          doc={doc}
                          colSpan={6}
                          onFilterByTraceId={handleFilterByTraceId}
                          onFilterByHost={handleFilterByHost}
                          onFilterByService={handleFilterByService}
                        />
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-neu-border/80 bg-neu-surface text-xs text-ink-secondary">
          <div className="flex items-center gap-2">
            <span>Hiển thị</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
                setExpandedRowKey(null);
              }}
              className="neu-input w-auto py-1 px-2.5 text-xs font-mono"
              aria-label="Số dòng mỗi trang"
            >
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>dòng / trang</span>
          </div>

          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>
              Trang <strong>{page}</strong> / {totalPages.toLocaleString('vi-VN')}
            </span>
            <button
              type="button"
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                setExpandedRowKey(null);
              }}
              disabled={page <= 1 || loading}
              className="neu-btn px-2.5 py-1.5 text-xs"
              aria-label="Trang trước"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                setExpandedRowKey(null);
              }}
              disabled={page >= totalPages || loading}
              className="neu-btn px-2.5 py-1.5 text-xs"
              aria-label="Trang sau"
            >
              <span>Sau</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
