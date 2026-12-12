import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RBAC_ROLES } from '@csla/shared';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { PlaceholderPage } from './components/PlaceholderPage';
import { ProtectedRoute } from './components/ProtectedRoute';
import { IncidentsPage } from './pages/IncidentsPage';
import { LoginPage } from './pages/LoginPage';
import { LogExplorerPage } from './pages/LogExplorerPage';

const RootRedirect: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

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
                  <LogExplorerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/incidents"
              element={
                <ProtectedRoute
                  allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER]}
                >
                  <IncidentsPage />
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
