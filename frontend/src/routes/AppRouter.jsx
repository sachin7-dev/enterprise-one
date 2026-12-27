import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AppShell from '../components/layout/AppShell';
import LoginPage from '../pages/auth/LoginPage';
import ProtectedRoute from './ProtectedRoute';

const AnalyticsPage = lazy(() => import('../pages/AnalyticsPage'));
const AttendancePage = lazy(() => import('../pages/AttendancePage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const EmployeesPage = lazy(() => import('../pages/EmployeesPage'));
const FinancePage = lazy(() => import('../pages/FinancePage'));
const InventoryPage = lazy(() => import('../pages/InventoryPage'));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'));
const OverviewPage = lazy(() => import('../pages/OverviewPage'));
const PayrollPage = lazy(() => import('../pages/PayrollPage'));
const ProjectsPage = lazy(() => import('../pages/ProjectsPage'));
const ReportsPage = lazy(() => import('../pages/ReportsPage'));
const SecurityPage = lazy(() => import('../pages/SecurityPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <LoadingSpinner label="Loading workspace..." />
    </div>
  );
}

export default function AppRouter() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<OverviewPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="payroll" element={<PayrollPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="security" element={<SecurityPage />} />

            <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'HR', 'MANAGER', 'FINANCE']} />}>
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="reports" element={<ReportsPage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'FINANCE', 'MANAGER']} />}>
              <Route path="finance" element={<FinancePage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
