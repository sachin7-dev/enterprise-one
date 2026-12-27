import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Database,
  DollarSign,
  FolderKanban,
  Package,
  RefreshCw,
  ServerCrash,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { attendanceApi } from '../api/attendanceApi';
import { userAdminApi } from '../api/authApi';
import { employeeApi } from '../api/employeeApi';
import { financeApi, notificationApi } from '../api/financeAndReportApi';
import { fetchSystemHealth } from '../api/healthApi';
import { inventoryApi } from '../api/inventoryApi';
import { payrollApi } from '../api/payrollApi';
import { projectApi } from '../api/projectApi';
import Card from '../components/common/Card';
import ErrorAlert from '../components/common/ErrorAlert';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatNumber, formatTimestamp, statusToVariant } from '../utils/formatters';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function buildEmployeeGrowthSeries(employees, months) {
  const now = new Date();
  const points = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const endOfMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-31`;
    const cumulative = employees.filter((emp) => emp.joiningDate && emp.joiningDate <= endOfMonth).length;
    const joinedInMonth = employees.filter((emp) => emp.joiningDate?.startsWith(key)).length;
    points.push({ month: key, headcount: cumulative, hires: joinedInMonth });
  }
  return points;
}

const ATTENDANCE_COLORS = ['#16A34A', '#DC2626', '#F59E0B'];

export default function OverviewPage() {
  const { user, hasAnyRole } = useAuth();
  const { showToast } = useToast();

  const canViewAnalytics = hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE');
  const canViewFinance = hasAnyRole('ADMIN', 'FINANCE', 'MANAGER');
  const canReviewLeaves = hasAnyRole('ADMIN', 'HR', 'MANAGER');
  const isAdmin = hasAnyRole('ADMIN');

  const [months, setMonths] = useState(6);
  const [health, setHealth] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [selfData, setSelfData] = useState({ profile: null, attendance: [], payroll: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [
        fetchSystemHealth().catch(() => null),
        canViewAnalytics ? analyticsApi.getDashboard(months).catch(() => null) : Promise.resolve(null),
        canViewAnalytics
          ? employeeApi.searchEmployees({ page: 0, size: 200, sortBy: 'joiningDate', sortDir: 'asc' }).catch(() => null)
          : Promise.resolve(null),
        projectApi.searchProjects({ page: 0, size: 5 }).catch(() => null),
        attendanceApi.searchLeaves({ status: 'PENDING', page: 0, size: 5 }).catch(() => null),
        inventoryApi.listLowStock().catch(() => null),
        canViewFinance ? financeApi.searchTransactions({ page: 0, size: 5 }).catch(() => null) : Promise.resolve(null),
        isAdmin
          ? userAdminApi.listAuditLogs({ page: 0, size: 6 }).catch(() => null)
          : notificationApi.list({ page: 0, size: 6 }).catch(() => null),
        !canViewAnalytics ? employeeApi.getMyProfile().catch(() => null) : Promise.resolve(null),
        !canViewAnalytics ? attendanceApi.searchAttendance({ page: 0, size: 5 }).catch(() => null) : Promise.resolve(null),
        !canViewAnalytics ? payrollApi.searchPayroll({ page: 0, size: 3 }).catch(() => null) : Promise.resolve(null),
      ];

      const [
        healthRes,
        analyticsRes,
        empRes,
        projRes,
        leavesRes,
        lowStockRes,
        txRes,
        activityRes,
        myEmpRes,
        myAttRes,
        myPayRes,
      ] = await Promise.all(requests);

      setHealth(healthRes?.data || null);
      setAnalytics(analyticsRes?.data || null);
      setEmployees(empRes?.data?.items || []);
      setProjects(projRes?.data?.items || []);
      setPendingLeaves(leavesRes?.data?.items || []);
      setLowStock(lowStockRes?.data || []);
      setRecentTransactions(txRes?.data?.items || []);
      setRecentActivities(activityRes?.data?.items || []);
      if (!canViewAnalytics) {
        setSelfData({
          profile: myEmpRes?.data || null,
          attendance: myAttRes?.data?.items || [],
          payroll: myPayRes?.data?.items || [],
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [months, canViewAnalytics, canViewFinance, isAdmin]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickLeaveReview = async (leaveId, approved) => {
    try {
      await attendanceApi.reviewLeave(leaveId, {
        approved,
        reviewerComment: approved ? 'Approved from dashboard' : 'Rejected from dashboard',
      });
      showToast(approved ? 'Leave request approved.' : 'Leave request rejected.', approved ? 'success' : 'info');
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const kpis = analytics?.kpis;
  const trend = analytics?.financialTrend || [];
  const latestMonthFinancial = trend[trend.length - 1] || { income: 0, expenses: 0, month: 'Current' };

  const attendanceRate = useMemo(() => {
    if (!kpis || !kpis.activeEmployees) return 0;
    return Math.round((kpis.presentToday / kpis.activeEmployees) * 100);
  }, [kpis]);

  const growthSeries = useMemo(() => buildEmployeeGrowthSeries(employees, months), [employees, months]);

  const attendancePieData = useMemo(() => {
    if (!kpis) return [];
    const totalAccounted = kpis.presentToday + kpis.absentToday + kpis.onLeaveToday;
    if (totalAccounted === 0) return [];
    return [
      { name: 'Present', value: kpis.presentToday },
      { name: 'Absent', value: kpis.absentToday },
      { name: 'On Leave', value: kpis.onLeaveToday },
    ].filter((d) => d.value > 0);
  }, [kpis]);

  const statusPill = health ? (
    <StatusBadge label={`System ${health.status}`} variant={health.status === 'UP' ? 'success' : 'warning'} icon={CheckCircle2} />
  ) : !loading ? (
    <StatusBadge label="API OFFLINE" variant="danger" icon={ServerCrash} />
  ) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={`${getGreeting()}, ${user?.username || 'User'}`}
        description="Real-time executive overview across people, projects, inventory, and financial operations."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {statusPill}
            {canViewAnalytics && (
              <select
                id="dashboard-date-filter"
                name="months"
                aria-label="Dashboard timeframe filter"
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-card focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value={3}>Last 3 Months</option>
                <option value={6}>Last 6 Months</option>
                <option value={12}>Last 12 Months</option>
              </select>
            )}
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-navy-800 disabled:opacity-60 dark:bg-brand-600 dark:hover:bg-brand-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        }
      />

      {error && <ErrorAlert message={error} />}
      {loading && !analytics && !selfData.profile && <LoadingSpinner label="Loading workspace telemetry..." />}

      {/* Executive View */}
      {canViewAnalytics && kpis && (
        <>
          {/* 6 Requested Dashboard KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Link
              to="/employees"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:border-brand-500/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Total Employees</span>
                <Users className="h-4 w-4 text-navy-900 dark:text-brand-300" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatNumber(kpis.totalEmployees)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {kpis.activeEmployees} active across {kpis.totalDepartments} depts
              </p>
            </Link>

            <Link
              to="/projects"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:border-brand-500/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Active Projects</span>
                <FolderKanban className="h-4 w-4 text-brand-600 dark:text-brand-300" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatNumber(kpis.activeProjects)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Planned & in progress</p>
            </Link>

            <Link
              to="/finance/invoices"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:border-brand-500/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Monthly Revenue</span>
                <TrendingUp className="h-4 w-4 text-green-600 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-green-600 dark:text-emerald-400">
                {formatCurrency(latestMonthFinancial.income)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{latestMonthFinancial.month}</p>
            </Link>

            <Link
              to="/finance/payments"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:border-brand-500/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Monthly Expenses</span>
                <TrendingDown className="h-4 w-4 text-red-600 dark:text-rose-400" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(latestMonthFinancial.expenses)}
              </p>
              <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                Payroll: {formatCurrency(kpis.monthlyPayrollExpense)}
              </p>
            </Link>

            <Link
              to="/attendance"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:border-brand-500/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Attendance Rate</span>
                <CalendarCheck className="h-4 w-4 text-brand-600 dark:text-brand-300" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {attendanceRate}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {kpis.presentToday} present · {kpis.onLeaveToday} leave
              </p>
            </Link>

            <Link
              to="/inventory"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:border-brand-500/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Inventory Alerts</span>
                <Package className={`h-4 w-4 ${kpis.lowStockProducts > 0 ? 'text-amber-500' : 'text-green-600'}`} />
              </div>
              <p
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  kpis.lowStockProducts > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
                }`}
              >
                {formatNumber(kpis.lowStockProducts)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {kpis.totalProducts} SKUs monitored
              </p>
            </Link>
          </div>

          {/* Charts Row 1: Revenue & Expenses + Employee Growth */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card
              title="Revenue & Expenses Trend"
              subtitle={`Monthly income, expenses, and payroll over ${months} month(s)`}
              className="lg:col-span-7"
              action={
                <span className="text-[11px] text-slate-400">
                  Updated {formatTimestamp(analytics.generatedAt)}
                </span>
              }
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ top: 10, right: 10, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} tickMargin={8} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip formatter={(val) => formatCurrency(val)} />
                    <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '12px' }} />
                    <Bar dataKey="income" name="Revenue" fill="#14213D" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="expenses" name="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="payroll" name="Payroll" fill="#2563EB" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              title="Employee Growth"
              subtitle={`Workforce joining trajectory over ${months} month(s)`}
              className="lg:col-span-5"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={growthSeries} margin={{ top: 10, right: 10, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} tickMargin={8} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '12px' }} />
                    <Area
                      type="monotone"
                      dataKey="headcount"
                      name="Cumulative Headcount"
                      stroke="#2563EB"
                      fill="#DBEAFE"
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Charts Row 2: Attendance Analytics + Project Progress */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card title="Today Attendance Analytics" subtitle="Live workforce presence breakdown" className="lg:col-span-5">
              {attendancePieData.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center text-center text-xs text-slate-500">
                  <CalendarCheck className="mb-2 h-8 w-8 text-slate-300" />
                  No attendance punches recorded yet today.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={attendancePieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={3}
                        isAnimationActive={false}
                      >
                        {attendancePieData.map((entry, idx) => (
                          <Cell key={entry.name} fill={ATTENDANCE_COLORS[idx % ATTENDANCE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card
              title="Project Progress"
              subtitle="Live task completion percentages across active initiatives"
              className="lg:col-span-7"
              action={
                <Link to="/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                  Open Projects <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {projects.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center text-center text-xs text-slate-500">
                  <FolderKanban className="mb-2 h-8 w-8 text-slate-300" />
                  No projects registered yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {projects.map((p) => (
                    <div key={p.id} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{p.name}</span>
                          <StatusBadge label={p.status} variant={statusToVariant(p.status)} />
                        </div>
                        <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                          {p.progressPercent}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          style={{ width: `${p.progressPercent}%` }}
                          className="h-full rounded-full bg-brand-600 transition-all"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Operational Feeds Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Pending Approvals */}
            <Card
              title="Pending Leave Approvals"
              subtitle="Requests awaiting review"
              action={
                <Link to="/leaves" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                  View All <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {pendingLeaves.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">All leave requests are caught up.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingLeaves.map((leave) => (
                    <li key={leave.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{leave.employeeName}</p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {leave.leaveType} · {leave.startDate} to {leave.endDate} ({leave.totalDays}d)
                        </p>
                      </div>
                      {canReviewLeaves && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleQuickLeaveReview(leave.id, true)}
                            aria-label={`Approve leave for ${leave.employeeName}`}
                            className="rounded-md bg-emerald-50 p-1.5 text-green-600 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickLeaveReview(leave.id, false)}
                            aria-label={`Reject leave for ${leave.employeeName}`}
                            className="rounded-md bg-rose-50 p-1.5 text-red-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Low-Stock Alerts */}
            <Card
              title="Low-Stock Inventory Alerts"
              subtitle="Products at or below reorder threshold"
              action={
                <Link to="/inventory" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                  Inventory <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {lowStock.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">All SKUs are above reorder levels.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lowStock.slice(0, 5).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                          <p className="text-slate-500">SKU: {item.sku}</p>
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                        {item.stockQuantity} / {item.reorderLevel} {item.unitOfMeasure}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Recent Transactions */}
            {canViewFinance && (
              <Card
                title="Recent Financial Transactions"
                subtitle="Latest posted income & expense ledger items"
                action={
                  <Link to="/finance/payments" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    Ledger <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
              >
                {recentTransactions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">No ledger transactions recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentTransactions.map((tx) => (
                      <li key={tx.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{tx.description || tx.category}</p>
                          <p className="text-slate-500">{tx.transactionDate} · {tx.category}</p>
                        </div>
                        <span
                          className={`font-semibold tabular-nums ${
                            tx.entryType === 'INCOME' ? 'text-green-600 dark:text-emerald-400' : 'text-red-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.entryType === 'INCOME' ? '+' : '-'}{formatCurrency(tx.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            {/* Recent Activities */}
            <Card
              title={isAdmin ? 'Recent Audit Activity' : 'Recent Activity Feed'}
              subtitle={isAdmin ? 'Immutable platform action log' : 'Recent notifications across modules'}
              action={
                <Link
                  to={isAdmin ? '/audit-logs' : '/notifications'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
                >
                  View All <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {recentActivities.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">No recent system activity recorded.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentActivities.map((act) => (
                    <li key={act.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {isAdmin ? act.action : act.title}
                        </p>
                        <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                          {isAdmin
                            ? `${act.actorUsername || 'system'} · ${act.details || act.entityType}`
                            : act.message}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                        {formatTimestamp(act.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      {/* Employee Self-Service Dashboard */}
      {!canViewAnalytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500">Employee ID</p>
              <p className="mt-2 text-lg font-bold text-navy-900 dark:text-white">
                {selfData.profile?.employeeCode || 'Unlinked'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {selfData.profile?.departmentName || 'Contact HR to link profile'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500">Pending Leaves</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {pendingLeaves.length}
              </p>
              <Link to="/leaves" className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline">
                Manage requests
              </Link>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500">Latest Net Salary</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {selfData.payroll[0] ? formatCurrency(selfData.payroll[0].netSalary) : '—'}
              </p>
              <Link to="/payroll" className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline">
                View payslips
              </Link>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500">Active Projects</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {projects.length}
              </p>
              <Link to="/projects" className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline">
                Open task board
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="My Recent Attendance" action={<Link to="/attendance" className="text-xs font-semibold text-brand-600">Open Attendance</Link>}>
              {selfData.attendance.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No attendance records yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {selfData.attendance.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2.5">
                      <span className="font-medium text-slate-900 dark:text-white">{a.workDate}</span>
                      <StatusBadge label={a.status} variant={statusToVariant(a.status)} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Recent Notifications" action={<Link to="/notifications" className="text-xs font-semibold text-brand-600">Inbox</Link>}>
              {recentActivities.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No notifications yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {recentActivities.map((n) => (
                    <li key={n.id} className="py-2.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                      <p className="text-slate-500">{n.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* System Infrastructure Diagnostics Footer Card */}
      {health && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
              <Activity className="h-3.5 w-3.5 text-brand-600" />
              {health.service} ({health.version})
            </span>
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-slate-400" />
              {health.database?.product} {health.database?.version} · Profile: {(health.activeProfiles || []).join(', ') || 'default'}
            </span>
          </div>
          <span className="text-slate-400">Checked {formatTimestamp(health.checkedAt)}</span>
        </div>
      )}
    </div>
  );
}
