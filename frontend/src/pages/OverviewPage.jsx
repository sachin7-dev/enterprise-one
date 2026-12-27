import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Database,
  DollarSign,
  FolderKanban,
  Package,
  RefreshCw,
  ServerCrash,
  Users,
} from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi';
import { fetchSystemHealth } from '../api/healthApi';
import Card from '../components/common/Card';
import ErrorAlert from '../components/common/ErrorAlert';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatTimestamp } from '../utils/formatters';

const QUICK_MODULES = [
  { title: 'Employees & Org', desc: 'Directory, departments & designations', to: '/employees', icon: Users, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'] },
  { title: 'Attendance & Leaves', desc: 'Check-in/out & leave approvals', to: '/attendance', icon: CalendarCheck, roles: [] },
  { title: 'Payroll', desc: 'Salary structures & PDF payslips', to: '/payroll', icon: DollarSign, roles: [] },
  { title: 'Inventory', desc: 'Stock levels, suppliers & POs', to: '/inventory', icon: Package, roles: [] },
  { title: 'Projects & Tasks', desc: 'Milestones, members & progress', to: '/projects', icon: FolderKanban, roles: [] },
  { title: 'Analytics & Charts', desc: 'Live KPIs & revenue visualizations', to: '/analytics', icon: BarChart3, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'] },
];

export default function OverviewPage() {
  const { user, hasAnyRole } = useAuth();
  const canViewAnalytics = hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE');

  const [health, setHealth] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [healthRes, analyticsRes] = await Promise.all([
        fetchSystemHealth(),
        canViewAnalytics ? analyticsApi.getDashboard(6).catch(() => null) : Promise.resolve(null),
      ]);
      setHealth(healthRes.data);
      setKpis(analyticsRes?.data?.kpis || null);
    } catch (err) {
      setHealth(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [canViewAnalytics]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const statusBadge = health ? (
    <StatusBadge
      label={health.status}
      variant={health.status === 'UP' ? 'success' : 'warning'}
      icon={CheckCircle2}
    />
  ) : !loading ? (
    <StatusBadge label="OFFLINE" variant="danger" icon={ServerCrash} />
  ) : null;

  const accessibleModules = QUICK_MODULES.filter(
    (m) => m.roles.length === 0 || hasAnyRole(...m.roles)
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.username || 'User'}`}
        description="Access your ERP workflows and monitor live enterprise metrics."
        actions={
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Overview
          </button>
        }
      />

      {kpis && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Active Employees</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{kpis.activeEmployees}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Present Today</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">{kpis.presentToday}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Monthly Payroll</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(kpis.monthlyPayrollExpense)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Active Projects / Low Stock</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {kpis.activeProjects} <span className="text-sm font-normal text-amber-600">/ {kpis.lowStockProducts} alerts</span>
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accessibleModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.to}
              to={mod.to}
              className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-brand-500/50 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/20 dark:text-brand-100">
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-brand-600" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                {mod.title}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{mod.desc}</p>
            </Link>
          );
        })}
      </div>

      <Card
        title="Platform API & Database Status (/api/v1/health)"
        subtitle="Live diagnostic response from the Spring Boot application"
        action={statusBadge}
      >
        {loading && <LoadingSpinner label="Checking backend health..." />}
        {error && !loading && <ErrorAlert title="Backend API unreachable" message={error} />}
        {health && !loading && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Service</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <Activity className="h-4 w-4 text-brand-600" />
                  {health.service}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Version</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{health.version}</dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Java Runtime</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">Java {health.javaVersion}</dd>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Profiles</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {health.activeProfiles.join(', ')}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5 text-sm">
                <Database className="h-4 w-4 text-brand-600" />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Database: {health.database?.product} ({health.database?.version})
                </span>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge
                  label={`DB ${health.database?.status || 'UNKNOWN'}`}
                  variant={health.database?.status === 'UP' ? 'success' : 'danger'}
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Checked: {formatTimestamp(health.checkedAt)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
