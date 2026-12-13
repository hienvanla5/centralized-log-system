import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Database,
  Edit3,
  Flame,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  Snowflake,
  Thermometer,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  LOG_SEVERITIES,
  RBAC_ROLES,
  type AlertChannelType,
  type LogSeverity,
} from '@csla/shared';
import { SeverityBadge } from '../components/SeverityBadge';
import { useAuth } from '../context/AuthContext';
import { extractApiErrorMessage } from '../lib/api-client';
import {
  createAlertRuleApi,
  deleteAlertRuleApi,
  fetchAlertRulesApi,
  fetchIlmStatusApi,
  simulateIlmColdApi,
  updateAlertRuleApi,
  type AlertRuleItem,
  type ColdCompressionResult,
  type IlmPhaseSummary,
  type IlmStatusResponse,
  type SaveAlertRulePayload,
} from '../lib/rules-ilm-api';

const CHANNEL_OPTIONS: readonly { value: AlertChannelType; label: string }[] = [
  { value: 'TELEGRAM', label: 'Telegram Bot' },
  { value: 'EMAIL', label: 'Email (SMTP)' },
  { value: 'BOTH', label: 'Telegram + Email' },
];

const INITIAL_FORM: SaveAlertRulePayload = {
  ruleName: '',
  conditionExpr: 'severity == FATAL',
  severity: 'FATAL',
  threshold: 1,
  windowSeconds: 60,
  notifyChannel: 'TELEGRAM',
  isEnabled: true,
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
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

const PHASE_META: Record<
  IlmPhaseSummary['phase'],
  {
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    accentBar: string;
  }
> = {
  hot: {
    icon: Flame,
    badgeClass: 'bg-sev-criticalBg text-sev-criticalText border-sev-criticalBorder/50',
    accentBar: 'bg-sev-criticalBorder',
  },
  warm: {
    icon: Thermometer,
    badgeClass: 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50',
    accentBar: 'bg-sev-warnBorder',
  },
  cold: {
    icon: Snowflake,
    badgeClass: 'bg-sev-infoBg text-sev-infoText border-sev-infoBorder/50',
    accentBar: 'bg-brand-navy',
  },
  delete: {
    icon: Trash2,
    badgeClass: 'bg-sev-fatalBg text-sev-fatalText border-sev-fatalBorder/50',
    accentBar: 'bg-sev-fatalBorder',
  },
};

export const RulesIlmPage: React.FC = () => {
  const { hasRole } = useAuth();
  const isAdmin = hasRole([RBAC_ROLES.ADMIN]);

  const [rules, setRules] = useState<AlertRuleItem[]>([]);
  const [ilmStatus, setIlmStatus] = useState<IlmStatusResponse | null>(null);
  const [simResult, setSimResult] = useState<ColdCompressionResult | null>(null);

  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [simulatingCold, setSimulatingCold] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRuleItem | null>(null);
  const [formState, setFormState] = useState<SaveAlertRulePayload>(INITIAL_FORM);
  const [savingRule, setSavingRule] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rulesRes, ilmRes] = await Promise.all([
        fetchAlertRulesApi(),
        fetchIlmStatusApi(),
      ]);
      setRules(rulesRes.items);
      setIlmStatus(ilmRes);
      if (ilmRes.lastColdSimulation) {
        setSimResult(ilmRes.lastColdSimulation);
      }
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(err, 'Không thể tải danh sách quy tắc cảnh báo hoặc cấu hình ILM.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreateModal = () => {
    setEditingRule(null);
    setFormState(INITIAL_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (rule: AlertRuleItem) => {
    setEditingRule(rule);
    setFormState({
      ruleName: rule.ruleName,
      conditionExpr: rule.conditionExpr,
      severity: rule.severity,
      threshold: rule.threshold,
      windowSeconds: rule.windowSeconds,
      notifyChannel: rule.notifyChannel,
      isEnabled: rule.isEnabled,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!formState.ruleName.trim() || !formState.conditionExpr.trim()) {
      setFormError('Vui lòng nhập đầy đủ tên quy tắc và biểu thức điều kiện.');
      return;
    }

    setSavingRule(true);
    try {
      if (editingRule) {
        const updated = await updateAlertRuleApi(editingRule.id, {
          ...formState,
          ruleName: formState.ruleName.trim(),
          conditionExpr: formState.conditionExpr.trim(),
          threshold: Number(formState.threshold),
          windowSeconds: Number(formState.windowSeconds),
        });
        setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        setFeedbackMsg(
          `Đã cập nhật nóng quy tắc "${updated.ruleName}" (0s downtime · Redis Pub/Sub gửi tới ${
            updated.hotReloadSubscribers ?? 0
          } alert-service subscriber).`,
        );
      } else {
        const created = await createAlertRuleApi({
          ...formState,
          ruleName: formState.ruleName.trim(),
          conditionExpr: formState.conditionExpr.trim(),
          threshold: Number(formState.threshold),
          windowSeconds: Number(formState.windowSeconds),
        });
        setRules((prev) => [...prev, created]);
        setFeedbackMsg(
          `Đã tạo quy tắc "${created.ruleName}" và nạp nóng lên RAM alert-service (0s downtime · ${
            created.hotReloadSubscribers ?? 0
          } subscriber).`,
        );
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(extractApiErrorMessage(err, 'Không thể lưu quy tắc cảnh báo.'));
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule: AlertRuleItem) => {
    setTogglingId(rule.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const updated = await updateAlertRuleApi(rule.id, {
        isEnabled: !rule.isEnabled,
      });
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setFeedbackMsg(
        `Đã ${updated.isEnabled ? 'BẬT' : 'TẮT'} quy tắc "${updated.ruleName}" áp dụng tức thì 0s downtime (Pub/Sub: ${
          updated.hotReloadSubscribers ?? 0
        } subscriber).`,
      );
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể thay đổi trạng thái quy tắc.'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteRule = async (rule: AlertRuleItem) => {
    if (!isAdmin) return;
    setDeletingId(rule.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await deleteAlertRuleApi(rule.id);
      setRules((prev) => prev.filter((r) => r.id !== rule.id));
      setFeedbackMsg(
        `Đã xóa quy tắc "${rule.ruleName}" và đồng bộ RAM alert-service (${res.hotReloadSubscribers} subscriber).`,
      );
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Không thể xóa quy tắc cảnh báo.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSimulateCold = async () => {
    setSimulatingCold(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const result = await simulateIlmColdApi();
      setSimResult(result);
      const refreshedIlm = await fetchIlmStatusApi();
      setIlmStatus(refreshedIlm);
      setFeedbackMsg(
        `Mô phỏng nén tầng Cold ILM thành công trên ${formatNumber(
          result.docsCompressed,
        )} bản ghi: giảm ${result.compressionRatioVsRawPercent}% dung lượng so với log thô (${
          result.meetsTarget60Percent ? 'ĐẠT >= 60%' : 'Cần thêm dữ liệu'
        }).`,
      );
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(err, 'Không thể chạy mô phỏng nén Cold ILM trên Elasticsearch.'),
      );
    } finally {
      setSimulatingCold(false);
    }
  };

  const enabledCount = rules.filter((r) => r.isEnabled).length;

  return (
    <div className="space-y-6">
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

      {/* =====================================================================
          TOP HALF: Dynamic Alert Rules (Hot-Reload 0s Downtime via Redis Pub/Sub)
          ===================================================================== */}
      <section className="neu-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-ink-primary flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-brand-navy" aria-hidden="true" />
                <span>Quy tắc Cảnh báo Động (Alert Rules)</span>
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-teal/40 bg-brand-teal/15 px-3 py-0.5 text-xs font-semibold text-brand-teal">
                <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                Áp dụng nóng 0s downtime
              </span>
              <span className="neu-inset px-2.5 py-0.5 text-xs font-mono text-ink-secondary tabular-nums">
                {enabledCount}/{rules.length} quy tắc đang bật
              </span>
            </div>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Mọi thay đổi được lưu PostgreSQL, ghi <code>audit_logs</code> và phát kênh Redis
              Pub/Sub <code>rules:updated</code> để <code>alert-service</code> nạp lại ngay trên RAM
              (BR-11 / TC-F09).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="neu-btn text-xs sm:text-sm"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Tải lại</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="neu-btn-primary text-xs sm:text-sm"
              data-testid="create-rule-btn"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm quy tắc mới</span>
            </button>
          </div>
        </div>

        {loading && rules.length === 0 ? (
          <div className="neu-inset p-10 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
            <Loader2 className="h-5 w-5 animate-spin text-brand-navy" />
            <span>Đang tải danh sách quy tắc cảnh báo...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-neu-border/90 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="py-3 px-3">Tên quy tắc & Điều kiện</th>
                  <th className="py-3 px-3">Mức độ</th>
                  <th className="py-3 px-3">Ngưỡng / Cửa sổ</th>
                  <th className="py-3 px-3">Kênh thông báo</th>
                  <th className="py-3 px-3 text-center">Trạng thái</th>
                  <th className="py-3 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neu-border/60 text-sm">
                {rules.map((rule) => (
                  <tr
                    key={rule.id}
                    className={`transition-colors hover:bg-neu-bg/50 ${
                      !rule.isEnabled ? 'opacity-70' : ''
                    }`}
                  >
                    <td className="py-3.5 px-3 align-top">
                      <div className="font-semibold text-ink-primary">{rule.ruleName}</div>
                      <div className="mt-1 inline-block neu-inset px-2.5 py-1 font-mono text-xs text-brand-navy">
                        {rule.conditionExpr}
                      </div>
                      {rule.incidentCount !== undefined && (
                        <div className="mt-1 text-[11px] text-ink-muted font-mono tabular-nums">
                          Sự cố đã ghi nhận: <strong>{rule.incidentCount}</strong>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <SeverityBadge severity={rule.severity} compact />
                    </td>
                    <td className="py-3.5 px-3 align-top font-mono text-xs tabular-nums text-ink-primary">
                      <div className="font-semibold">≥ {formatNumber(rule.threshold)} sự kiện</div>
                      <div className="text-ink-muted mt-0.5">Cửa sổ {rule.windowSeconds}s</div>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-neu-border bg-neu-inset px-2.5 py-1 text-xs font-semibold text-ink-secondary">
                        {rule.notifyChannel === 'EMAIL' ? (
                          <Mail className="h-3.5 w-3.5 text-brand-navy" aria-hidden="true" />
                        ) : (
                          <Send className="h-3.5 w-3.5 text-brand-sky" aria-hidden="true" />
                        )}
                        <span>{rule.notifyChannel}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top text-center">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.isEnabled}
                        aria-label={`Bật hoặc tắt quy tắc ${rule.ruleName}`}
                        disabled={togglingId === rule.id}
                        onClick={() => void handleToggleRule(rule)}
                        className={`relative inline-flex h-7 w-12 items-center rounded-full p-1 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
                          rule.isEnabled
                            ? 'bg-brand-teal shadow-neu-inset'
                            : 'bg-neu-inset shadow-neu-inset border border-neu-border'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-neu-surface shadow-neu-sm transition-transform duration-150 ${
                            rule.isEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <div className="text-[10px] font-semibold mt-1 text-ink-muted">
                        {togglingId === rule.id
                          ? 'Đang nạp...'
                          : rule.isEnabled
                            ? 'ĐANG BẬT'
                            : 'ĐÃ TẮT'}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 align-top text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(rule)}
                          className="neu-btn px-2.5 py-1.5 text-xs"
                          data-testid={`edit-rule-${rule.id}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            disabled={deletingId === rule.id}
                            onClick={() => void handleDeleteRule(rule)}
                            className="neu-btn px-2.5 py-1.5 text-xs text-sev-fatalText hover:text-sev-fatalText"
                            title="Xóa quy tắc (Chỉ dành cho Admin)"
                          >
                            {deletingId === rule.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>Xóa</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {rules.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-ink-muted">
                      Chưa có quy tắc cảnh báo nào. Bấm &ldquo;Thêm quy tắc mới&rdquo; để khởi tạo.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* =====================================================================
          BOTTOM HALF: 4-Tier Elasticsearch ILM Policy & Cold Compression Demo
          ===================================================================== */}
      <section className="neu-card p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-ink-primary flex items-center gap-2">
                <Archive className="h-5 w-5 text-brand-navy" aria-hidden="true" />
                <span>Vòng đời Lưu trữ 4 tầng Elasticsearch ILM</span>
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-mono font-semibold ${
                  ilmStatus?.policyExists
                    ? 'bg-brand-teal/15 text-brand-teal border-brand-teal/40'
                    : 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50'
                }`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {ilmStatus?.policyName ?? 'csla-ilm-policy'} ·{' '}
                {ilmStatus?.policyExists ? 'ACTIVE' : 'PENDING'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-ink-secondary">
              Tự động luân chuyển chỉ mục theo tuổi (Bảng 3.11 / BR-08): Hot (1–7d) → Warm (8–30d) →
              Cold (31–90d, nén <code>best_compression</code> ≥ 60%) → Delete (&gt; 90d).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {ilmStatus && (
              <div className="neu-inset px-3 py-1.5 text-xs font-mono text-ink-secondary tabular-nums">
                {ilmStatus.totals.indexCount} chỉ mục ·{' '}
                <strong className="text-ink-primary">
                  {formatNumber(ilmStatus.totals.totalDocs)}
                </strong>{' '}
                docs · {formatBytes(ilmStatus.totals.totalStoreSizeBytes)}
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleSimulateCold()}
              disabled={simulatingCold}
              className="neu-btn-primary text-xs sm:text-sm"
              data-testid="simulate-cold-ilm-btn"
            >
              {simulatingCold ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Snowflake className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{simulatingCold ? 'Đang nén Cold ILM...' : 'Mô phỏng nén Cold (ILM)'}</span>
            </button>
          </div>
        </div>

        {/* 4-Tier Horizontal ILM Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {(ilmStatus?.phases ?? []).map((phase, idx) => {
            const meta = PHASE_META[phase.phase];
            const Icon = meta.icon;
            return (
              <article
                key={phase.phase}
                className="neu-inset p-4 flex flex-col justify-between gap-3 relative overflow-hidden"
              >
                <div className={`absolute top-0 left-0 right-0 h-1 ${meta.accentBar}`} />
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold uppercase ${meta.badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {idx + 1}. {phase.phase}
                      </span>
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink-primary tabular-nums">
                      {phase.ageWindow}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-ink-primary leading-snug">
                    {phase.label}
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{phase.description}</p>
                </div>

                <div className="pt-2.5 border-t border-neu-border/80 space-y-1.5 text-[11px] font-mono">
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>Codec:</span>
                    <strong className="text-ink-primary">{phase.codec}</strong>
                  </div>
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>Chế độ ghi:</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-ink-primary">
                      {phase.readOnly ? (
                        <>
                          <Lock className="h-3 w-3 text-brand-navy" aria-hidden="true" />
                          <span>Read-Only</span>
                        </>
                      ) : (
                        <span className="text-brand-teal">Read / Write</span>
                      )}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Live Cold Compression Benchmark Result Card (TC-F05 / TC-NFR06) */}
        {simResult && (
          <div
            className="neu-card border-brand-navy/30 p-4 sm:p-5 space-y-3"
            data-testid="cold-compression-result"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Snowflake className="h-5 w-5 text-brand-navy" aria-hidden="true" />
                <h3 className="text-sm sm:text-base font-bold text-brand-navy">
                  Kết quả Kiểm chứng Nén tầng Cold (<code>{simResult.coldIndex}</code>)
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold font-mono tabular-nums ${
                  simResult.meetsTarget60Percent
                    ? 'bg-brand-teal/15 text-brand-teal border-brand-teal/40'
                    : 'bg-sev-warnBg text-sev-warnText border-sev-warnBorder/50'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Nén {simResult.compressionRatioVsRawPercent}% vs Raw JSON (
                {simResult.meetsTarget60Percent ? 'ĐẠT ≥ 60% TC-F05' : '< 60%'})
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div className="neu-inset p-3">
                <div className="text-ink-muted">Số bản ghi nén</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-ink-primary">
                  {formatNumber(simResult.docsCompressed)}
                </div>
                <div className="text-[11px] text-ink-muted font-mono truncate">
                  từ {simResult.sourceIndex}
                </div>
              </div>
              <div className="neu-inset p-3">
                <div className="text-ink-muted">Log JSON thô</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-ink-primary">
                  {formatBytes(simResult.rawPayloadBytes)}
                </div>
                <div className="text-[11px] text-ink-muted font-mono">
                  ~{simResult.avgRawDocBytes} B/doc
                </div>
              </div>
              <div className="neu-inset p-3">
                <div className="text-ink-muted">Hot Shard (LZ4)</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-sev-criticalText">
                  {formatBytes(simResult.hotStoreSizeBytes)}
                </div>
                <div className="text-[11px] text-ink-muted font-mono">default codec</div>
              </div>
              <div className="neu-inset p-3">
                <div className="text-ink-muted">Cold Shard (DEFLATE)</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-brand-teal">
                  {formatBytes(simResult.coldStoreSizeBytes)}
                </div>
                <div className="text-[11px] text-ink-muted font-mono">
                  best_compression · 1 seg
                </div>
              </div>
              <div className="neu-inset p-3 col-span-2 lg:col-span-1">
                <div className="text-ink-muted">Giảm thêm vs Hot</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-brand-navy">
                  -{simResult.compressionRatioVsHotPercent}%
                </div>
                <div className="text-[11px] text-ink-muted font-mono">
                  Read-Only · {simResult.durationMs}ms
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Active Managed Indices Table */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-brand-navy" aria-hidden="true" />
            <span>Các chỉ mục Elasticsearch đang quản lý theo ILM (logs-*)</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[660px]">
              <thead>
                <tr className="border-b border-neu-border/80 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3">Tên chỉ mục (Index)</th>
                  <th className="py-2.5 px-3">Tầng lưu trữ</th>
                  <th className="py-2.5 px-3 text-right">Số bản ghi</th>
                  <th className="py-2.5 px-3 text-right">Dung lượng đĩa</th>
                  <th className="py-2.5 px-3">Codec nén</th>
                  <th className="py-2.5 px-3">Trạng thái ghi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neu-border/50 text-xs font-mono">
                {(ilmStatus?.indices ?? []).map((idx) => {
                  const tierStyle = PHASE_META[idx.tier];
                  return (
                    <tr key={idx.index} className="hover:bg-neu-bg/50">
                      <td className="py-2.5 px-3 font-semibold text-ink-primary flex items-center gap-2">
                        <HardDrive className="h-3.5 w-3.5 text-brand-navy shrink-0" aria-hidden="true" />
                        <span>{idx.index}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase ${tierStyle.badgeClass}`}
                        >
                          {idx.tier}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-ink-primary">
                        {formatNumber(idx.docsCount)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-ink-primary font-semibold">
                        {formatBytes(idx.storeSizeBytes)}
                      </td>
                      <td className="py-2.5 px-3 text-ink-secondary">{idx.codec}</td>
                      <td className="py-2.5 px-3">
                        {idx.isReadOnly ? (
                          <span className="inline-flex items-center gap-1 text-brand-navy font-semibold">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>READ-ONLY</span>
                          </span>
                        ) : (
                          <span className="text-brand-teal font-semibold">ACTIVE WRITE</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {(ilmStatus?.indices.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-ink-muted font-sans">
                      Chưa tìm thấy chỉ mục <code>logs-*</code> nào trên Elasticsearch.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SOFT UI MODAL: Create / Edit AlertRule
          ===================================================================== */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-primary/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rule-modal-title"
        >
          <div className="neu-card-lg w-full max-w-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-neu-border/80 pb-3.5">
              <div>
                <h3 id="rule-modal-title" className="text-base sm:text-lg font-bold text-ink-primary">
                  {editingRule ? 'Cập nhật Quy tắc Cảnh báo Động' : 'Tạo Quy tắc Cảnh báo Mới'}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Áp dụng trực tiếp lên RAM <code>alert-service</code> sau khi lưu (0s downtime).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="neu-btn px-2.5 py-2"
                aria-label="Đóng hộp thoại"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-sev-fatalBorder/60 bg-sev-fatalBg px-3.5 py-2.5 text-xs text-sev-fatalText font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveRule(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="rule-name"
                  className="block text-xs font-semibold text-ink-secondary mb-1.5"
                >
                  Tên quy tắc cảnh báo *
                </label>
                <input
                  id="rule-name"
                  type="text"
                  required
                  value={formState.ruleName}
                  onChange={(e) => setFormState((s) => ({ ...s, ruleName: e.target.value }))}
                  placeholder="Ví dụ: Cảnh báo lỗi FATAL thanh toán"
                  className="neu-input"
                />
              </div>

              <div>
                <label
                  htmlFor="rule-cond"
                  className="block text-xs font-semibold text-ink-secondary mb-1.5"
                >
                  Biểu thức điều kiện (Condition Expression) *
                </label>
                <input
                  id="rule-cond"
                  type="text"
                  required
                  value={formState.conditionExpr}
                  onChange={(e) => setFormState((s) => ({ ...s, conditionExpr: e.target.value }))}
                  placeholder="severity == FATAL OR message contains OutOfMemoryError"
                  className="neu-input font-mono text-xs"
                />
                <p className="text-[11px] text-ink-muted mt-1">
                  Hỗ trợ: <code>severity == FATAL</code>, <code>service == payment-service</code>,{' '}
                  <code>message contains &lt;từ khóa&gt;</code>.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="rule-severity"
                    className="block text-xs font-semibold text-ink-secondary mb-1.5"
                  >
                    Mức độ kích hoạt
                  </label>
                  <select
                    id="rule-severity"
                    value={formState.severity}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, severity: e.target.value as LogSeverity }))
                    }
                    className="neu-input"
                  >
                    {LOG_SEVERITIES.map((sev) => (
                      <option key={sev} value={sev}>
                        {sev}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rule-channel"
                    className="block text-xs font-semibold text-ink-secondary mb-1.5"
                  >
                    Kênh thông báo
                  </label>
                  <select
                    id="rule-channel"
                    value={formState.notifyChannel}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        notifyChannel: e.target.value as AlertChannelType,
                      }))
                    }
                    className="neu-input"
                  >
                    {CHANNEL_OPTIONS.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="rule-threshold"
                    className="block text-xs font-semibold text-ink-secondary mb-1.5"
                  >
                    Ngưỡng số lượng lỗi (Threshold)
                  </label>
                  <input
                    id="rule-threshold"
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={formState.threshold}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, threshold: Number(e.target.value) || 1 }))
                    }
                    className="neu-input font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rule-window"
                    className="block text-xs font-semibold text-ink-secondary mb-1.5"
                  >
                    Cửa sổ thời gian (giây)
                  </label>
                  <input
                    id="rule-window"
                    type="number"
                    min={5}
                    max={86400}
                    required
                    value={formState.windowSeconds}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, windowSeconds: Number(e.target.value) || 60 }))
                    }
                    className="neu-input font-mono tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-medium text-ink-primary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formState.isEnabled}
                  onChange={(e) => setFormState((s) => ({ ...s, isEnabled: e.target.checked }))}
                  className="h-4 w-4 rounded accent-brand-navy"
                />
                <span>Kích hoạt quy tắc ngay sau khi lưu</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neu-border/80">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="neu-btn text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingRule}
                  className="neu-btn-primary text-sm"
                  data-testid="save-rule-submit-btn"
                >
                  {savingRule ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Zap className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{editingRule ? 'Lưu & Nạp nóng' : 'Tạo & Nạp nóng'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
