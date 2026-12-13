import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RBAC_ROLES } from '@csla/shared';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DailyReportsPage } from './pages/DailyReportsPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { LoginPage } from './pages/LoginPage';
import { LogExplorerPage } from './pages/LogExplorerPage';
import { ObservabilityPage } from './pages/ObservabilityPage';
import { RulesIlmPage } from './pages/RulesIlmPage';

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
                  <ObservabilityPage />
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
                  <RulesIlmPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute
                  allowedRoles={[RBAC_ROLES.ADMIN, RBAC_ROLES.SRE_DEV, RBAC_ROLES.MANAGER]}
                >
                  <DailyReportsPage />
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
