import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  LayoutGrid,
  Mail,
  Pencil,
  Phone,
  Plus,
  Table2,
  Trash2,
  UserMinus,
} from 'lucide-react';
import { employeeApi } from '../api/employeeApi';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatNumber, statusToVariant } from '../utils/formatters';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_LEAVE', label: 'On Leave' },
  { value: 'RESIGNED', label: 'Resigned' },
  { value: 'TERMINATED', label: 'Terminated' },
];

const SORT_OPTIONS = [
  { value: 'id:desc', label: 'Newest First' },
  { value: 'firstName:asc', label: 'Name (A → Z)' },
  { value: 'employeeCode:asc', label: 'Employee ID' },
  { value: 'joiningDate:desc', label: 'Recent Join Date' },
];

const EMPTY_EMP = {
  userId: '',
  departmentId: '',
  designationId: '',
  firstName: '',
  lastName: '',
  workEmail: '',
  phone: '',
  address: '',
  dateOfBirth: '',
  joiningDate: '',
  baseSalary: '',
  employmentStatus: 'ACTIVE',
};

export default function EmployeesPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManage = hasAnyRole('ADMIN', 'HR');

  const [viewMode, setViewMode] = useState('table');
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [employeesData, setEmployeesData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOption, setSortOption] = useState('id:desc');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP);

  const [resignTarget, setResignTarget] = useState(null);
  const [resignDate, setResignDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const loadReferenceData = useCallback(async () => {
    try {
      const [deptRes, desigRes] = await Promise.all([
        employeeApi.listDepartments(),
        employeeApi.listDesignations(),
      ]);
      setDepartments(deptRes.data || []);
      setDesignations(desigRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError('');
    const [sortBy, sortDir] = sortOption.split(':');
    try {
      const res = await employeeApi.searchEmployees({
        query: debouncedQuery.trim() || undefined,
        departmentId: deptFilter || undefined,
        status: statusFilter || undefined,
        sortBy,
        sortDir,
        page,
        size: 12,
      });
      setEmployeesData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, deptFilter, statusFilter, sortOption, page]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const openCreateEmployee = () => {
    setEditingEmp(null);
    setEmpForm({
      ...EMPTY_EMP,
      departmentId: departments[0]?.id ? String(departments[0].id) : '',
      designationId: designations[0]?.id ? String(designations[0].id) : '',
    });
    setEmpModalOpen(true);
  };

  const openEditEmployee = (emp) => {
    setEditingEmp(emp);
    setEmpForm({
      userId: emp.userId ? String(emp.userId) : '',
      departmentId: String(emp.departmentId),
      designationId: String(emp.designationId),
      firstName: emp.firstName,
      lastName: emp.lastName,
      workEmail: emp.workEmail,
      phone: emp.phone || '',
      address: emp.address || '',
      dateOfBirth: emp.dateOfBirth || '',
      joiningDate: emp.joiningDate || '',
      baseSalary: String(emp.baseSalary),
      employmentStatus: emp.employmentStatus,
    });
    setEmpModalOpen(true);
  };

  const saveEmployee = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        userId: empForm.userId ? Number(empForm.userId) : null,
        departmentId: Number(empForm.departmentId),
        designationId: Number(empForm.designationId),
        firstName: empForm.firstName.trim(),
        lastName: empForm.lastName.trim(),
        workEmail: empForm.workEmail.trim(),
        phone: empForm.phone.trim() || null,
        address: empForm.address.trim() || null,
        dateOfBirth: empForm.dateOfBirth || null,
        joiningDate: empForm.joiningDate,
        baseSalary: Number(empForm.baseSalary),
        employmentStatus: empForm.employmentStatus,
      };
      if (editingEmp) {
        await employeeApi.updateEmployee(editingEmp.id, payload);
        showToast(`Updated profile for ${payload.firstName} ${payload.lastName}.`);
      } else {
        await employeeApi.createEmployee(payload);
        showToast(`Created employee ${payload.firstName} ${payload.lastName}.`);
      }
      setEmpModalOpen(false);
      await loadEmployees();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitResignation = async (e) => {
    e.preventDefault();
    if (!resignTarget) return;
    setSaving(true);
    setError('');
    try {
      await employeeApi.resignEmployee(resignTarget.id, resignDate);
      setResignTarget(null);
      setResignDate('');
      showToast('Resignation recorded.');
      await loadEmployees();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmState) return;
    setConfirming(true);
    setError('');
    try {
      await employeeApi.deleteEmployee(confirmState.id);
      showToast(`Deleted employee ${confirmState.fullName}.`, 'info');
      setConfirmState(null);
      await loadEmployees();
    } catch (err) {
      setError(err.message);
      setConfirmState(null);
    } finally {
      setConfirming(false);
    }
  };

  const employeeColumns = [
    {
      key: 'employeeCode',
      label: 'Emp ID',
      render: (r) => (
        <Link to={`/employees/${r.id}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
          {r.employeeCode}
        </Link>
      ),
    },
    {
      key: 'fullName',
      label: 'Employee',
      render: (r) => (
        <Link to={`/employees/${r.id}`} className="flex items-center gap-2.5 group">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[10px] font-bold uppercase text-white dark:bg-brand-600">
            {r.firstName?.[0]}{r.lastName?.[0]}
          </span>
          <div>
            <p className="font-medium text-slate-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">
              {r.fullName}
            </p>
            <p className="text-[11px] text-slate-500">{r.workEmail}</p>
          </div>
        </Link>
      ),
    },
    { key: 'departmentName', label: 'Department' },
    { key: 'designationTitle', label: 'Role / Title' },
    { key: 'joiningDate', label: 'Joined' },
    { key: 'baseSalary', label: 'Base Salary', align: 'right', render: (r) => formatCurrency(r.baseSalary) },
    {
      key: 'employmentStatus',
      label: 'Status',
      render: (r) => <StatusBadge label={r.employmentStatus} variant={statusToVariant(r.employmentStatus)} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <Link
            to={`/employees/${r.id}`}
            aria-label={`View profile for ${r.fullName}`}
            title="View Profile Details"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
          >
            <Eye className="h-4 w-4" />
          </Link>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => openEditEmployee(r)}
                aria-label={`Edit employee ${r.fullName}`}
                title="Edit employee"
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
              >
                <Pencil className="h-4 w-4" />
              </button>
              {r.employmentStatus === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => {
                    setResignTarget(r);
                    setResignDate(new Date().toISOString().slice(0, 10));
                  }}
                  aria-label={`Record resignation for ${r.fullName}`}
                  title="Record resignation"
                  className="rounded p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-slate-800"
                >
                  <UserMinus className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmState(r)}
                aria-label={`Delete employee ${r.fullName}`}
                title="Delete employee"
                className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Employee Directory"
        description={`${formatNumber(employeesData.totalElements)} workforce profiles across ${departments.length} departments.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  viewMode === 'table' ? 'bg-navy-900 text-white dark:bg-brand-600' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Card grid view"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  viewMode === 'cards' ? 'bg-navy-900 text-white dark:bg-brand-600' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Cards
              </button>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={openCreateEmployee}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" />
                Add Employee
              </button>
            )}
          </div>
        }
      />

      {error && <ErrorAlert message={error} />}

      <SearchFilterBar
        searchValue={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(0);
        }}
        searchPlaceholder="Search by name, EMP ID, or email..."
      >
        <select
          id="emp-dept-filter"
          name="departmentId"
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>

        <select
          id="emp-status-filter"
          name="employmentStatus"
          aria-label="Filter by employment status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <select
          id="emp-sort-filter"
          name="sort"
          aria-label="Sort employees"
          value={sortOption}
          onChange={(e) => {
            setSortOption(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </SearchFilterBar>

      {viewMode === 'table' ? (
        <DataTable
          columns={employeeColumns}
          rows={employeesData.items}
          loading={loading}
          page={employeesData.page}
          totalPages={employeesData.totalPages}
          totalElements={employeesData.totalElements}
          onPageChange={setPage}
        />
      ) : (
        <div className="space-y-4">
          {loading && <LoadingSpinner label="Loading employee cards..." />}
          {!loading && employeesData.items.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No matching employees found.
            </div>
          )}
          {!loading && employeesData.items.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {employeesData.items.map((emp) => (
                <div
                  key={emp.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-elevated dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/employees/${emp.id}`} className="flex items-center gap-3 group">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-sm font-bold uppercase text-white dark:bg-brand-600">
                          {emp.firstName?.[0]}{emp.lastName?.[0]}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">
                            {emp.fullName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">{emp.employeeCode}</p>
                        </div>
                      </Link>
                      <StatusBadge label={emp.employmentStatus} variant={statusToVariant(emp.employmentStatus)} />
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {emp.designationTitle} · {emp.departmentName}
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-500">
                        <Mail className="h-3.5 w-3.5" /> {emp.workEmail}
                      </p>
                      {emp.phone && (
                        <p className="flex items-center gap-1.5 text-slate-500">
                          <Phone className="h-3.5 w-3.5" /> {emp.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(emp.baseSalary)} <span className="font-normal text-slate-400">/ mo</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <Link
                        to={`/employees/${emp.id}`}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        Profile
                      </Link>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openEditEmployee(emp)}
                          aria-label={`Edit employee ${emp.fullName}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Shared Pagination Controls */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs tabular-nums text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <span>
              Page <strong>{employeesData.page + 1}</strong> of <strong>{employeesData.totalPages || 1}</strong> ({formatNumber(employeesData.totalElements)} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 0 || loading}
                onClick={() => setPage(page - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= employeesData.totalPages || loading}
                onClick={() => setPage(page + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Modal */}
      <Modal
        isOpen={empModalOpen}
        onClose={() => setEmpModalOpen(false)}
        title={editingEmp ? `Edit ${editingEmp.employeeCode}` : 'Add New Employee'}
        subtitle="Employee ID is generated automatically upon creation."
      >
        <form onSubmit={saveEmployee} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="First Name" required value={empForm.firstName} onChange={(e) => setEmpForm({ ...empForm, firstName: e.target.value })} />
          <TextField label="Last Name" required value={empForm.lastName} onChange={(e) => setEmpForm({ ...empForm, lastName: e.target.value })} />
          <TextField label="Work Email" type="email" required value={empForm.workEmail} onChange={(e) => setEmpForm({ ...empForm, workEmail: e.target.value })} />
          <TextField label="Phone" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} />
          <SelectField label="Department" required value={empForm.departmentId} onChange={(e) => setEmpForm({ ...empForm, departmentId: e.target.value })}>
            <option value="">Select department</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </SelectField>
          <SelectField label="Designation" required value={empForm.designationId} onChange={(e) => setEmpForm({ ...empForm, designationId: e.target.value })}>
            <option value="">Select designation</option>
            {designations.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </SelectField>
          <TextField label="Date of Birth" type="date" value={empForm.dateOfBirth} onChange={(e) => setEmpForm({ ...empForm, dateOfBirth: e.target.value })} />
          <TextField label="Joining Date" type="date" required value={empForm.joiningDate} onChange={(e) => setEmpForm({ ...empForm, joiningDate: e.target.value })} />
          <TextField label="Base Monthly Salary ($)" type="number" min="0" step="0.01" required value={empForm.baseSalary} onChange={(e) => setEmpForm({ ...empForm, baseSalary: e.target.value })} />
          <TextField label="Linked User ID (optional)" type="number" value={empForm.userId} onChange={(e) => setEmpForm({ ...empForm, userId: e.target.value })} />
          <SelectField label="Employment Status" value={empForm.employmentStatus} onChange={(e) => setEmpForm({ ...empForm, employmentStatus: e.target.value })} options={STATUS_OPTIONS.filter((s) => s.value)} />
          <TextareaField label="Address" className="sm:col-span-2" value={empForm.address} onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setEmpModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resignation Modal */}
      <Modal
        isOpen={Boolean(resignTarget)}
        onClose={() => setResignTarget(null)}
        title="Record Resignation"
        subtitle={resignTarget ? `${resignTarget.employeeCode} — ${resignTarget.fullName}` : ''}
        size="sm"
      >
        <form onSubmit={submitResignation} className="space-y-4">
          <TextField label="Resignation Date" type="date" required value={resignDate} onChange={(e) => setResignDate(e.target.value)} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResignTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700">Confirm Resignation</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={confirmDelete}
        title="Delete Employee Record"
        message={confirmState ? `Permanently delete ${confirmState.fullName} (${confirmState.employeeCode})?` : ''}
        confirmLabel="Delete Employee"
        loading={confirming}
      />
    </div>
  );
}
