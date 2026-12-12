import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { RBAC_ROLES, type RbacRoleName } from '@csla/shared';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { PlaceholderPage } from './components/PlaceholderPage';

const ProtectedRoute: React.FC<{
  allowedRoles?: readonly RbacRoleName[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { isAuthenticated, user, hasRole } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return (
      <div className="neu-card p-8 max-w-xl mx-auto mt-8 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl neu-inset flex items-center justify-center text-sev-fatalText">
          <ShieldOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-ink-primary">Truy cập bị từ chối (HTTP 403)</h2>
        <p className="text-sm text-ink-secondary">
          Tài khoản <span className="font-mono font-semibold">{user.username}</span> ({user.role})
          không được cấp quyền truy cập màn hình này theo ma trận phân quyền RBAC của hệ thống CSLA.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
};

const LoginShellPlaceholder: React.FC = () => (
  <div className="min-h-screen bg-neu-bg flex items-center justify-center p-6">
    <div className="neu-card-lg w-full max-w-md p-8 space-y-4 text-center">
      <h1 className="text-xl font-bold text-brand-navy">CSLA Platform — Đăng nhập</h1>
      <p className="text-sm text-ink-secondary">
        Khung SPA React 18 + Hybrid Neumorphism Soft UI đã sẵn sàng. Màn hình đăng nhập JWT đầy đủ
        sẽ được hoàn thiện tại tác vụ <span className="font-mono font-semibold">WEB-003</span>.
      </p>
    </div>
  </div>
);

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginShellPlaceholder />} />

          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route
              path="/observability"
              element={
                <ProtectedRoute allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV]}>
                  <PlaceholderPage
                    title="Dashboard Tổng quan & Pipeline Observability"
                    taskCode="WEB-007"
                    description="Giám sát tốc độ Events/min, Kafka Consumer Lag, DLQ Error Rate và dung lượng Elasticsearch (polling <= 10s)."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/logs"
              element={
                <ProtectedRoute allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV]}>
                  <PlaceholderPage
                    title="Tra cứu Log toàn văn — Log Explorer"
                    taskCode="WEB-004 / WEB-005"
                    description="Tìm kiếm toàn văn trên Elasticsearch, Timeline Histogram và luồng điều tra Stack Trace <= 3 clicks."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/incidents"
              element={
                <ProtectedRoute
                  allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER]}
                >
                  <PlaceholderPage
                    title="Quản lý Sự cố (Incidents)"
                    taskCode="WEB-006"
                    description="Theo dõi hồ sơ sự cố đã khử trùng lặp 60s, số lượng log gom nhóm và tiến độ xử lý."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rules"
              element={
                <ProtectedRoute allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV]}>
                  <PlaceholderPage
                    title="Quy tắc Cảnh báo Động & Chính sách ILM"
                    taskCode="WEB-008"
                    description="Cấu hình Alert Rules cập nhật nóng 0s downtime qua Redis Pub/Sub và quản lý 4 tầng vòng đời ILM."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute
                  allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER]}
                >
                  <PlaceholderPage
                    title="Báo cáo Vận hành Ngày (SLA & Top Lỗi)"
                    taskCode="WEB-009"
                    description="Thống kê SLA %, Top 10 mã lỗi và tải báo cáo chuẩn định dạng PDF / Excel (.xlsx)."
                  />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
