import { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, Check, Clock, LogIn, LogOut, X } from 'lucide-react';
import { attendanceApi } from '../api/attendanceApi';
import { employeeApi } from '../api/employeeApi';
import Card from '../components/common/Card';
import ConfirmDialog from '../components/common/ConfirmDialog';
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

export default function AttendancePage() {
  const { user, hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canReview = hasAnyRole('ADMIN', 'HR', 'MANAGER');
  const canManualRecord = hasAnyRole('ADMIN', 'HR');
  const [confirmLeave, setConfirmLeave] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [tab, setTab] = useState('attendance');
  const [employees, setEmployees] = useState([]);
  const [attData, setAttData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [leavesData, setLeavesData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [summary, setSummary] = useState(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'ANNUAL', startDate: '', endDate: '', reason: '' });

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    workDate: new Date().toISOString().slice(0, 10),
    status: 'PRESENT',
    workedHours: '8.00',
    notes: '',
  });

  const now = new Date();
  const [summaryParams, setSummaryParams] = useState({
    employeeId: '',
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1),
  });

  useEffect(() => {
    if (!canReview) return;
    employeeApi.searchEmployees({ page: 0, size: 100 })
      .then((res) => {
        const items = res.data?.items || [];
        setEmployees(items);
        if (!user?.employeeId && items.length > 0) {
          setSummaryParams((prev) => (prev.employeeId ? prev : { ...prev, employeeId: String(items[0].id) }));
        }
      })
      .catch(() => {});
  }, [canReview, user?.employeeId]);

  const loadAttendance = useCallback(async () => {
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

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await attendanceApi.searchLeaves({
        status: leaveStatusFilter || undefined,
        page,
        size: 10,
      });
      setLeavesData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [leaveStatusFilter, page]);

  const loadSummary = useCallback(async () => {
    if (!user?.employeeId && !summaryParams.employeeId) {
      setSummary(null);
      return;
    }
    setLoading(true);
    setError('');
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
    } finally {
      setLoading(false);
    }
  }, [summaryParams, user?.employeeId]);

  useEffect(() => {
    if (tab === 'attendance') loadAttendance();
    else if (tab === 'leaves') loadLeaves();
    else if (tab === 'summary') loadSummary();
  }, [tab, loadAttendance, loadLeaves, loadSummary]);

  const handleCheckIn = async () => {
    setError('');
    setNotice('');
    try {
      await attendanceApi.checkIn({});
      setNotice('Checked in for today.');
      loadAttendance();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheckOut = async () => {
    setError('');
    setNotice('');
    try {
      await attendanceApi.checkOut({});
      setNotice('Checked out and calculated hours worked.');
      loadAttendance();
    } catch (err) {
      setError(err.message);
    }
  };

  const submitLeave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await attendanceApi.applyLeave(leaveForm);
      setLeaveModalOpen(false);
      setLeaveForm({ leaveType: 'ANNUAL', startDate: '', endDate: '', reason: '' });
      setNotice('Leave application submitted.');
      if (tab === 'leaves') loadLeaves();
      else setTab('leaves');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReviewLeave = async (leaveId, approved) => {
    setError('');
    try {
      await attendanceApi.reviewLeave(leaveId, {
        approved,
        reviewerComment: approved ? 'Approved' : 'Rejected',
      });
      showToast(approved ? 'Leave request approved.' : 'Leave request rejected.', approved ? 'success' : 'info');
      loadLeaves();
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmCancelLeave = async () => {
    if (!confirmLeave) return;
    setConfirming(true);
    setError('');
    try {
      await attendanceApi.cancelLeave(confirmLeave.id);
      showToast('Leave request cancelled.', 'info');
      setConfirmLeave(null);
      loadLeaves();
    } catch (err) {
      setError(err.message);
      setConfirmLeave(null);
    } finally {
      setConfirming(false);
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
      loadAttendance();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Leaves"
        description="Track daily check-ins, check-outs, leave approvals, and monthly calculations."
        actions={
          <>
            <button type="button" onClick={handleCheckIn} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              <LogIn className="h-4 w-4" /> Check In
            </button>
            <button type="button" onClick={handleCheckOut} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-900 dark:bg-slate-700">
              <LogOut className="h-4 w-4" /> Check Out
            </button>
            <button type="button" onClick={() => setLeaveModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700">
              <CalendarPlus className="h-4 w-4" /> Apply Leave
            </button>
            {canManualRecord && (
              <button
                type="button"
                onClick={() => {
                  setManualForm((f) => ({ ...f, employeeId: employees[0]?.id ? String(employees[0].id) : '' }));
                  setManualModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Clock className="h-4 w-4" /> Manual Entry
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'attendance', label: 'Daily Attendance' },
          { id: 'leaves', label: 'Leave Requests' },
          { id: 'summary', label: 'Monthly Summary' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(0);
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              tab === t.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </div>
      )}
      {error && <ErrorAlert message={error} />}

      {tab === 'attendance' && (
        <div className="space-y-4">
          <SearchFilterBar>
            {canReview && (
              <select
                id="att-employee-filter"
                name="employeeId"
                aria-label="Filter attendance by employee"
                value={employeeFilter}
                onChange={(e) => {
                  setEmployeeFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All Employees</option>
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
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">PRESENT</option>
              <option value="HALF_DAY">HALF_DAY</option>
              <option value="ABSENT">ABSENT</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
              <option value="HOLIDAY">HOLIDAY</option>
            </select>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'workDate', label: 'Date' },
              { key: 'employeeCode', label: 'Emp ID' },
              { key: 'employeeName', label: 'Employee' },
              { key: 'checkInTime', label: 'Check In', render: (r) => formatTimestamp(r.checkInTime) },
              { key: 'checkOutTime', label: 'Check Out', render: (r) => formatTimestamp(r.checkOutTime) },
              { key: 'workedHours', label: 'Hours' },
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

      {tab === 'leaves' && (
        <div className="space-y-4">
          <SearchFilterBar>
            <select
              id="leave-status-filter"
              name="leaveStatus"
              aria-label="Filter leaves by status"
              value={leaveStatusFilter}
              onChange={(e) => {
                setLeaveStatusFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Leave Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'employeeName', label: 'Employee' },
              { key: 'leaveType', label: 'Type' },
              { key: 'startDate', label: 'From' },
              { key: 'endDate', label: 'To' },
              { key: 'totalDays', label: 'Days' },
              { key: 'reason', label: 'Reason', cellClassName: 'max-w-[220px] truncate' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) =>
                  r.status === 'PENDING' ? (
                    <div className="flex items-center gap-1.5">
                      {canReview && (
                        <>
                          <button type="button" onClick={() => handleReviewLeave(r.id, true)} title="Approve" className="rounded bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <Check className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => handleReviewLeave(r.id, false)} title="Reject" className="rounded bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300">
                            <X className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setConfirmLeave(r)} className="rounded border border-slate-200 px-2 py-1 text-xs hover:bg-slate-100 dark:border-slate-700">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    '—'
                  ),
              },
            ]}
            rows={leavesData.items}
            loading={loading}
            page={leavesData.page}
            totalPages={leavesData.totalPages}
            totalElements={leavesData.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === 'summary' && (
        <Card title="Monthly Attendance Summary" subtitle="Calculated from recorded daily logs and approved leaves">
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <TextField label="Year" type="number" value={summaryParams.year} onChange={(e) => setSummaryParams({ ...summaryParams, year: e.target.value })} />
            <TextField label="Month (1-12)" type="number" min="1" max="12" value={summaryParams.month} onChange={(e) => setSummaryParams({ ...summaryParams, month: e.target.value })} />
            {canReview && (
              <SelectField
                label="Employee"
                value={summaryParams.employeeId}
                onChange={(e) => setSummaryParams({ ...summaryParams, employeeId: e.target.value })}
              >
                <option value="">My Own Profile</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
                ))}
              </SelectField>
            )}
            <div className="flex items-end">
              <button type="button" onClick={loadSummary} className="w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                Calculate
              </button>
            </div>
          </div>

          {summary && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3.5 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500">Working Days</p>
                <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{summary.workingDays}</p>
              </div>
              <div className="rounded-lg bg-emerald-50 p-3.5 dark:bg-emerald-950/30">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">Present Days</p>
                <p className="mt-1 text-xl font-bold text-emerald-900 dark:text-emerald-100">{summary.presentDays}</p>
              </div>
              <div className="rounded-lg bg-amber-50 p-3.5 dark:bg-amber-950/30">
                <p className="text-xs text-amber-700 dark:text-amber-300">Leave / Half Days</p>
                <p className="mt-1 text-xl font-bold text-amber-900 dark:text-amber-100">{summary.leaveDays} / {summary.halfDays}</p>
              </div>
              <div className="rounded-lg bg-brand-50 p-3.5 dark:bg-brand-600/20">
                <p className="text-xs text-brand-700 dark:text-brand-100">Total Worked Hours</p>
                <p className="mt-1 text-xl font-bold text-brand-900 dark:text-white">{summary.totalWorkedHours}</p>
              </div>
            </div>
          )}
        </Card>
      )}

      <Modal isOpen={leaveModalOpen} onClose={() => setLeaveModalOpen(false)} title="Apply for Leave" size="md">
        <form onSubmit={submitLeave} className="space-y-4">
          <SelectField
            label="Leave Type"
            value={leaveForm.leaveType}
            onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
            options={[
              { value: 'ANNUAL', label: 'Annual Leave' },
              { value: 'SICK', label: 'Sick Leave' },
              { value: 'CASUAL', label: 'Casual Leave' },
              { value: 'UNPAID', label: 'Unpaid Leave' },
              { value: 'MATERNITY', label: 'Maternity Leave' },
              { value: 'PATERNITY', label: 'Paternity Leave' },
            ]}
          />
          <div className="grid grid-cols-2 gap-4">
            <TextField label="Start Date" type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
            <TextField label="End Date" type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
          </div>
          <TextareaField label="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLeaveModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Submit Request</button>
          </div>
        </form>
      </Modal>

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

      <ConfirmDialog
        isOpen={Boolean(confirmLeave)}
        onClose={() => setConfirmLeave(null)}
        onConfirm={confirmCancelLeave}
        title="Cancel Leave Request"
        message={confirmLeave ? `Cancel pending ${confirmLeave.leaveType} leave (${confirmLeave.startDate} to ${confirmLeave.endDate})?` : ''}
        confirmLabel="Cancel Leave"
        loading={confirming}
      />
    </div>
  );
}
