import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Database,
  Gauge,
  HardDrive,
  Layers,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Server,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { extractApiErrorMessage } from '../lib/api-client';
import {
  fetchObservabilityMetricsApi,
  type ObservabilityMetricsResponse,
} from '../lib/observability-api';
import { CSLA_CHART_COLORS, SOFT_UI_TOOLTIP_STYLE } from '../theme/charts';

const POLL_INTERVAL_MS = 5000;

function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(value));
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let size = bytes;
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024;
    idx += 1;
  }
  return `${size.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const ES_STATUS_STYLE: Record<
  ObservabilityMetricsResponse['elasticsearch']['status'],
  { label: string; badgeClass: string; dotClass: string }
> = {
  green: {
    label: 'Ổn định',
    badgeClass: 'bg-brand-teal/15 text-brand-teal border-brand-teal/40',
    dotClass: 'bg-brand-teal',
  },
  yellow: {
    label: 'Cảnh báo',
    badgeClass: 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50',
    dotClass: 'bg-sev-warnBorder',
  },
  red: {
    label: 'Nguy cấp',
    badgeClass: 'bg-sev-fatalBg text-sev-fatalText border-sev-fatalBorder/60',
    dotClass: 'bg-sev-fatalBorder',
  },
  unknown: {
    label: 'Không rõ',
    badgeClass: 'bg-neu-inset text-ink-muted border-neu-border',
    dotClass: 'bg-ink-muted',
  },
};

export const ObservabilityPage: React.FC = () => {
  const [metrics, setMetrics] = useState<ObservabilityMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pollingActive, setPollingActive] = useState(true);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inFlightRef = useRef(false);

  const loadMetrics = useCallback(async (force = false, silent = false) => {
    if (inFlightRef.current && !force) return;
    inFlightRef.current = true;
    if (!silent) {
      setRefreshing(true);
    }
    try {
      const data = await fetchObservabilityMetricsApi(force);
      setMetrics(data);
      setErrorMsg(null);
      setLastFetchedAt(new Date().toISOString());
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(err, 'Không thể tải dữ liệu giám sát hệ thống từ máy chủ.'),
      );
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadMetrics(false, false);
  }, [loadMetrics]);

  useEffect(() => {
    if (!pollingActive) return undefined;
    const timer = window.setInterval(() => {
      void loadMetrics(false, true);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [pollingActive, loadMetrics]);

  const chartData = useMemo(() => {
    const raw = metrics?.history ?? [];
    if (raw.length > 0) {
      return raw.slice(-30).map((pt) => ({
        ...pt,
        timeLabel: formatShortTime(pt.timestamp),
      }));
    }
    if (!metrics) return [];
    return [
      {
        timestamp: metrics.timestamp,
        timeLabel: formatShortTime(metrics.timestamp),
        ingestionRatePerMin: metrics.ingestionRatePerMin,
        hotPathGroupLag: metrics.kafkaLag.hotPathGroupLag,
        coldPathGroupLag: metrics.kafkaLag.coldPathGroupLag,
        totalQueueBacklog: metrics.kafkaLag.totalQueueBacklog,
        dlqCount: metrics.dlq.dlqCount,
        parseErrorRatePercent: metrics.dlq.parseErrorRatePercent,
        diskUsedPercent: metrics.elasticsearch.diskUsedPercent,
      },
    ];
  }, [metrics]);

  const esStatusMeta = ES_STATUS_STYLE[metrics?.elasticsearch.status ?? 'unknown'];
  const allServicesHealthy = metrics
    ? Object.values(metrics.serviceHealth).every(Boolean)
    : false;

  const serviceCards = useMemo(() => {
    const sh = metrics?.serviceHealth;
    return [
      {
        key: 'kafka',
        name: 'Apache Kafka',
        role: 'Hàng đợi trung chuyển log · 3 phân vùng',
        healthy: sh?.kafka ?? false,
        detail: 'Tiếp nhận & điều phối luồng log thời gian thực',
        icon: Layers,
      },
      {
        key: 'elasticsearch',
        name: 'Elasticsearch',
        role: 'Kho lưu trữ & tìm kiếm log tập trung',
        healthy: sh?.elasticsearch ?? false,
        detail: 'Lưu trữ chỉ mục theo ngày & nén dữ liệu cũ',
        icon: HardDrive,
      },
      {
        key: 'redis',
        name: 'Redis',
        role: 'Bộ nhớ đệm tốc độ cao',
        healthy: sh?.redis ?? false,
        detail: 'Gom trùng cảnh báo 60 giây · Đệm tìm kiếm 30 giây',
        icon: Zap,
      },
      {
        key: 'postgres',
        name: 'PostgreSQL',
        role: 'Cơ sở dữ liệu quản trị hệ thống',
        healthy: sh?.postgres ?? false,
        detail: 'Lưu tài khoản, quy tắc, sự cố & báo cáo (tách biệt kho log)',
        icon: Database,
      },
    ];
  }, [metrics]);

  return (
    <div className="space-y-5">
      {/* Thanh trạng thái & điều khiển tự động cập nhật */}
      <section className="neu-card px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              pollingActive
                ? 'bg-brand-teal/15 text-brand-teal border-brand-teal/40'
                : 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                pollingActive ? 'bg-brand-teal animate-pulse' : 'bg-sev-warnBorder'
              }`}
            />
            {pollingActive ? 'Đang tự động cập nhật · mỗi 5 giây' : 'Đã tạm dừng tự động cập nhật'}
          </span>
          {metrics && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                allServicesHealthy
                  ? 'bg-brand-teal/10 text-brand-teal border-brand-teal/30'
                  : 'bg-sev-fatalBg text-sev-fatalText border-sev-fatalBorder/50'
              }`}
            >
              {allServicesHealthy ? '4/4 dịch vụ hạ tầng ổn định' : 'Phát hiện dịch vụ suy giảm'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {lastFetchedAt && (
            <div className="neu-inset px-3 py-1.5 text-xs font-mono text-ink-secondary tabular-nums">
              Cập nhật lúc <strong className="text-ink-primary">{formatShortTime(lastFetchedAt)}</strong>
            </div>
          )}

          <button
            type="button"
            onClick={() => setPollingActive((prev) => !prev)}
            className="neu-btn text-xs sm:text-sm"
            data-testid="toggle-polling-btn"
          >
            {pollingActive ? (
              <>
                <Pause className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 text-brand-teal" aria-hidden="true" />
                <span>Tiếp tục cập nhật</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void loadMetrics(true, false)}
            disabled={refreshing}
            className="neu-btn-primary text-xs sm:text-sm"
            data-testid="refresh-metrics-btn"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới ngay</span>
          </button>
        </div>
      </section>

      {/* Thông báo lỗi & cảnh báo tài nguyên hệ thống */}
      {errorMsg && (
        <div
          role="alert"
          className="neu-card border-sev-fatalBorder/60 bg-sev-fatalBg/80 px-4 py-3 flex items-start gap-3 text-sm text-sev-fatalText"
        >
          <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-semibold">Lỗi kết nối dịch vụ giám sát</div>
            <div className="text-xs mt-0.5">{errorMsg}</div>
          </div>
        </div>
      )}

      {metrics?.alerts.diskHighWarning && (
        <div
          role="alert"
          className="neu-card border-sev-fatalBorder/60 bg-sev-fatalBg/90 px-4 py-3 flex items-start gap-3 text-sm text-sev-fatalText"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-bold">
              Cảnh báo dung lượng ổ đĩa lưu trữ đạt{' '}
              <span className="font-mono tabular-nums">
                {metrics.elasticsearch.diskUsedPercent.toFixed(2)}%
              </span>{' '}
              (vượt ngưỡng {metrics.thresholds.diskWarnPercent}%)
            </div>
            <div className="text-xs mt-0.5">
              Khuyến nghị nén dữ liệu cũ tại mục Quy tắc &amp; Lưu trữ hoặc mở rộng dung lượng ổ đĩa.
            </div>
          </div>
        </div>
      )}

      {metrics?.alerts.backlogHighWarning && (
        <div
          role="alert"
          className="neu-card border-sev-criticalBorder/60 bg-sev-criticalBg/90 px-4 py-3 flex items-start gap-3 text-sm text-sev-criticalText"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-bold">
              Cảnh báo tồn đọng hàng đợi xử lý:{' '}
              <span className="font-mono tabular-nums">
                {formatNumber(metrics.kafkaLag.totalQueueBacklog)}
              </span>{' '}
              bản ghi (vượt ngưỡng {formatNumber(metrics.thresholds.backlogWarnThreshold)})
            </div>
            <div className="text-xs mt-0.5">
              Lưu lượng log đang tăng đột biến; khuyến nghị tăng thêm tiến trình xử lý để giải phóng
              hàng đợi nhanh hơn.
            </div>
          </div>
        </div>
      )}

      {/* Initial Loading State */}
      {loading && !metrics ? (
        <div className="neu-card p-12 flex flex-col items-center justify-center gap-3 text-ink-secondary">
          <Loader2 className="h-7 w-7 animate-spin text-brand-navy" />
          <p className="text-sm font-medium">Đang tải chỉ số hoạt động hệ thống...</p>
        </div>
      ) : (
        <>
          {/* 4 Thẻ chỉ số tổng quan */}
          <section
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            aria-label="Chỉ số hoạt động hệ thống"
          >
            {/* KPI 1: Tốc độ tiếp nhận */}
            <article className="neu-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Tốc độ tiếp nhận
                  </div>
                  <div
                    className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-brand-navy"
                    data-testid="kpi-ingestion-rate"
                  >
                    {formatNumber(metrics?.ingestionRatePerMin ?? 0)}
                  </div>
                  <div className="text-xs font-medium text-ink-secondary">bản ghi / phút</div>
                </div>
                <div className="h-11 w-11 rounded-xl neu-inset flex items-center justify-center text-brand-navy shrink-0">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="neu-inset px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-ink-muted">Tổng bản ghi đã lưu</span>
                <span className="font-mono font-semibold tabular-nums text-ink-primary">
                  {formatNumber(metrics?.elasticsearch.totalDocs ?? 0)}
                </span>
              </div>
            </article>

            {/* KPI 2: Hàng đợi chờ xử lý */}
            <article className="neu-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Hàng đợi chờ xử lý
                  </div>
                  <div
                    className={`mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                      (metrics?.kafkaLag.totalQueueBacklog ?? 0) > 0
                        ? 'text-sev-criticalText'
                        : 'text-brand-teal'
                    }`}
                    data-testid="kpi-kafka-backlog"
                  >
                    {formatNumber(metrics?.kafkaLag.totalQueueBacklog ?? 0)}
                  </div>
                  <div className="text-xs font-medium text-ink-secondary">
                    bản ghi đang chờ trên Kafka
                  </div>
                </div>
                <div className="h-11 w-11 rounded-xl neu-inset flex items-center justify-center text-sev-criticalText shrink-0">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="neu-inset px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-ink-muted">Tình trạng luồng</span>
                <span
                  className={`font-semibold ${
                    (metrics?.kafkaLag.totalQueueBacklog ?? 0) > 0
                      ? 'text-sev-criticalText'
                      : 'text-brand-teal'
                  }`}
                >
                  {(metrics?.kafkaLag.totalQueueBacklog ?? 0) > 0
                    ? 'Đang giải phóng tồn đọng'
                    : 'Thông suốt'}
                </span>
              </div>
            </article>

            {/* KPI 3: Tỷ lệ log sai định dạng */}
            <article className="neu-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Tỷ lệ log sai định dạng
                  </div>
                  <div
                    className={`mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                      (metrics?.dlq.parseErrorRatePercent ?? 0) >= 5
                        ? 'text-sev-fatalText'
                        : 'text-ink-primary'
                    }`}
                    data-testid="kpi-dlq-rate"
                  >
                    {(metrics?.dlq.parseErrorRatePercent ?? 0).toFixed(2)}%
                  </div>
                  <div className="text-xs font-medium text-ink-secondary">
                    tự động tách riêng để kiểm tra sau
                  </div>
                </div>
                <div className="h-11 w-11 rounded-xl neu-inset flex items-center justify-center text-sev-fatalText shrink-0">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="neu-inset px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-ink-muted">Hàng đợi log lỗi (DLQ)</span>
                <span className="font-mono font-semibold tabular-nums text-sev-fatalText">
                  {formatNumber(metrics?.dlq.dlqCount ?? 0)} bản ghi
                </span>
              </div>
            </article>

            {/* KPI 4: Dung lượng lưu trữ */}
            <article className="neu-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Dung lượng lưu trữ
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span
                      className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                        metrics?.alerts.diskHighWarning ? 'text-sev-fatalText' : 'text-brand-teal'
                      }`}
                      data-testid="kpi-es-disk"
                    >
                      {(metrics?.elasticsearch.diskUsedPercent ?? 0).toFixed(2)}%
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${esStatusMeta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${esStatusMeta.dotClass}`} />
                      {esStatusMeta.label}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-ink-secondary font-mono tabular-nums">
                    {formatBytes(metrics?.elasticsearch.storeSizeBytes ?? 0)} ·{' '}
                    {metrics?.elasticsearch.activeShards ?? 0} phân vùng
                  </div>
                </div>
                <div className="h-11 w-11 rounded-xl neu-inset flex items-center justify-center text-brand-teal shrink-0">
                  <HardDrive className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="space-y-1">
                <div className="neu-inset h-2.5 w-full overflow-hidden p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      metrics?.alerts.diskHighWarning ? 'bg-sev-fatalBorder' : 'bg-brand-teal'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(2, metrics?.elasticsearch.diskUsedPercent ?? 0))}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-ink-muted font-mono tabular-nums">
                  <span>Ngưỡng cảnh báo đầy đĩa</span>
                  <span>{metrics?.thresholds.diskWarnPercent ?? 80}%</span>
                </div>
              </div>
            </article>
          </section>

          {/* 2 Biểu đồ theo dõi thời gian thực */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Biểu đồ 1: Lưu lượng tiếp nhận & Hàng đợi chờ xử lý */}
            <div className="neu-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-ink-primary flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                    <span>Lưu lượng tiếp nhận &amp; Hàng đợi chờ xử lý</span>
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Theo dõi biến động lượng log đổ về và mức tồn đọng trên hàng đợi theo thời gian thực
                  </p>
                </div>
                <span className="neu-inset px-2.5 py-1 text-[11px] font-mono text-ink-secondary tabular-nums">
                  {chartData.length} mốc gần nhất
                </span>
              </div>

              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 14, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="cslaIngestionGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={CSLA_CHART_COLORS.ingestionRate}
                          stopOpacity={0.32}
                        />
                        <stop
                          offset="95%"
                          stopColor={CSLA_CHART_COLORS.ingestionRate}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                      <linearGradient id="cslaBacklogGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={CSLA_CHART_COLORS.queueBacklog}
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor={CSLA_CHART_COLORS.queueBacklog}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={CSLA_CHART_COLORS.gridStroke}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="timeLabel"
                      tick={{ fill: CSLA_CHART_COLORS.axisTick, fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: CSLA_CHART_COLORS.gridStroke }}
                    />
                    <YAxis
                      yAxisId="left"
                      tick={{ fill: CSLA_CHART_COLORS.axisTick, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={52}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fill: CSLA_CHART_COLORS.queueBacklog, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={46}
                    />
                    <Tooltip
                      contentStyle={SOFT_UI_TOOLTIP_STYLE}
                      formatter={(value: number, name: string) => [formatNumber(value), name]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="ingestionRatePerMin"
                      name="Tốc độ tiếp nhận (bản ghi/phút)"
                      stroke={CSLA_CHART_COLORS.ingestionRate}
                      strokeWidth={2.5}
                      fill="url(#cslaIngestionGrad)"
                      dot={{ r: 3, fill: CSLA_CHART_COLORS.ingestionRate }}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                    <Area
                      yAxisId="right"
                      type="monotone"
                      dataKey="totalQueueBacklog"
                      name="Bản ghi chờ xử lý (Kafka)"
                      stroke={CSLA_CHART_COLORS.queueBacklog}
                      strokeWidth={2.2}
                      fill="url(#cslaBacklogGrad)"
                      dot={{ r: 3, fill: CSLA_CHART_COLORS.queueBacklog }}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Biểu đồ 2: Tỷ lệ log sai định dạng & Dung lượng ổ đĩa */}
            <div className="neu-card p-5 space-y-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-ink-primary flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-sev-fatalText" aria-hidden="true" />
                  <span>Tỷ lệ log sai định dạng &amp; Mức sử dụng ổ đĩa (%)</span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Phát hiện sớm khi ứng dụng gửi sai cấu trúc log hoặc dung lượng lưu trữ tăng cao
                </p>
              </div>

              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 10, right: 14, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={CSLA_CHART_COLORS.gridStroke}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="timeLabel"
                      tick={{ fill: CSLA_CHART_COLORS.axisTick, fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: CSLA_CHART_COLORS.gridStroke }}
                    />
                    <YAxis
                      domain={[0, (dataMax: number) => Math.max(15, Math.ceil(dataMax * 1.3))]}
                      tick={{ fill: CSLA_CHART_COLORS.axisTick, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      unit="%"
                      width={48}
                    />
                    <Tooltip
                      contentStyle={SOFT_UI_TOOLTIP_STYLE}
                      formatter={(value: number, name: string) => [`${Number(value).toFixed(2)}%`, name]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Line
                      type="monotone"
                      dataKey="parseErrorRatePercent"
                      name="Tỷ lệ log sai định dạng (%)"
                      stroke={CSLA_CHART_COLORS.dlqErrorRate}
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: CSLA_CHART_COLORS.dlqErrorRate }}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="diskUsedPercent"
                      name="Dung lượng ổ đĩa (%)"
                      stroke={CSLA_CHART_COLORS.healthySla}
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: CSLA_CHART_COLORS.healthySla }}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Hàng dưới: Trạng thái Dịch vụ Hạ tầng + Hai luồng xử lý log độc lập */}
          <section className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 neu-card p-5 space-y-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-ink-primary flex items-center gap-2">
                  <Server className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                  <span>Trạng thái Dịch vụ Hạ tầng</span>
                </h2>
                <p className="text-xs text-ink-muted">
                  Tình trạng kết nối trực tiếp của 4 thành phần nền tảng
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {serviceCards.map((svc) => {
                  const Icon = svc.icon;
                  return (
                    <div
                      key={svc.key}
                      className="neu-inset p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 shadow-neu-sm bg-neu-surface ${
                            svc.healthy ? 'text-brand-teal' : 'text-sev-fatalText'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-ink-primary truncate">
                            {svc.name}
                          </div>
                          <div className="text-[11px] font-medium text-ink-secondary truncate">
                            {svc.role}
                          </div>
                          <div className="mt-1 text-[11px] text-ink-muted leading-snug">
                            {svc.detail}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                          svc.healthy
                            ? 'bg-brand-teal/15 text-brand-teal border-brand-teal/40'
                            : 'bg-sev-fatalBg text-sev-fatalText border-sev-fatalBorder/60'
                        }`}
                      >
                        {svc.healthy ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>Hoạt động</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            <span>Mất kết nối</span>
                          </>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tình trạng hai luồng xử lý log độc lập */}
            <div className="neu-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <h2 className="text-sm sm:text-base font-bold text-ink-primary flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                  <span>Hai luồng xử lý log độc lập</span>
                </h2>
                <p className="text-xs text-ink-muted">
                  Tách biệt hoàn toàn luồng phát cảnh báo khẩn và luồng lưu trữ dữ liệu để không gây trễ cảnh báo.
                </p>

                <div className="space-y-2.5">
                  <div className="neu-inset p-3 space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-brand-navy">
                        Luồng Cảnh báo Nhanh
                      </span>
                      <span className="font-mono font-bold tabular-nums text-brand-teal shrink-0">
                        Chờ: {formatNumber(metrics?.kafkaLag.hotPathGroupLag ?? 0)}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      Phát hiện lỗi tức thì trên RAM · Gom trùng 60 giây · Gửi Telegram &amp; Email
                    </div>
                  </div>

                  <div className="neu-inset p-3 space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-brand-navy">
                        Luồng Chuẩn hóa &amp; Lưu trữ
                      </span>
                      <span className="font-mono font-bold tabular-nums text-ink-primary shrink-0">
                        Chờ: {formatNumber(metrics?.kafkaLag.coldPathGroupLag ?? 0)}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      Phân tích đa định dạng · Che thông tin nhạy cảm · Tách log lỗi · Ghi Elasticsearch
                    </div>
                  </div>
                </div>
              </div>

              <div className="neu-inset px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-ink-secondary font-medium">Tổng cảnh báo đã phát đi</span>
                <span className="font-mono text-sm font-bold tabular-nums text-brand-navy">
                  {formatNumber(metrics?.alertSentCount ?? 0)} thông báo
                </span>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
