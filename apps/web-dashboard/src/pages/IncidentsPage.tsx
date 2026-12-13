import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Wrench,
} from 'lucide-react';
import { RBAC_ROLES, type IncidentStatus } from '@csla/shared';
import { SeverityBadge } from '../components/SeverityBadge';
import { useAuth } from '../context/AuthContext';
import { extractApiErrorMessage } from '../lib/api-client';
import {
  fetchIncidentsApi,
  updateIncidentStatusApi,
  type IncidentItem,
  type PaginatedIncidentsResponse,
} from '../lib/incidents-api';

const STATUS_TABS: readonly { value: '' | IncidentStatus; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'OPEN', label: 'Mới mở' },
  { value: 'INVESTIGATING', label: 'Đang xử lý' },
  { value: 'RESOLVED', label: 'Đã khắc phục' },
] as const;

const STATUS_META: Record<
  IncidentStatus,
  { label: string; badgeClass: string }
> = {
  OPEN: {
    label: 'Mới mở',
    badgeClass: 'bg-sev-fatalBg text-sev-fatalText border-sev-fatalBorder/60',
  },
  INVESTIGATING: {
    label: 'Đang xử lý',
    badgeClass: 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50',
  },
  RESOLVED: {
    label: 'Đã khắc phục',
    badgeClass: 'bg-brand-teal/15 text-brand-teal border-brand-teal/40',
  },
};

