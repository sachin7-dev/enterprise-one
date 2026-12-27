import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  LogIn,
  LogOut,
  Table2,
} from 'lucide-react';
import { attendanceApi } from '../api/attendanceApi';
import { employeeApi } from '../api/employeeApi';
import Card from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatTimestamp, statusToVariant } from '../utils/formatters';

const CALENDAR_BADGE_TONE = {
  PRESENT: 'bg-emerald-50 text-green-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
  HALF_DAY: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
  ABSENT: 'bg-rose-50 text-red-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
  ON_LEAVE: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-600/20 dark:text-brand-200 dark:border-brand-700/40',
  HOLIDAY: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export default function AttendancePage() {
  const { user, hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canReview = hasAnyRole('ADMIN', 'HR', 'MANAGER');
  const canManualRecord = hasAnyRole('ADMIN', 'HR');

  const now = new Date();
  const [tab, setTab] = useState('daily');
  const [employees, setEmployees] = useState([]);
  const [attData, setAttData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [calendarRows, setCalendarRows] = useState([]);
  const [calMonth, setCalMonth] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const [summary, setSummary] = useState(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    workDate: new Date().toISOString().slice(0, 10),
    status: 'PRESENT',
    workedHours: '8.00',
    notes: '',
  });

  const [summaryParams, setSummaryParams] = useState({
    employeeId: '',
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1),
  });

  useEffect(() => {
    if (!canReview) return;
    employeeApi
      .searchEmployees({ page: 0, size: 100 })
      .then((res) => {
        const items = res.data?.items || [];
        setEmployees(items);
        if (!user?.employeeId && items.length > 0) {
          setSummaryParams((prev) => (prev.employeeId ? prev : { ...prev, employeeId: String(items[0].id) }));
        }
      })
      .catch(() => {});
  }, [canReview, user?.employeeId]);

  const loadDailyAttendance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await attendanceApi.searchAttendance({
        employeeId: employeeFilter || undefined,
        status: statusFilter || undefined,
        page,
        size: 10,
      });
      setAttData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [employeeFilter, statusFilter, page]);

  const loadCalendarAttendance = useCallback(async () => {
    setLoading(true);
    setError('');
    const monthStr = String(calMonth.month).padStart(2, '0');
    const lastDay = new Date(calMonth.year, calMonth.month, 0).getDate();
    const startDate = `${calMonth.year}-${monthStr}-01`;
    const endDate = `${calMonth.year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
    try {
      const res = await attendanceApi.searchAttendance({
        employeeId: employeeFilter || undefined,
        startDate,
        endDate,
        page: 0,
        size: 200,
      });
      setCalendarRows(res.data?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [calMonth, employeeFilter]);

  const loadSummary = useCallback(async () => {
    if (!user?.employeeId && !summaryParams.employeeId) {
      setSummary(null);
      return;
    }
    try {
      const res = await attendanceApi.monthlySummary({
        employeeId: summaryParams.employeeId || undefined,
        year: Number(summaryParams.year),
        month: Number(summaryParams.month),
      });
      setSummary(res.data);
    } catch (err) {
      setSummary(null);
      setError(err.message);
    }
  }, [summaryParams, user?.employeeId]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (tab === 'daily') loadDailyAttendance();
    else if (tab === 'calendar') loadCalendarAttendance();
  }, [tab, loadDailyAttendance, loadCalendarAttendance]);

  const handleCheckIn = async () => {
    setError('');
    try {
      await attendanceApi.checkIn({});
      showToast('Checked in for today.');
      loadDailyAttendance();
      loadSummary();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheckOut = async () => {
    setError('');
    try {
      await attendanceApi.checkOut({});
      showToast('Checked out and calculated worked hours.');
      loadDailyAttendance();
      loadSummary();
    } catch (err) {
      setError(err.message);
    }
  };

  const submitManualAttendance = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await attendanceApi.recordManual({
        ...manualForm,
        employeeId: Number(manualForm.employeeId),
        workedHours: Number(manualForm.workedHours || 0),
      });
      setManualModalOpen(false);
      showToast('Attendance entry recorded.');
      loadDailyAttendance();
      if (tab === 'calendar') loadCalendarAttendance();
      loadSummary();
    } catch (err) {
      setError(err.message);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDow = new Date(calMonth.year, calMonth.month - 1, 1).getDay();
    const totalDays = new Date(calMonth.year, calMonth.month, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDow; i += 1) cells.push(null);
    for (let day = 1; day <= totalDays; day += 1) {
      const dateStr = `${calMonth.year}-${String(calMonth.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const records = calendarRows.filter((r) => r.workDate === dateStr);
      cells.push({ day, dateStr, records });
    }
    return cells;
  }, [calMonth, calendarRows]);

  const stepMonth = (delta) => {
    setCalMonth((prev) => {
      const d = new Date(prev.year, prev.month - 1 + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Attendance Management"
        description="Track daily check-ins, monitor monthly attendance calendars, and compute worked hours."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCheckIn}
              className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-700"
            >
              <LogIn className="h-3.5 w-3.5" /> Check In
            </button>
            <button
              type="button"
              onClick={handleCheckOut}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-brand-600"
            >
              <LogOut className="h-3.5 w-3.5" /> Check Out
            </button>
            {canManualRecord && (
              <button
                type="button"
                onClick={() => {
                  setManualForm((f) => ({ ...f, employeeId: employees[0]?.id ? String(employees[0].id) : '' }));
                  setManualModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Clock className="h-3.5 w-3.5" /> Manual Entry
              </button>
            )}
          </div>
        }
      />

      {/* Attendance Overview Stats */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: 'Present Days', value: summary.presentDays, tone: 'text-green-600 dark:text-emerald-400' },
            { label: 'Half Days', value: summary.halfDays, tone: 'text-amber-600 dark:text-amber-400' },
            { label: 'Absent Days', value: summary.absentDays, tone: 'text-red-600 dark:text-rose-400' },
            { label: 'Leave Days', value: summary.leaveDays, tone: 'text-brand-600 dark:text-brand-300' },
            { label: 'Total Hours', value: summary.totalWorkedHours, tone: 'text-slate-900 dark:text-white' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* View Switch Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'daily', label: 'Daily Attendance Table', icon: Table2 },
          { id: 'calendar', label: 'Attendance Calendar', icon: CalendarIcon },
          { id: 'summary', label: 'Monthly Statistics', icon: Clock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(0);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                tab === t.id ? 'bg-navy-900 text-white dark:bg-brand-600' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'daily' && (
        <div className="space-y-4">
          <SearchFilterBar>
            {canReview && (
              <select
                id="att-emp-filter"
                name="employeeId"
                aria-label="Filter attendance by employee"
                value={employeeFilter}
                onChange={(e) => {
                  setEmployeeFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All Accessible Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
                ))}
              </select>
            )}
            <select
              id="att-status-filter"
              name="status"
              aria-label="Filter attendance by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">PRESENT</option>
              <option value="ABSENT">ABSENT</option>
              <option value="HALF_DAY">HALF_DAY</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
              <option value="HOLIDAY">HOLIDAY</option>
            </select>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'employeeCode', label: 'Emp ID', render: (r) => <span className="font-mono text-xs">{r.employeeCode}</span> },
              { key: 'employeeName', label: 'Employee' },
              { key: 'workDate', label: 'Date' },
              { key: 'checkInTime', label: 'Check In', render: (r) => formatTimestamp(r.checkInTime) },
              { key: 'checkOutTime', label: 'Check Out', render: (r) => formatTimestamp(r.checkOutTime) },
              { key: 'workedHours', label: 'Hours', align: 'right' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
            ]}
            rows={attData.items}
            loading={loading}
            page={attData.page}
            totalPages={attData.totalPages}
            totalElements={attData.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === 'calendar' && (
        <Card
          title={`${new Date(calMonth.year, calMonth.month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })}`}
          subtitle="Live daily attendance matrix populated from attendance logs"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {canReview && (
                <select
                  aria-label="Filter calendar by employee"
                  value={employeeFilter}
                  onChange={(e) => setEmployeeFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
                  ))}
                </select>
              )}
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-2">
            {calendarCells.map((cell, idx) =>
              cell === null ? (
                <div key={`empty-${idx}`} className="min-h-[82px] rounded-lg bg-slate-50/50 dark:bg-slate-900/30" />
              ) : (
                <div
                  key={cell.dateStr}
                  className="min-h-[82px] rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950"
                >
                  <p className="text-right text-[11px] font-semibold tabular-nums text-slate-500">{cell.day}</p>
                  <div className="mt-1 space-y-1">
                    {cell.records.slice(0, 2).map((rec) => (
                      <div
                        key={rec.id}
                        title={`${rec.employeeName}: ${rec.status}`}
                        className={`truncate rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          CALENDAR_BADGE_TONE[rec.status] || CALENDAR_BADGE_TONE.HOLIDAY
                        }`}
                      >
                        {rec.employeeName.split(' ')[0]} · {rec.status}
                      </div>
                    ))}
                    {cell.records.length > 2 && (
                      <p className="text-[10px] font-medium text-slate-400">
                        +{cell.records.length - 2} more
                      </p>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </Card>
      )}

      {tab === 'summary' && (
        <div className="space-y-4">
          <Card>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {canReview && (
                <SelectField
                  label="Employee"
                  value={summaryParams.employeeId}
                  onChange={(e) => setSummaryParams({ ...summaryParams, employeeId: e.target.value })}
                >
                  <option value="">My Linked Profile</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
                  ))}
                </SelectField>
              )}
              <TextField label="Year" type="number" value={summaryParams.year} onChange={(e) => setSummaryParams({ ...summaryParams, year: e.target.value })} />
              <TextField label="Month" type="number" min="1" max="12" value={summaryParams.month} onChange={(e) => setSummaryParams({ ...summaryParams, month: e.target.value })} />
              <div className="flex items-end">
                <button type="button" onClick={loadSummary} className="w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                  Calculate Summary
                </button>
              </div>
            </div>
          </Card>

          {summary && (
            <Card title={`${summary.employeeName} (${summary.employeeCode})`} subtitle={`Period ${summary.year}-${String(summary.month).padStart(2, '0')}`}>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Working Days', value: summary.workingDays },
                  { label: 'Present Days', value: summary.presentDays },
                  { label: 'Half Days', value: summary.halfDays },
                  { label: 'Absent Days', value: summary.absentDays },
                  { label: 'Leave Days', value: summary.leaveDays },
                  { label: 'Worked Hours', value: summary.totalWorkedHours },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <p className="text-xs text-slate-500">{stat.label}</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">{stat.value}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <Modal isOpen={manualModalOpen} onClose={() => setManualModalOpen(false)} title="Record Manual Attendance" size="md">
        <form onSubmit={submitManualAttendance} className="space-y-4">
          <SelectField label="Employee" required value={manualForm.employeeId} onChange={(e) => setManualForm({ ...manualForm, employeeId: e.target.value })}>
            <option value="">Select employee</option>
            {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>)}
          </SelectField>
          <TextField label="Work Date" type="date" required value={manualForm.workDate} onChange={(e) => setManualForm({ ...manualForm, workDate: e.target.value })} />
          <SelectField
            label="Status"
            value={manualForm.status}
            onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
            options={[
              { value: 'PRESENT', label: 'PRESENT' },
              { value: 'ABSENT', label: 'ABSENT' },
              { value: 'HALF_DAY', label: 'HALF_DAY' },
              { value: 'ON_LEAVE', label: 'ON_LEAVE' },
              { value: 'HOLIDAY', label: 'HOLIDAY' },
            ]}
          />
          <TextField label="Worked Hours" type="number" step="0.25" min="0" value={manualForm.workedHours} onChange={(e) => setManualForm({ ...manualForm, workedHours: e.target.value })} />
          <TextareaField label="Notes" value={manualForm.notes} onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setManualModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Record</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
