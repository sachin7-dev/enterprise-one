import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CalendarCheck,
  DollarSign,
  FolderKanban,
  Package,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsApi } from '../api/analyticsApi';
import Card from '../components/common/Card';
import ErrorAlert from '../components/common/ErrorAlert';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import { formatCurrency, formatTimestamp } from '../utils/formatters';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

export default function AnalyticsPage() {
  const [months, setMonths] = useState(6);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.getDashboard(months);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const kpis = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Analytics Dashboard"
        description="Live KPI metrics, attendance telemetry, inventory health, and financial trends."
        actions={
          <div className="flex items-center gap-2">
            <select
              id="analytics-months"
              name="months"
              aria-label="Analytics timeframe"
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value={3}>Last 3 Months</option>
              <option value={6}>Last 6 Months</option>
              <option value={12}>Last 12 Months</option>
            </select>
            <button
              type="button"
              onClick={loadAnalytics}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        }
      />

      {error && <ErrorAlert message={error} />}
      {loading && !data && <LoadingSpinner label="Aggregating enterprise metrics..." />}

      {kpis && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Employees (Active / Total)</span>
                <Users className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {kpis.activeEmployees} <span className="text-sm font-normal text-slate-400">/ {kpis.totalEmployees}</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Today Attendance (Present / Absent)</span>
                <CalendarCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                <span className="text-emerald-600">{kpis.presentToday}</span>
                <span className="mx-1.5 text-slate-400">/</span>
                <span className="text-rose-600">{kpis.absentToday}</span>
                <span className="ml-2 text-xs font-normal text-slate-400">({kpis.onLeaveToday} on leave)</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Active Departments</span>
                <Building2 className="h-5 w-5 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{kpis.totalDepartments}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Monthly Payroll Expense</span>
                <DollarSign className="h-5 w-5 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(kpis.monthlyPayrollExpense)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Inventory ({kpis.totalProducts} SKUs · {kpis.totalStockUnits} Units)</span>
                <Package className="h-5 w-5 text-sky-600" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(kpis.inventoryValuation)}
                <span className="ml-2 text-xs font-medium text-amber-600">({kpis.lowStockProducts} low stock)</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Active Projects</span>
                <FolderKanban className="h-5 w-5 text-purple-600" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{kpis.activeProjects}</p>
            </div>
          </div>

          <Card
            title="Revenue, Expenses & Payroll Trend"
            subtitle={`Monthly financial ledger totals across the last ${months} month(s)`}
            action={<span className="text-xs text-slate-400">Updated: {formatTimestamp(data.generatedAt)}</span>}
          >
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={data.financialTrend} margin={{ top: 10, right: 20, left: 4, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} tickMargin={8} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend wrapperStyle={{ paddingTop: '12px' }} />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="payroll" name="Payroll" fill="#2563eb" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Active Headcount by Department" subtitle="Live employee distribution">
              {data.departmentHeadcount.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">No active employee records yet.</p>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={data.departmentHeadcount} margin={{ top: 10, right: 16, left: 0, bottom: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} tickMargin={8} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Employees" fill="#2563eb" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card title="Project Portfolio Status" subtitle="Breakdown across project lifecycle states">
              {data.projectStatusBreakdown.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">No projects created yet.</p>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={data.projectStatusBreakdown}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={95}
                        paddingAngle={3}
                        isAnimationActive={false}
                      >
                        {data.projectStatusBreakdown.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
