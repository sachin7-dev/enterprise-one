import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import AnalyticsPage from '../pages/AnalyticsPage';
import AttendancePage from '../pages/AttendancePage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ResetPasswordPage from '../pages/auth/ResetPasswordPage';
import EmployeesPage from '../pages/EmployeesPage';
import FinancePage from '../pages/FinancePage';
import InventoryPage from '../pages/InventoryPage';
import NotificationsPage from '../pages/NotificationsPage';
import OverviewPage from '../pages/OverviewPage';
import PayrollPage from '../pages/PayrollPage';
import ProjectsPage from '../pages/ProjectsPage';
import ReportsPage from '../pages/ReportsPage';
import SecurityPage from '../pages/SecurityPage';
import ProtectedRoute from './ProtectedRoute';

export default function AppRouter() {
  return (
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
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
