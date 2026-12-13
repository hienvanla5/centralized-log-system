import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  FileBarChart2,
  Flame,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { RBAC_ROLES, type RbacRoleName } from '@csla/shared';
import { useAuth } from '../context/AuthContext';

interface NavItemConfig {
  path: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: readonly RbacRoleName[];
}

const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    path: '/observability',
    label: 'Tổng quan Hệ thống',
    subtitle: 'Giám sát luồng xử lý log',
    icon: Activity,
    allowedRoles: [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV],
  },
  {
    path: '/logs',
    label: 'Tra cứu Log',
    subtitle: 'Tìm kiếm & xem chi tiết lỗi',
    icon: Terminal,
    allowedRoles: [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV],
  },
  {
    path: '/incidents',
    label: 'Quản lý Sự cố',
    subtitle: 'Theo dõi & gom nhóm cảnh báo',
    icon: Flame,
    allowedRoles: [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER],
  },
  {
    path: '/rules',
    label: 'Quy tắc & Lưu trữ',
    subtitle: 'Cảnh báo tự động & vòng đời dữ liệu',
    icon: ShieldAlert,
    allowedRoles: [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV],
  },
  {
    path: '/reports',
    label: 'Báo cáo Ngày',
    subtitle: 'Thống kê vận hành & xuất tệp',
    icon: FileBarChart2,
    allowedRoles: [RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER],
  },
];

const ROLE_DISPLAY: Record<RbacRoleName, { label: string; accent: string }> = {
  ADMIN: { label: 'Quản trị viên', accent: 'text-brand-navy border-brand-navy/30 bg-neu-surface' },
  SRE_DEV: { label: 'Kỹ sư vận hành', accent: 'text-brand-teal border-brand-teal/30 bg-neu-surface' },
  MANAGER: { label: 'Quản lý', accent: 'text-sev-warnText border-sev-warnBorder/40 bg-sev-warnBg/70' },
};

export const AppShell: React.FC = () => {
  const { user, logout, hasRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => hasRole(item.allowedRoles)),
    [hasRole],
  );

  const activeNav = useMemo(
    () => NAV_ITEMS.find((item) => location.pathname.startsWith(item.path)),
    [location.pathname],
  );

  const roleMeta = user ? ROLE_DISPLAY[user.role] : ROLE_DISPLAY.SRE_DEV;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-neu-bg text-ink-primary flex">
      {/* Desktop Extruded Soft UI Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 p-4">
        <div className="neu-card flex flex-col h-full p-4">
          <div className="flex items-center gap-3 px-2 pb-5 border-b border-neu-border/80">
            <div className="h-10 w-10 rounded-xl bg-brand-navy text-white shadow-neu-sm flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base tracking-tight text-brand-navy leading-tight">
                Hệ thống CSLA
              </div>
              <div className="text-[11px] font-medium text-ink-muted truncate">
                Phân tích Log Tập trung
              </div>
            </div>
          </div>

          <nav className="mt-5 flex-1 space-y-2" aria-label="Điều hướng chính">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
                      isActive
                        ? 'neu-inset text-brand-navy font-semibold'
                        : 'text-ink-secondary hover:bg-neu-bg/70 hover:text-brand-navy font-medium'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          className="absolute left-1.5 top-2.5 bottom-2.5 w-1 rounded-full bg-brand-navy"
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="h-4 w-4 shrink-0 ml-1" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="truncate leading-snug">{item.label}</div>
                        <div className="text-[11px] text-ink-muted font-normal truncate">
                          {item.subtitle}
                        </div>
                      </div>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-4 pt-4 border-t border-neu-border/80">
            <div className="neu-inset px-3 py-2.5 text-xs text-ink-secondary space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink-primary whitespace-nowrap">Trạng thái</span>
                <span className="inline-flex items-center gap-1.5 text-brand-teal font-semibold whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full bg-brand-teal animate-pulse" />
                  Hoạt động
                </span>
              </div>
              <div className="text-[11px] text-ink-muted">
                Giám sát &amp; cảnh báo trực tuyến
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink-primary/30 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] bg-neu-bg p-4 flex flex-col">
            <div className="neu-card flex flex-col h-full p-4">
              <div className="flex items-center justify-between pb-4 border-b border-neu-border/80">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-brand-navy text-white flex items-center justify-center">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <span className="font-bold text-brand-navy">Hệ thống CSLA</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="neu-btn px-2.5 py-2"
                  aria-label="Đóng menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="mt-4 space-y-2 flex-1">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm ${
                          isActive
                            ? 'neu-inset text-brand-navy font-semibold'
                            : 'text-ink-secondary font-medium'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col p-4 lg:pl-0 gap-4">
        <header className="neu-card px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden neu-btn px-2.5 py-2"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-ink-primary truncate">
                {activeNav?.label ?? 'Hệ thống CSLA'}
              </h1>
              <p className="text-xs text-ink-muted truncate hidden sm:block">
                {activeNav?.subtitle ?? 'Hệ thống Phân tích Log Máy chủ & Cảnh báo Sự cố Tập trung'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {user && (
              <div className="hidden sm:flex items-center gap-2.5">
                <div className="text-right leading-tight">
                  <div className="text-sm font-semibold text-ink-primary">{user.username}</div>
                  <div className="text-[11px] text-ink-muted font-mono">{user.email}</div>
                </div>
                <span
                  className={`inline-flex items-center rounded-xl border px-3 py-1 text-xs font-semibold shadow-neu-sm ${roleMeta.accent}`}
                >
                  {roleMeta.label}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="neu-btn px-3.5 py-2 text-xs sm:text-sm"
              title="Đăng xuất phiên làm việc"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
