import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { RBAC_ROLES, type RbacRoleName } from '@csla/shared';
import {
  getDefaultRouteForRole,
  useAuth,
  type AuthUser,
} from '../context/AuthContext';
import { apiClient, extractApiErrorMessage } from '../lib/api-client';

interface LoginApiResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: AuthUser;
}

interface DemoAccountPreset {
  label: string;
  roleBadge: string;
  username: string;
  password: string;
  summary: string;
  accent: string;
}

const DEMO_ACCOUNTS: readonly DemoAccountPreset[] = [
  {
    label: 'Admin',
    roleBadge: 'ADMIN',
    username: 'admin',
    password: 'Admin@2026!',
    summary: 'Toàn quyền hệ thống',
    accent: 'text-brand-navy border-brand-navy/30',
  },
  {
    label: 'SRE / Dev',
    roleBadge: 'SRE_DEV',
    username: 'engineer',
    password: 'Eng@2026!',
    summary: 'Log Explorer & Pipeline',
    accent: 'text-brand-teal border-brand-teal/30',
  },
  {
    label: 'Manager',
    roleBadge: 'MANAGER',
    username: 'manager',
    password: 'Mgr@2026!',
    summary: 'Báo cáo & Sự cố',
    accent: 'text-sev-warnText border-sev-warnBorder/40',
  },
] as const;

function isRouteAllowedForRole(targetPath: string, role: RbacRoleName): boolean {
  if (!targetPath || targetPath === '/' || targetPath.startsWith('/login')) {
    return false;
  }
  if (role === RBAC_ROLES.MANAGER) {
    return targetPath.startsWith('/reports') || targetPath.startsWith('/incidents');
  }
  return true;
}

export const LoginPage: React.FC = () => {
  const { isAuthenticated, user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedDemo, setSelectedDemo] = useState<string | null>(null);

  const fromState = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (isAuthenticated && user) {
      const target =
        fromState && isRouteAllowedForRole(fromState, user.role)
          ? fromState
          : getDefaultRouteForRole(user.role);
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, user, fromState, navigate]);

  const handleQuickFill = (preset: DemoAccountPreset) => {
    setUsername(preset.username);
    setPassword(preset.password);
    setSelectedDemo(preset.username);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const { data } = await apiClient.post<LoginApiResponse>('/auth/login', {
        username: trimmedUser,
        password,
      });

      login(data.accessToken, data.user);

      const destination =
        fromState && isRouteAllowedForRole(fromState, data.user.role)
          ? fromState
          : getDefaultRouteForRole(data.user.role);

      navigate(destination, { replace: true });
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(
          err,
          'Tên đăng nhập hoặc mật khẩu không chính xác. Vui lòng thử lại.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neu-bg flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        {/* Main Extruded Soft UI Login Card */}
        <div className="neu-card-lg p-7 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="h-14 w-14 rounded-2xl bg-brand-navy text-white shadow-neu-md flex items-center justify-center">
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-brand-navy">
                CSLA Platform
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary">
                Hệ thống Phân tích Log Máy chủ &amp; Cảnh báo Sự cố Tập trung
              </p>
            </div>
          </div>

          {fromState && fromState.startsWith('/logs') && (
            <div className="neu-inset px-3.5 py-2.5 text-xs text-brand-navy flex items-start gap-2.5">
              <UserCheck className="h-4 w-4 shrink-0 mt-0.5 text-brand-teal" aria-hidden="true" />
              <span>
                Đăng nhập bằng tài khoản <strong className="font-mono">ADMIN</strong> hoặc{' '}
                <strong className="font-mono">SRE_DEV</strong> để mở thẳng ngữ cảnh điều tra từ
                Deep-link.
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-sev-fatalBorder/50 bg-sev-fatalBg px-3.5 py-2.5 text-xs sm:text-sm text-sev-fatalText flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="csla-username"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
              >
                Tên đăng nhập
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  id="csla-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setSelectedDemo(null);
                  }}
                  placeholder="admin, engineer hoặc manager"
                  className="neu-input pl-10"
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="csla-password"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  id="csla-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu bảo mật"
                  className="neu-input pl-10 pr-10"
                  disabled={submitting}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="neu-btn-primary w-full py-2.5 text-sm mt-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang xác thực JWT...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng nhập vào Hệ thống</span>
                </>
              )}
            </button>
          </form>

          {/* Demo RBAC Quick-Fill Pills (Report Section 5.1.2) */}
          <div className="pt-4 border-t border-neu-border/80 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <span>Điền nhanh tài khoản Demo (RBAC)</span>
              <span className="font-mono">Mục 5.1.2</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {DEMO_ACCOUNTS.map((preset) => {
                const isSelected = selectedDemo === preset.username;
                return (
                  <button
                    key={preset.username}
                    type="button"
                    onClick={() => handleQuickFill(preset)}
                    disabled={submitting}
                    className={`rounded-xl px-2.5 py-2 text-left transition-all duration-150 ease-out border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
                      isSelected
                        ? 'neu-inset border-brand-navy/40'
                        : 'bg-neu-surface shadow-neu-sm border-white/80 hover:border-brand-navy/30 active:shadow-neu-pressed'
                    }`}
                  >
                    <div className={`text-xs font-bold truncate ${preset.accent.split(' ')[0]}`}>
                      {preset.label}
                    </div>
                    <div className="font-mono text-[10px] text-ink-muted truncate mt-0.5">
                      {preset.username}
                    </div>
                    <div className="text-[10px] text-ink-secondary truncate mt-0.5">
                      {preset.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer System Metadata */}
        <div className="text-center text-xs text-ink-muted space-y-1">
          <div className="font-mono tabular-nums">
            Stateless JWT · RBAC 3 Vai trò · Audit Trail PostgreSQL 16
          </div>
          <div>Đề tài 78219 — Kiến trúc &amp; Thiết kế Phần mềm</div>
        </div>
      </div>
    </div>
  );
};
