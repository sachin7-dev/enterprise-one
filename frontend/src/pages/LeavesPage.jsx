import { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, Check, X } from 'lucide-react';
import { attendanceApi } from '../api/attendanceApi';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { statusToVariant } from '../utils/formatters';

const LEAVE_FILTERS = [
  { value: '', label: 'All Requests' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function LeavesPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canReview = hasAnyRole('ADMIN', 'HR', 'MANAGER');

  const [leavesData, setLeavesData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'ANNUAL', startDate: '', endDate: '', reason: '' });
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await attendanceApi.searchLeaves({
        status: statusFilter || undefined,
        page,
        size: 12,
      });
      setLeavesData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const submitLeave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await attendanceApi.applyLeave(leaveForm);
      setApplyOpen(false);
      setLeaveForm({ leaveType: 'ANNUAL', startDate: '', endDate: '', reason: '' });
      showToast('Leave application submitted.');
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      loadLeaves();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReview = async (id, approved) => {
    setError('');
    try {
      await attendanceApi.reviewLeave(id, {
        approved,
        reviewerComment: approved ? 'Approved' : 'Rejected',
      });
      showToast(approved ? 'Leave request approved.' : 'Leave request rejected.', approved ? 'success' : 'info');
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      loadLeaves();
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmLeaveCancellation = async () => {
    if (!confirmCancel) return;
    setConfirming(true);
    setError('');
    try {
      await attendanceApi.cancelLeave(confirmCancel.id);
      showToast('Leave request cancelled.', 'info');
      setConfirmCancel(null);
      loadLeaves();
    } catch (err) {
      setError(err.message);
      setConfirmCancel(null);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Leave Management"
        description="Submit leave requests, track coverage balances, and review pending employee approvals."
        actions={
          <button
            type="button"
            onClick={() => setApplyOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <CalendarPlus className="h-4 w-4" /> Apply for Leave
          </button>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {LEAVE_FILTERS.map((f) => (
          <button
            key={f.value || 'ALL'}
            type="button"
            onClick={() => {
              setStatusFilter(f.value);
              setPage(0);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              statusFilter === f.value
                ? 'bg-navy-900 text-white dark:bg-brand-600'
                : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} />}

      <DataTable
        columns={[
          { key: 'employeeName', label: 'Employee' },
          { key: 'leaveType', label: 'Leave Type' },
          { key: 'startDate', label: 'Start Date' },
          { key: 'endDate', label: 'End Date' },
          { key: 'totalDays', label: 'Days', align: 'right' },
          { key: 'reason', label: 'Reason', cellClassName: 'max-w-[240px] truncate' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) =>
              r.status === 'PENDING' ? (
                <div className="flex items-center gap-1.5">
                  {canReview && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReview(r.id, true)}
                        title="Approve"
                        aria-label={`Approve leave for ${r.employeeName}`}
                        className="rounded bg-emerald-50 p-1.5 text-green-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(r.id, false)}
                        title="Reject"
                        aria-label={`Reject leave for ${r.employeeName}`}
                        className="rounded bg-rose-50 p-1.5 text-red-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(r)}
                    className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                  >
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

      <Modal isOpen={applyOpen} onClose={() => setApplyOpen(false)} title="Apply for Leave" size="md">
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
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Start Date" type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
            <TextField label="End Date" type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
          </div>
          <TextareaField label="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setApplyOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Submit Leave</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        onConfirm={confirmLeaveCancellation}
        title="Cancel Leave Request"
        message={confirmCancel ? `Cancel pending ${confirmCancel.leaveType} leave (${confirmCancel.startDate} to ${confirmCancel.endDate})?` : ''}
        confirmLabel="Cancel Leave"
        loading={confirming}
      />
    </div>
  );
}
