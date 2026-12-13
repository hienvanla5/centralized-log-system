import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SeverityBadge } from '../components/SeverityBadge';
import { extractApiErrorMessage } from '../lib/api-client';
import {
  downloadDailyReportApi,
  fetchDailyReportsApi,
  generateDailyReportApi,
  type DailyReportItem,
} from '../lib/reports-api';
import { CSLA_CHART_COLORS, SOFT_UI_TOOLTIP_STYLE } from '../theme/charts';

function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())} UTC`;
}

function truncateLabel(text: string, maxLen = 28): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export const DailyReportsPage: React.FC = () => {
  const [reports, setReports] = useState<DailyReportItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const loadReports = useCallback(async (preferredId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetchDailyReportsApi(30);
      setReports(resp.items);
      if (preferredId && resp.items.some((r) => r.id === preferredId)) {
        setSelectedId(preferredId);
      } else if (resp.items.length > 0) {
        setSelectedId((prev) =>
          prev && resp.items.some((r) => r.id === prev) ? prev : resp.items[0].id,
        );
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể tải danh sách báo cáo vận hành ngày.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const activeReport = useMemo(
    () => reports.find((r) => r.id === selectedId) ?? reports[0] ?? null,
    [reports, selectedId],
  );

  const handleGenerateNow = async () => {
    setGenerating(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const created = await generateDailyReportApi(targetDate || undefined);
      await loadReports(created.id);
      setFeedbackMsg(
        `Đã tổng hợp báo cáo ngày ${created.reportDate} từ Elasticsearch (${formatNumber(
          created.totalLogs,
        )} bản ghi · SLA ${created.slaPercentage.toFixed(2)}% · 0 truy vấn CSDL nghiệp vụ).`,
      );
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể kích hoạt tổng hợp báo cáo ngày.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (report: DailyReportItem, format: 'pdf' | 'xlsx') => {
    const key = `${report.id}:${format}`;
    setDownloadingKey(key);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const result = await downloadDailyReportApi(report.id, format, report.reportDate);
      setFeedbackMsg(
        `Đã tải thành công tệp ${result.filename} (${formatNumber(result.sizeBytes)} bytes).`,
      );
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(
          err,
          `Không thể xuất tệp báo cáo định dạng ${format.toUpperCase()}.`,
        ),
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const topErrorsChartData = useMemo(() => {
    return (activeReport?.summary?.topErrorCodes ?? []).slice(0, 10).map((item, idx) => ({
      ...item,
      rank: `#${idx + 1}`,
      shortCode: truncateLabel(item.errorCode, 26),
    }));
  }, [activeReport]);

  const severityBreakdown = activeReport?.summary?.severityBreakdown;

  return (
    <div className="space-y-5">
      {/* Header Controls & On-Demand Batch Trigger */}
      <section className="neu-card p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-bold text-ink-primary flex items-center gap-2">
              <FileBarChart2 className="h-5 w-5 text-brand-navy" aria-hidden="true" />
              <span>Báo cáo Vận hành Ngày (SLA & Top 10 Mã lỗi)</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-teal/40 bg-brand-teal/15 px-3 py-0.5 text-xs font-semibold text-brand-teal">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Batch Cron 01:00 AM · Sẵn sàng &lt; 07:00 AM
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Tổng hợp độc lập 100% từ kho Elasticsearch (BR-01 / BR-09 — 0 truy vấn CSDL nghiệp vụ),
            hỗ trợ tải tệp chuẩn họp giao ban định dạng PDF và Excel (.xlsx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 neu-inset px-3 py-1.5">
            <Calendar className="h-4 w-4 text-ink-muted shrink-0" aria-hidden="true" />
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              aria-label="Chọn ngày tổng hợp báo cáo (để trống mặc định ngày hiện tại)"
              className="bg-transparent text-xs font-mono text-ink-primary focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateNow()}
            disabled={generating}
            className="neu-btn-primary text-xs sm:text-sm"
            data-testid="generate-report-btn"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{generating ? 'Đang tổng hợp...' : 'Tổng hợp báo cáo ngay'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadReports()}
            disabled={loading}
            className="neu-btn text-xs sm:text-sm"
            aria-label="Tải lại danh sách báo cáo"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Feedback / Error Banners */}
      {feedbackMsg && (
        <div
          role="status"
          className="neu-card border-brand-teal/50 bg-brand-teal/10 px-4 py-3 flex items-center justify-between gap-3 text-sm text-brand-teal"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="neu-card border-sev-fatalBorder/60 bg-sev-fatalBg/80 px-4 py-3 flex items-start gap-2.5 text-sm text-sev-fatalText"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && reports.length === 0 ? (
        <div className="neu-card p-12 flex flex-col items-center justify-center gap-3 text-ink-secondary">
          <Loader2 className="h-7 w-7 animate-spin text-brand-navy" />
          <p className="text-sm font-medium">Đang tải dữ liệu báo cáo vận hành...</p>
        </div>
      ) : !activeReport ? (
        <div className="neu-card p-10 text-center space-y-3">
          <FileBarChart2 className="h-10 w-10 text-ink-muted mx-auto" />
          <div className="text-base font-bold text-ink-primary">Chưa có báo cáo ngày nào</div>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            Bấm nút &ldquo;Tổng hợp báo cáo ngay&rdquo; để kích hoạt BatchReportCronService thống kê
            trực tiếp từ Elasticsearch.
          </p>
          <button
            type="button"
            onClick={() => void handleGenerateNow()}
            disabled={generating}
            className="neu-btn-primary text-sm"
          >
            <Play className="h-4 w-4" />
            <span>Tổng hợp báo cáo ngay</span>
          </button>
        </div>
      ) : (
        <>
          {/* Active Report Summary Header + Quick Export PDF/Excel */}
          <section className="neu-card p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3.5 border-b border-neu-border/80">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Báo cáo đang xem:
                  </span>
                  <span className="font-mono text-base font-bold text-brand-navy">
                    {activeReport.reportDate}
                  </span>
                  <span className="neu-inset px-2.5 py-0.5 text-[11px] font-mono text-ink-secondary tabular-nums">
                    Thời gian tổng hợp ES: {activeReport.summary?.durationMs ?? 0}ms
                  </span>
                </div>
                <div className="text-xs text-ink-muted mt-0.5">
                  Nguồn dữ liệu: <code>{activeReport.summary?.targetIndexPattern ?? 'logs-*'}</code>{' '}
                  · Tạo lúc {formatDateTime(activeReport.createdAt)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownload(activeReport, 'pdf')}
                  disabled={downloadingKey === `${activeReport.id}:pdf`}
                  className="neu-btn text-xs sm:text-sm text-sev-fatalText border-sev-fatalBorder/40 hover:text-sev-fatalText"
                  data-testid="active-export-pdf-btn"
                >
                  {downloadingKey === `${activeReport.id}:pdf` ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Tải PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload(activeReport, 'xlsx')}
                  disabled={downloadingKey === `${activeReport.id}:xlsx`}
                  className="neu-btn text-xs sm:text-sm text-brand-teal border-brand-teal/40 hover:text-brand-teal"
                  data-testid="active-export-xlsx-btn"
                >
                  {downloadingKey === `${activeReport.id}:xlsx` ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Tải Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="neu-inset p-4 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>CHỈ SỐ SLA ĐẠT CHUẨN</span>
                  <ShieldCheck className="h-4 w-4 text-brand-teal" aria-hidden="true" />
                </div>
                <div
                  className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                    activeReport.slaPercentage >= 95
                      ? 'text-brand-teal'
                      : activeReport.slaPercentage >= 80
                        ? 'text-brand-navy'
                        : 'text-sev-fatalText'
                  }`}
                  data-testid="report-kpi-sla"
                >
                  {activeReport.slaPercentage.toFixed(2)}%
                </div>
                <div className="text-[11px] text-ink-muted">Tỷ lệ log không phát sinh lỗi nặng</div>
              </div>

              <div className="neu-inset p-4 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>TỔNG LƯỢNG LOG</span>
                  <BarChart3 className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                </div>
                <div
                  className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-brand-navy"
                  data-testid="report-kpi-total-logs"
                >
                  {formatNumber(activeReport.totalLogs)}
                </div>
                <div className="text-[11px] text-ink-muted">
                  Trên {activeReport.summary?.serviceBreakdown?.length ?? 0} dịch vụ nguồn
                </div>
              </div>

              <div className="neu-inset p-4 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>TỶ LỆ LỖI (ERR/CRIT/FATAL)</span>
                  <AlertTriangle className="h-4 w-4 text-sev-fatalText" aria-hidden="true" />
                </div>
                <div
                  className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-sev-fatalText"
                  data-testid="report-kpi-error-rate"
                >
                  {activeReport.errorRate.toFixed(2)}%
                </div>
                <div className="text-[11px] font-mono tabular-nums text-ink-muted">
                  {formatNumber(activeReport.summary?.errorCount ?? 0)} sự kiện lỗi nghiêm trọng
                </div>
              </div>

              <div className="neu-inset p-4 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>CÔ LẬP CSDL NGHIỆP VỤ</span>
                  <Database className="h-4 w-4 text-brand-teal" aria-hidden="true" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-brand-teal">
                  {activeReport.summary?.operationalDbQueries ?? 0}%
                </div>
                <div className="text-[11px] text-ink-muted">
                  Tuân thủ BR-01 (Elasticsearch-only)
                </div>
              </div>
            </div>

            {/* Severity Distribution Strip */}
            {severityBreakdown && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <span className="text-xs font-semibold text-ink-muted">Phân bổ mức độ:</span>
                {(['FATAL', 'CRITICAL', 'ERROR', 'WARN', 'INFO'] as const).map((sev) => (
                  <div
                    key={sev}
                    className="neu-inset px-2.5 py-1 inline-flex items-center gap-2 text-xs"
                  >
                    <SeverityBadge severity={sev} compact />
                    <span className="font-mono font-bold tabular-nums text-ink-primary">
                      {formatNumber(severityBreakdown[sev] ?? 0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Charts & Per-Service SLA Breakdown Row */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Horizontal Bar Chart: Top 10 Error Codes */}
            <div className="neu-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-ink-primary flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-sev-fatalText" aria-hidden="true" />
                    <span>Top 10 Mã lỗi & Thông điệp Lỗi phổ biến</span>
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Thống kê các lỗi xuất hiện nhiều nhất trong ngày {activeReport.reportDate}
                  </p>
                </div>
                <span className="neu-inset px-2.5 py-1 text-[11px] font-mono text-ink-secondary tabular-nums">
                  {topErrorsChartData.length} nhóm lỗi
                </span>
              </div>

              {topErrorsChartData.length === 0 ? (
                <div className="neu-inset p-10 text-center text-sm text-ink-muted">
                  Không phát sinh lỗi nào trong ngày báo cáo này (SLA 100%).
                </div>
              ) : (
                <div className="h-80 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topErrorsChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={CSLA_CHART_COLORS.gridStroke}
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fill: CSLA_CHART_COLORS.axisTick, fontSize: 11 }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortCode"
                        width={160}
                        tick={{ fill: '#0F172A', fontSize: 11 }}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={SOFT_UI_TOOLTIP_STYLE}
                        formatter={(value: number, _name, item) => {
                          const payload = item?.payload as {
                            percentage?: number;
                            primaryService?: string;
                          };
                          return [
                            `${formatNumber(value)} lỗi (${payload?.percentage ?? 0}%) · ${
                              payload?.primaryService ?? ''
                            }`,
                            'Số lần xuất hiện',
                          ];
                        }}
                      />
                      <Bar
                        dataKey="count"
                        name="Số lượng lỗi"
                        radius={[0, 8, 8, 0]}
                        barSize={18}
                        isAnimationActive={false}
                      >
                        {topErrorsChartData.map((entry, idx) => (
                          <Cell
                            key={entry.errorCode}
                            fill={
                              idx < 3
                                ? CSLA_CHART_COLORS.dlqErrorRate
                                : idx < 6
                                  ? CSLA_CHART_COLORS.queueBacklog
                                  : CSLA_CHART_COLORS.ingestionRate
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Per-Service SLA Breakdown Table */}
            <div className="neu-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-ink-primary flex items-center gap-2">
                    <Server className="h-4 w-4 text-brand-navy" aria-hidden="true" />
                    <span>Chất lượng Vận hành (SLA %) theo Dịch vụ</span>
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Phân tích khối lượng log và tỷ lệ lỗi riêng từng vi dịch vụ
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[460px]">
                  <thead>
                    <tr className="border-b border-neu-border/80 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      <th className="py-2.5 px-2.5">Dịch vụ</th>
                      <th className="py-2.5 px-2.5 text-right">Tổng Log</th>
                      <th className="py-2.5 px-2.5 text-right">Lỗi</th>
                      <th className="py-2.5 px-2.5 text-right">SLA (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neu-border/60 text-xs font-mono">
                    {(activeReport.summary?.serviceBreakdown ?? []).map((svc) => (
                      <tr key={svc.serviceName} className="hover:bg-neu-bg/50">
                        <td className="py-2.5 px-2.5 font-semibold text-ink-primary">
                          {svc.serviceName}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-ink-secondary">
                          {formatNumber(svc.totalLogs)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-sev-fatalText font-semibold">
                          {formatNumber(svc.errorCount)} ({svc.errorRate.toFixed(1)}%)
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <div className="hidden sm:block w-16 h-2 neu-inset overflow-hidden p-[1px]">
                              <div
                                className={`h-full rounded-full ${
                                  svc.slaPercentage >= 95
                                    ? 'bg-brand-teal'
                                    : svc.slaPercentage >= 80
                                      ? 'bg-brand-navy'
                                      : 'bg-sev-fatalBorder'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, svc.slaPercentage))}%` }}
                              />
                            </div>
                            <span
                              className={`font-bold tabular-nums ${
                                svc.slaPercentage >= 95
                                  ? 'text-brand-teal'
                                  : svc.slaPercentage >= 80
                                    ? 'text-brand-navy'
                                    : 'text-sev-fatalText'
                              }`}
                            >
                              {svc.slaPercentage.toFixed(2)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Daily Report History Table with 1-Click PDF & Excel Downloads */}
          <section className="neu-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-ink-primary">
                  Lịch sử Báo cáo Vận hành Ngày ({reports.length} kỳ báo cáo)
                </h3>
                <p className="text-xs text-ink-muted">
                  Nhấp vào một dòng để xem biểu đồ chi tiết phía trên hoặc tải nhanh tệp PDF / Excel.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-neu-border/80 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 px-3">Ngày báo cáo</th>
                    <th className="py-3 px-3 text-right">Tổng Log</th>
                    <th className="py-3 px-3 text-right">Tỷ lệ Lỗi</th>
                    <th className="py-3 px-3 text-right">Chỉ số SLA</th>
                    <th className="py-3 px-3">Thời điểm tạo</th>
                    <th className="py-3 px-3 text-right">Xuất tệp báo cáo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neu-border/60 text-sm">
                  {reports.map((report) => {
                    const isSelected = report.id === activeReport.id;
                    return (
                      <tr
                        key={report.id}
                        onClick={() => setSelectedId(report.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-neu-inset/70' : 'hover:bg-neu-bg/60'
                        }`}
                      >
                        <td className="py-3 px-3 font-mono font-bold text-brand-navy">
                          <div className="flex items-center gap-2">
                            {isSelected && (
                              <span
                                className="h-2 w-2 rounded-full bg-brand-navy"
                                aria-hidden="true"
                              />
                            )}
                            <span>{report.reportDate}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-ink-primary">
                          {formatNumber(report.totalLogs)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-sev-fatalText font-semibold">
                          {report.errorRate.toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-brand-teal">
                          {report.slaPercentage.toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-ink-muted">
                          {formatDateTime(report.createdAt)}
                        </td>
                        <td
                          className="py-3 px-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleDownload(report, 'pdf')}
                              disabled={downloadingKey === `${report.id}:pdf`}
                              className="neu-btn px-3 py-1.5 text-xs text-sev-fatalText border-sev-fatalBorder/40 hover:text-sev-fatalText"
                            >
                              {downloadingKey === `${report.id}:pdf` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>Tải PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDownload(report, 'xlsx')}
                              disabled={downloadingKey === `${report.id}:xlsx`}
                              className="neu-btn px-3 py-1.5 text-xs text-brand-teal border-brand-teal/40 hover:text-brand-teal"
                            >
                              {downloadingKey === `${report.id}:xlsx` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>Tải Excel</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
