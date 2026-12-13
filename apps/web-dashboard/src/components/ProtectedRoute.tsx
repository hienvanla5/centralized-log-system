import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldOff } from 'lucide-react';
import type { RbacRoleName } from '@csla/shared';
import { getDefaultRouteForRole, useAuth } from '../context/AuthContext';

export interface ProtectedRouteProps {
  allowedRoles?: readonly RbacRoleName[];
  children: React.ReactNode;
}

/**
 * Route-level RBAC Guard (BR-06 / TC-F09).
 * Preserves Deep-link query parameters (e.g., `/logs?host=...&trace_id=...`) across `/login`
 * so SRE engineers retain <= 3 clicks flow even after session expiry.
 */
const ROLE_VIETNAMESE: Record<RbacRoleName, string> = {
  ADMIN: 'Quản trị viên',
  SRE_DEV: 'Kỹ sư vận hành',
  MANAGER: 'Quản lý',
};

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { isAuthenticated, user, hasRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!isAuthenticated || !user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from: returnTo }} />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    const fallbackRoute = getDefaultRouteForRole(user.role);
    const roleLabel = ROLE_VIETNAMESE[user.role] ?? user.role;
    return (
      <div className="neu-card p-8 max-w-xl mx-auto mt-8 text-center space-y-5">
        <div className="mx-auto h-14 w-14 rounded-2xl neu-inset flex items-center justify-center text-sev-fatalText">
          <ShieldOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <span className="inline-flex items-center rounded-lg border border-sev-fatalBorder/50 bg-sev-fatalBg px-2.5 py-0.5 font-mono text-xs font-semibold text-sev-fatalText">
            Không có quyền truy cập (HTTP 403)
          </span>
          <h2 className="text-xl font-bold text-ink-primary">Truy cập bị từ chối</h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Tài khoản <span className="font-mono font-semibold text-ink-primary">{user.username}</span>{' '}
            (<strong>{roleLabel}</strong>) chưa được cấp quyền sử dụng chức năng này.
          </p>
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => navigate(fallbackRoute, { replace: true })}
            className="neu-btn-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay về màn hình được phép</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
