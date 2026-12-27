import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CalendarCheck,
  DollarSign,
  Download,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { attendanceApi } from '../api/attendanceApi';
import { employeeApi } from '../api/employeeApi';
import { payrollApi } from '../api/payrollApi';
import Card from '../components/common/Card';
import ErrorAlert from '../components/common/ErrorAlert';
import LoadingSpinner from '../components/common/LoadingSpinner';
import StatusBadge from '../components/common/StatusBadge';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatTimestamp, statusToVariant } from '../utils/formatters';

export default function EmployeeDetailsPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [employee, setEmployee] = useState(null);
  const [summary, setSummary] = useState(null);
  const [components, setComponents] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    const now = new Date();
    try {
      const [empRes, sumRes, compRes, payRes, leaveRes] = await Promise.all([
        employeeApi.getEmployee(id),
        attendanceApi.monthlySummary({ employeeId: id, year: now.getFullYear(), month: now.getMonth() + 1 }).catch(() => null),
        payrollApi.listComponents(id).catch(() => null),
        payrollApi.searchPayroll({ employeeId: id, size: 6 }).catch(() => null),
        attendanceApi.searchLeaves({ employeeId: id, size: 5 }).catch(() => null),
      ]);
      setEmployee(empRes.data);
      setSummary(sumRes?.data || null);
      setComponents(compRes?.data || []);
      setPayrolls(payRes?.data?.items || []);
      setLeaves(leaveRes?.data?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handlePayslipDownload = async (payrollId) => {
    try {
      await payrollApi.downloadPayslip(payrollId);
      showToast(`Downloaded payslip-${payrollId}.pdf.`);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading employee dossier..." />;
  if (error) return <ErrorAlert title="Unable to load employee profile" message={error} />;
  if (!employee) return null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/employees"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Directory
        </Link>
        <StatusBadge label={employee.employmentStatus} variant={statusToVariant(employee.employmentStatus)} />
      </div>

      {/* Header Profile Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-xl font-bold uppercase text-white dark:bg-brand-600">
              {employee.firstName?.[0]}{employee.lastName?.[0]}
            </div>
            <div>
              <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-300">
                {employee.employeeCode}
              </span>
              <h2 className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-white">{employee.fullName}</h2>
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                <Building2 className="h-4 w-4 text-slate-400" />
                {employee.designationTitle} · {employee.departmentName}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Base Monthly Salary</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-navy-900 dark:text-white">
              {formatCurrency(employee.baseSalary)}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 text-xs dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Mail className="h-4 w-4 text-slate-400" />
            <span>{employee.workEmail}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>{employee.phone || 'Not provided'}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>Joined: {employee.joiningDate}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span className="truncate">{employee.address || 'No address on record'}</span>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Attendance Summary */}
        <Card title="Current Month Attendance" subtitle={summary ? `${summary.year}-${String(summary.month).padStart(2, '0')}` : 'Summary'} className="lg:col-span-5">
          {!summary ? (
            <p className="text-xs text-slate-500">No monthly summary available.</p>
          ) : (
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { label: 'Present', value: summary.presentDays, tone: 'text-green-600' },
                { label: 'Half Day', value: summary.halfDays, tone: 'text-amber-600' },
                { label: 'Absent', value: summary.absentDays, tone: 'text-red-600' },
                { label: 'Leave', value: summary.leaveDays, tone: 'text-brand-600' },
                { label: 'Working Days', value: summary.workingDays, tone: 'text-slate-900 dark:text-white' },
                { label: 'Hours', value: summary.totalWorkedHours, tone: 'text-slate-900 dark:text-white' },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <p className="text-[11px] text-slate-500">{s.label}</p>
                  <p className={`mt-1 text-lg font-bold tabular-nums ${s.tone}`}>{s.value}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Salary Structure */}
        <Card title="Salary Components" subtitle="Configured allowances, deductions & tax" className="lg:col-span-7">
          {components.length === 0 ? (
            <p className="text-xs text-slate-500">No custom salary components configured yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {components.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{c.componentName}</span>
                    <StatusBadge label={c.componentType} variant={c.componentType === 'ALLOWANCE' ? 'success' : 'warning'} />
                  </div>
                  <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {c.percentage ? `${c.amount}%` : formatCurrency(c.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Recent Payroll Runs */}
        <Card title="Recent Payroll Statements" className="lg:col-span-7">
          {payrolls.length === 0 ? (
            <p className="text-xs text-slate-500">No payroll records processed for this employee.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {payrolls.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold tabular-nums text-slate-900 dark:text-white">
                      {p.payYear}-{String(p.payMonth).padStart(2, '0')} · {formatCurrency(p.netSalary)}
                    </p>
                    <p className="text-slate-500">Processed {formatTimestamp(p.processedAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={p.status} variant={statusToVariant(p.status)} />
                    <button
                      type="button"
                      onClick={() => handlePayslipDownload(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Leave History */}
        <Card title="Recent Leave Requests" className="lg:col-span-5">
          {leaves.length === 0 ? (
            <p className="text-xs text-slate-500">No leave requests found.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {leaves.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{l.leaveType} ({l.totalDays}d)</p>
                    <p className="text-slate-500">{l.startDate} → {l.endDate}</p>
                  </div>
                  <StatusBadge label={l.status} variant={statusToVariant(l.status)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