const CHANNEL_LABEL: Record<string, string> = {
  TELEGRAM: 'Telegram',
  EMAIL: 'Email',
  BOTH: 'Telegram & Email',
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`;
}

export const IncidentsPage: React.FC = () => {
  const { hasRole } = useAuth();
  const navigate = useNavigate();

  const canModifyStatus = hasRole([RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV]);
  const canInspectLogs = hasRole([RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV]);

  const [statusFilter, setStatusFilter] = useState<'' | IncidentStatus>('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [data, setData] = useState<PaginatedIncidentsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetchIncidentsApi({
        status: statusFilter || undefined,
        search: appliedSearch || undefined,
        page,
        pageSize,
      });
      setData(resp);
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể tải danh sách sự cố từ máy chủ.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, appliedSearch, page]);

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleStatusChange = async (incident: IncidentItem, nextStatus: IncidentStatus) => {
    if (!canModifyStatus || incident.status === nextStatus) return;
    setUpdatingId(incident.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await updateIncidentStatusApi(incident.id, nextStatus);
      const nextLabel = STATUS_META[nextStatus]?.label ?? nextStatus;
      setFeedbackMsg(
        `Đã chuyển trạng thái sự cố "${incident.ruleName}" (${incident.serviceName}) sang "${nextLabel}".`,
      );
      await loadIncidents();
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể cập nhật trạng thái sự cố.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleJumpToLogs = (incident: IncidentItem) => {
    const params = new URLSearchParams({
      host: incident.host,
      service: incident.serviceName,
      severity: incident.severity,
    });
    if (incident.traceId) {
      params.set('trace_id', incident.traceId);
    }
    navigate(`/logs?${params.toString()}`);
  };

  const summary = data?.summary ?? {
    open: 0,
    investigating: 0,
    resolved: 0,
    totalGroupedEvents: 0,
  };
  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));

  return (
    <div className="space-y-4">
      {/* 1. 4 Thẻ chỉ số tổng hợp sự cố */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Tổng hợp trạng thái sự cố">
        <div className="neu-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Sự cố mới mở</span>
            <Flame className="h-4 w-4 text-sev-fatalBorder" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-sev-fatalText tabular-nums">
            {summary.open}
          </div>
          <div className="text-[11px] text-ink-muted">Cần đội trực ca phản ứng ngay</div>
        </div>

        <div className="neu-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Đang xử lý</span>
            <Wrench className="h-4 w-4 text-sev-warnBorder" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-sev-warnText tabular-nums">
            {summary.investigating}
          </div>
          <div className="text-[11px] text-ink-muted">Kỹ sư đang kiểm tra nguyên nhân</div>
        </div>

        <div className="neu-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Đã khắc phục</span>
            <CheckCircle2 className="h-4 w-4 text-brand-teal" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-brand-teal tabular-nums">
            {summary.resolved}
          </div>
          <div className="text-[11px] text-ink-muted">Sự cố đã xử lý hoàn tất</div>
        </div>

        <div className="neu-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Tổng log đã gom nhóm</span>
            <Layers className="h-4 w-4 text-brand-navy" aria-hidden="true" />
          </div>
          <div className="font-mono text-2xl font-bold text-brand-navy tabular-nums">
            {summary.totalGroupedEvents.toLocaleString('vi-VN')}
          </div>
          <div className="text-[11px] text-ink-muted">Tự động gom lỗi trùng trong 60 giây</div>
        </div>
      </section>

      {/* 2. Status Filter Pills & Search Toolbar */}
      <section className="neu-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc theo trạng thái sự cố">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value || 'ALL'}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
                  active
                    ? 'neu-inset text-brand-navy'
                    : 'neu-btn text-ink-secondary'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm dịch vụ, máy chủ, mã lỗi..."
              className="neu-input pl-8 py-2 text-xs"
              aria-label="Tìm kiếm sự cố"
            />
          </div>
          <button type="submit" disabled={loading} className="neu-btn-primary py-2 px-3.5 text-xs">
            Lọc
          </button>
          <button
            type="button"
            onClick={() => void loadIncidents()}
            disabled={loading}
            className="neu-btn py-2 px-3 text-xs"
            title="Làm mới danh sách sự cố"
            aria-label="Làm mới danh sách sự cố"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </section>

      {feedbackMsg && (
        <div className="neu-card border-brand-teal/40 bg-brand-teal/10 px-4 py-3 text-xs sm:text-sm text-brand-teal flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="neu-card border-sev-fatalBorder/50 bg-sev-fatalBg/80 px-4 py-3 text-xs sm:text-sm text-sev-fatalText flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3. Deduplicated Incidents Table */}
      <section className="neu-card overflow-hidden" aria-label="Bảng hồ sơ sự cố đã khử trùng lặp">
        {!canModifyStatus && (
          <div className="px-4 py-2.5 border-b border-neu-border/80 bg-sev-warnBg/40 text-xs text-sev-warnText flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Chế độ chỉ xem (<strong>Quản lý</strong>): Bạn có thể theo dõi toàn bộ sự cố và số
              liệu gom nhóm; quyền cập nhật trạng thái xử lý chỉ dành cho{' '}
              <strong>Quản trị viên</strong> và <strong>Kỹ sư vận hành</strong>.
            </span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neu-border bg-neu-inset/60 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <th className="py-2.5 px-2.5 whitespace-nowrap">Mức độ &amp; Quy tắc</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Dịch vụ / Máy chủ</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Mã lỗi &amp; Mô tả</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Gom nhóm (60s)</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Phát sinh (UTC)</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Trạng thái &amp; Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neu-border/70 text-xs">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-ink-muted">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Đang tải danh sách sự cố...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-ink-muted">
                    Chưa có sự cố nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                items.map((inc) => {
                  const statusMeta = STATUS_META[inc.status] ?? STATUS_META.OPEN;
                  const suppressed = Math.max(0, inc.incidentCount - 1);
                  const isSaving = updatingId === inc.id;
                  return (
                    <tr key={inc.id} className="hover:bg-neu-inset/50 transition-colors">
                      <td className="py-3 px-2.5 whitespace-nowrap space-y-1">
                        <SeverityBadge severity={inc.severity} compact />
                        <div className="font-semibold text-ink-primary">{inc.ruleName}</div>
                        <div className="text-[11px] text-ink-muted">
                          Kênh: {CHANNEL_LABEL[inc.notifyChannel] ?? inc.notifyChannel}
                        </div>
                      </td>

                      <td className="py-3 px-2.5 font-mono whitespace-nowrap">
                        <div className="font-semibold text-ink-primary">{inc.serviceName}</div>
                        <div className="text-[11px] text-ink-muted">{inc.host}</div>
                      </td>

                      <td className="py-3 px-2.5 max-w-[220px]">
                        <div className="font-mono text-[11px] font-semibold text-sev-fatalText truncate">
                          {inc.errorCode || 'Không có mã lỗi'}
                        </div>
                        <div className="font-mono text-[11px] text-ink-secondary truncate mt-0.5">
                          {inc.message || '—'}
                        </div>
                        {inc.traceId && (
                          <div className="font-mono text-[10px] text-brand-navy truncate mt-0.5">
                            trace_id: {inc.traceId}
                          </div>
                        )}
                      </td>

                      {/* Deduplicated Incident Count Badge (TC-F04 highlight) */}
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div className="inline-flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy/10 border border-brand-navy/30 px-2.5 py-1 font-mono text-xs font-bold text-brand-navy tabular-nums">
                            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {inc.incidentCount.toLocaleString('vi-VN')} log → 1 cảnh báo
                          </span>
                          {suppressed > 0 && (
                            <span className="text-[10px] font-semibold text-brand-teal font-mono">
                              Đã chặn {suppressed.toLocaleString('vi-VN')} trùng lặp
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-2.5 font-mono text-[11px] text-ink-secondary whitespace-nowrap tabular-nums space-y-0.5">
                        <div className="inline-flex items-center gap-1 text-ink-primary font-medium">
                          <Clock className="h-3 w-3 text-ink-muted shrink-0" aria-hidden="true" />
                          <span>{formatDateTime(inc.triggeredAt).split(' ')[0]}</span>
                        </div>
                        <div className="text-[10px] text-ink-muted pl-4">
                          {formatDateTime(inc.triggeredAt).split(' ').slice(1).join(' ')}
                        </div>
                        {inc.resolvedAt && (
                          <div className="text-[10px] text-brand-teal">
                            Xong: {formatDateTime(inc.resolvedAt)}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {canModifyStatus ? (
                            <select
                              value={inc.status}
                              disabled={isSaving}
                              onChange={(e) =>
                                void handleStatusChange(inc, e.target.value as IncidentStatus)
                              }
                              className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-navy ${statusMeta.badgeClass}`}
                              aria-label={`Đổi trạng thái sự cố ${inc.ruleName}`}
                            >
                              <option value="OPEN">Mới mở</option>
                              <option value="INVESTIGATING">Đang xử lý</option>
                              <option value="RESOLVED">Đã khắc phục</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center rounded-xl border px-2.5 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          )}

                          {canInspectLogs && (
                            <button
                              type="button"
                              onClick={() => handleJumpToLogs(inc)}
                              className="neu-btn px-2.5 py-1.5 text-xs"
                              title="Mở ngay trang Tra cứu Log với bộ lọc sẵn theo sự cố này"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Xem log</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-neu-border/80 bg-neu-surface text-xs text-ink-secondary">
          <span className="font-mono tabular-nums">
            Tổng <strong>{(data?.total ?? 0).toLocaleString('vi-VN')}</strong> hồ sơ sự cố
          </span>
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>
              Trang <strong>{page}</strong> / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="neu-btn px-2.5 py-1.5 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
              className="neu-btn px-2.5 py-1.5 text-xs"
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
