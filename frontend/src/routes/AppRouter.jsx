import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AppShell from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import LoginPage from '../pages/auth/LoginPage';
import LandingPage from '../pages/public/LandingPage';
import ProtectedRoute from './ProtectedRoute';

const AboutPage = lazy(() => import('../pages/public/AboutPage'));
const ContactPage = lazy(() => import('../pages/public/ContactPage'));
const FeaturesPage = lazy(() => import('../pages/public/FeaturesPage'));
const PricingPage = lazy(() => import('../pages/public/PricingPage'));

const AnalyticsPage = lazy(() => import('../pages/AnalyticsPage'));
const AttendancePage = lazy(() => import('../pages/AttendancePage'));
const AuditLogsPage = lazy(() => import('../pages/AuditLogsPage'));
const DepartmentsPage = lazy(() => import('../pages/DepartmentsPage'));
const EmployeeDetailsPage = lazy(() => import('../pages/EmployeeDetailsPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const LeavesPage = lazy(() => import('../pages/LeavesPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const EmployeesPage = lazy(() => import('../pages/EmployeesPage'));
const FinancePage = lazy(() => import('../pages/FinancePage'));
const InventoryPage = lazy(() => import('../pages/InventoryPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'));
const OverviewPage = lazy(() => import('../pages/OverviewPage'));
const PayrollPage = lazy(() => import('../pages/PayrollPage'));
const ProjectsPage = lazy(() => import('../pages/ProjectsPage'));
const ReportsPage = lazy(() => import('../pages/ReportsPage'));
const SecurityPage = lazy(() => import('../pages/SecurityPage'));
const SuppliersPage = lazy(() => import('../pages/SuppliersPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <LoadingSpinner label="Loading workspace..." />
    </div>
  );
}

function RootEntry() {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-navy-950">
        <LoadingSpinner label="Loading EnterpriseOne..." />
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />;
}

export default function AppRouter() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route path="/" element={<RootEntry />} />
        <Route path="/welcome" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/contact" element={<ContactPage />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="dashboard" element={<OverviewPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="leaves" element={<LeavesPage />} />
            <Route path="payroll" element={<PayrollPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="suppliers" element={<SuppliersPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="settings" element={<SecurityPage />} />
            <Route path="security" element={<SecurityPage />} />

            <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'HR', 'MANAGER', 'FINANCE']} />}>
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="employees/:id" element={<EmployeeDetailsPage />} />
              <Route path="departments" element={<DepartmentsPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="reports" element={<ReportsPage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'FINANCE', 'MANAGER']} />}>
              <Route path="finance" element={<FinancePage initialTab="invoices" />} />
              <Route path="finance/invoices" element={<FinancePage initialTab="invoices" />} />
              <Route path="finance/payments" element={<FinancePage initialTab="transactions" />} />
              <Route path="finance/reports" element={<ReportsPage defaultType="FINANCE" />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}
