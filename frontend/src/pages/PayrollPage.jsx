import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Eye, Play, Plus, Trash2 } from 'lucide-react';
import { employeeApi } from '../api/employeeApi';
import { payrollApi } from '../api/payrollApi';
import BrandLogo from '../components/common/BrandLogo';
import Card from '../components/common/Card';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatTimestamp, statusToVariant } from '../utils/formatters';

export default function PayrollPage() {
  const { user, hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canProcess = hasAnyRole('ADMIN', 'HR', 'FINANCE');
  const canMarkPaid = hasAnyRole('ADMIN', 'FINANCE');

  const [tab, setTab] = useState('history');
  const [employees, setEmployees] = useState([]);
  const [payrollData, setPayrollData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const now = new Date();
  const [processModalOpen, setProcessModalOpen] = useState(false);
  const [processForm, setProcessForm] = useState({
    employeeId: '',
    payYear: String(now.getFullYear()),
    payMonth: String(now.getMonth() + 1),
  });

  const [compEmpId, setCompEmpId] = useState('');
  const [components, setComponents] = useState([]);
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [compForm, setCompForm] = useState({
    employeeId: '',
    componentName: '',
    componentType: 'ALLOWANCE',
    amount: '',
    percentage: false,
  });

  const [previewPayslip, setPreviewPayslip] = useState(null);
  const [confirmComp, setConfirmComp] = useState(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!canProcess) return;
    employeeApi
      .searchEmployees({ page: 0, size: 100 })
      .then((res) => {
        const items = res.data?.items || [];
        setEmployees(items);
        if (!user?.employeeId && items.length > 0) {
          setCompEmpId((prev) => prev || String(items[0].id));
        }
      })
      .catch(() => {});
  }, [canProcess, user?.employeeId]);

  const loadPayroll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await payrollApi.searchPayroll({
        status: statusFilter || undefined,
        page,
        size: 10,
      });
      setPayrollData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  const loadComponents = useCallback(
    async (overrideEmpId) => {
      const targetId = overrideEmpId !== undefined ? overrideEmpId : compEmpId;
      if (!user?.employeeId && !targetId) {
        setComponents([]);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const res = await payrollApi.listComponents(targetId ? Number(targetId) : undefined);
        setComponents(res.data || []);
      } catch (err) {
        setComponents([]);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [compEmpId, user?.employeeId]
  );

  useEffect(() => {
    if (tab === 'history') loadPayroll();
    else loadComponents();
  }, [tab, loadPayroll, loadComponents]);

  const overviewStats = useMemo(() => {
    const rows = payrollData.items || [];
    const totalNet = rows.reduce((s, r) => s + Number(r.netSalary || 0), 0);
    const totalTaxDed = rows.reduce((s, r) => s + Number(r.totalDeductions || 0) + Number(r.taxAmount || 0), 0);
    const paidCount = rows.filter((r) => r.status === 'PAID').length;
    return { count: rows.length, totalNet, totalTaxDed, paidCount };
  }, [payrollData.items]);

  const handleProcessPayroll = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await payrollApi.processPayroll({
        employeeId: processForm.employeeId ? Number(processForm.employeeId) : null,
        payYear: Number(processForm.payYear),
        payMonth: Number(processForm.payMonth),
      });
      setProcessModalOpen(false);
      showToast(`Processed payroll for ${res.data?.length || 0} employee(s).`);
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      loadPayroll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkPaid = async (id) => {
    setError('');
    try {
      await payrollApi.markPaid(id);
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      showToast('Payroll record marked as PAID.');
      loadPayroll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadPayslip = async (id) => {
    setError('');
    try {
      await payrollApi.downloadPayslip(id);
      showToast(`Downloaded payslip-${id}.pdf.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateComponent = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await payrollApi.createComponent({
        employeeId: Number(compForm.employeeId),
        componentName: compForm.componentName.trim(),
        componentType: compForm.componentType,
        amount: Number(compForm.amount),
        percentage: compForm.percentage,
        active: true,
      });
      const targetEmpId = compForm.employeeId;
      setCompModalOpen(false);
      setCompEmpId(targetEmpId);
      setCompForm({ employeeId: '', componentName: '', componentType: 'ALLOWANCE', amount: '', percentage: false });
      showToast('Salary component saved.');
      if (tab === 'components') loadComponents(targetEmpId);
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmDeactivateComponent = async () => {
    if (!confirmComp) return;
    setConfirming(true);
    setError('');
    try {
      await payrollApi.deactivateComponent(confirmComp.id);
      showToast(`Deactivated ${confirmComp.componentName}.`, 'info');
      setConfirmComp(null);
      loadComponents();
    } catch (err) {
      setError(err.message);
      setConfirmComp(null);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Payroll Management"
        description="Configure salary structures, process monthly disbursements, preview payslips, and export official PDFs."
        actions={
          canProcess && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setCompForm((f) => ({ ...f, employeeId: employees[0]?.id ? String(employees[0].id) : '' }));
                  setCompModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" /> Add Salary Component
              </button>
              <button
                type="button"
                onClick={() => setProcessModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <Play className="h-3.5 w-3.5" /> Process Monthly Payroll
              </button>
            </div>
          )
        }
      />

      {/* Salary Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Page Records</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{overviewStats.count}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Net Disbursement (Shown)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-navy-900 dark:text-white">{formatCurrency(overviewStats.totalNet)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Deductions & Tax (Shown)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600">{formatCurrency(overviewStats.totalTaxDed)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Disbursed Runs</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-green-600">{overviewStats.paidCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'history', label: 'Payroll History' },
          { id: 'components', label: 'Salary Breakdown Components' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(0);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-navy-900 text-white dark:bg-brand-600' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'history' && (
        <div className="space-y-4">
          <SearchFilterBar>
            <select
              id="payroll-status-filter"
              name="payrollStatus"
              aria-label="Filter payroll by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Payroll Statuses</option>
              <option value="PROCESSED">PROCESSED</option>
              <option value="PAID">PAID</option>
            </select>
          </SearchFilterBar>

          <DataTable
            compact
            columns={[
              {
                key: 'employeeName',
                label: 'Employee',
                render: (r) => (
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{r.employeeName}</div>
                    <div className="text-[11px] text-slate-500">{r.employeeCode} · {r.departmentName}</div>
                  </div>
                ),
              },
              { key: 'period', label: 'Period', render: (r) => `${r.payYear}-${String(r.payMonth).padStart(2, '0')}` },
              { key: 'basicSalary', label: 'Basic', align: 'right', render: (r) => formatCurrency(r.basicSalary) },
              { key: 'totalAllowances', label: 'Allow.', align: 'right', render: (r) => formatCurrency(r.totalAllowances) },
              { key: 'totalDeductions', label: 'Deduct.', align: 'right', render: (r) => formatCurrency(r.totalDeductions) },
              { key: 'taxAmount', label: 'Tax', align: 'right', render: (r) => formatCurrency(r.taxAmount) },
              { key: 'netSalary', label: 'Net Pay', align: 'right', render: (r) => <strong>{formatCurrency(r.netSalary)}</strong> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Preview payslip for ${r.employeeName}`}
                      onClick={() => setPreviewPayslip(r)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      aria-label={`Download payslip PDF for ${r.employeeName}`}
                      onClick={() => handleDownloadPayslip(r.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                    {canMarkPaid && r.status === 'PROCESSED' && (
                      <button
                        type="button"
                        aria-label={`Mark payroll paid for ${r.employeeName}`}
                        onClick={() => handleMarkPaid(r.id)}
                        className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-xs font-medium text-green-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Pay
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
            rows={payrollData.items}
            loading={loading}
            page={payrollData.page}
            totalPages={payrollData.totalPages}
            totalElements={payrollData.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === 'components' && (
        <div className="space-y-4">
          {canProcess && (
            <Card>
              <div className="flex flex-wrap items-end gap-3">
                <SelectField label="Employee" value={compEmpId} onChange={(e) => setCompEmpId(e.target.value)} className="min-w-[260px]">
                  <option value="">My Linked Profile</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
                  ))}
                </SelectField>
                <button type="button" onClick={() => loadComponents()} className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">
                  Load Structure
                </button>
              </div>
            </Card>
          )}
          <DataTable
            columns={[
              { key: 'employeeName', label: 'Employee' },
              { key: 'componentName', label: 'Component' },
              {
                key: 'componentType',
                label: 'Type',
                render: (r) => <StatusBadge label={r.componentType} variant={r.componentType === 'ALLOWANCE' ? 'success' : 'warning'} />,
              },
              { key: 'amount', label: 'Value', align: 'right', render: (r) => (r.percentage ? `${r.amount}%` : formatCurrency(r.amount)) },
              ...(canProcess
                ? [
                    {
                      key: 'actions',
                      label: 'Actions',
                      render: (r) => (
                        <button type="button" aria-label={`Deactivate ${r.componentName}`} onClick={() => setConfirmComp(r)} className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ),
                    },
                  ]
                : []),
            ]}
            rows={components}
            loading={loading}
          />
        </div>
      )}

      {/* Payslip Statement Preview Modal */}
      <Modal
        isOpen={Boolean(previewPayslip)}
        onClose={() => setPreviewPayslip(null)}
        title="Salary Payslip Statement"
        subtitle={previewPayslip ? `Pay Period ${previewPayslip.payYear}-${String(previewPayslip.payMonth).padStart(2, '0')}` : ''}
        size="md"
      >
        {previewPayslip && (
          <div className="space-y-5">
            <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <BrandLogo size="sm" />
              <StatusBadge label={previewPayslip.status} variant={statusToVariant(previewPayslip.status)} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Employee</p>
                <p className="font-semibold text-slate-900 dark:text-white">{previewPayslip.employeeName}</p>
                <p className="font-mono text-[11px] text-slate-500">{previewPayslip.employeeCode}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-500">Department & Attendance</p>
                <p className="font-semibold text-slate-900 dark:text-white">{previewPayslip.departmentName}</p>
                <p className="tabular-nums text-slate-500">
                  {previewPayslip.presentDays} / {previewPayslip.workingDays} working days
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-600 dark:text-slate-300">Basic Salary</span>
                <span className="font-medium tabular-nums text-slate-900 dark:text-white">{formatCurrency(previewPayslip.basicSalary)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-600 dark:text-slate-300">Total Allowances</span>
                <span className="font-medium tabular-nums text-green-600">+{formatCurrency(previewPayslip.totalAllowances)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-600 dark:text-slate-300">Deductions</span>
                <span className="font-medium tabular-nums text-red-600">-{formatCurrency(previewPayslip.totalDeductions)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-600 dark:text-slate-300">Income Tax Withholding</span>
                <span className="font-medium tabular-nums text-red-600">-{formatCurrency(previewPayslip.taxAmount)}</span>
              </div>
              <div className="flex justify-between bg-slate-50 px-4 py-3 font-bold dark:bg-slate-800/50">
                <span className="text-slate-900 dark:text-white">Net Take-Home Pay</span>
                <span className="text-base tabular-nums text-navy-900 dark:text-white">{formatCurrency(previewPayslip.netSalary)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Processed {formatTimestamp(previewPayslip.processedAt)}</span>
              <button
                type="button"
                onClick={() => handleDownloadPayslip(previewPayslip.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-brand-600"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF Payslip
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={processModalOpen} onClose={() => setProcessModalOpen(false)} title="Process Monthly Payroll" size="sm">
        <form onSubmit={handleProcessPayroll} className="space-y-4">
          <SelectField label="Employee (leave blank for all active)" value={processForm.employeeId} onChange={(e) => setProcessForm({ ...processForm, employeeId: e.target.value })}>
            <option value="">All Active Employees (Batch)</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
            ))}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Year" type="number" required value={processForm.payYear} onChange={(e) => setProcessForm({ ...processForm, payYear: e.target.value })} />
            <TextField label="Month" type="number" min="1" max="12" required value={processForm.payMonth} onChange={(e) => setProcessForm({ ...processForm, payMonth: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setProcessModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Run Payroll</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={compModalOpen} onClose={() => setCompModalOpen(false)} title="Add Salary Component" size="md">
        <form onSubmit={handleCreateComponent} className="space-y-4">
          <SelectField label="Employee" required value={compForm.employeeId} onChange={(e) => setCompForm({ ...compForm, employeeId: e.target.value })}>
            <option value="">Select employee</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
            ))}
          </SelectField>
          <TextField label="Component Name" required placeholder="HRA / Medical / Income Tax" value={compForm.componentName} onChange={(e) => setCompForm({ ...compForm, componentName: e.target.value })} />
          <SelectField
            label="Type"
            value={compForm.componentType}
            onChange={(e) => setCompForm({ ...compForm, componentType: e.target.value })}
            options={[
              { value: 'ALLOWANCE', label: 'ALLOWANCE' },
              { value: 'DEDUCTION', label: 'DEDUCTION' },
              { value: 'TAX', label: 'TAX' },
            ]}
          />
          <TextField label={compForm.percentage ? 'Percentage (%)' : 'Flat Amount ($)'} type="number" step="0.01" min="0" required value={compForm.amount} onChange={(e) => setCompForm({ ...compForm, amount: e.target.value })} />
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={compForm.percentage} onChange={(e) => setCompForm({ ...compForm, percentage: e.target.checked })} />
            Calculate as percentage of basic salary
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCompModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Component</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmComp)}
        onClose={() => setConfirmComp(null)}
        onConfirm={confirmDeactivateComponent}
        title="Deactivate Salary Component"
        message={confirmComp ? `Deactivate "${confirmComp.componentName}" for ${confirmComp.employeeName}?` : ''}
        confirmLabel="Deactivate"
        loading={confirming}
      />
    </div>
  );
}
