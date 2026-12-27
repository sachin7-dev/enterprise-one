import { useCallback, useEffect, useState } from 'react';
import { Building, Pencil, Plus, Trash2, UserMinus } from 'lucide-react';
import { employeeApi } from '../api/employeeApi';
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
import { formatCurrency, statusToVariant } from '../utils/formatters';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_LEAVE', label: 'On Leave' },
  { value: 'RESIGNED', label: 'Resigned' },
  { value: 'TERMINATED', label: 'Terminated' },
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
  const [confirmState, setConfirmState] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [tab, setTab] = useState('employees');
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [employeesData, setEmployeesData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ code: '', name: '', description: '', managerEmployeeId: '', active: true });

  const [desigModalOpen, setDesigModalOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState(null);
  const [desigForm, setDesigForm] = useState({ code: '', title: '', gradeLevel: 1, description: '', active: true });

  const [resignTarget, setResignTarget] = useState(null);
  const [resignDate, setResignDate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadReferenceData = useCallback(async () => {
    try {
      const [deptRes, desigRes, empListRes] = await Promise.all([
        employeeApi.listDepartments(),
        employeeApi.listDesignations(),
        employeeApi.searchEmployees({ page: 0, size: 100 }),
      ]);
      setDepartments(deptRes.data || []);
      setDesignations(desigRes.data || []);
      setAllEmployees(empListRes.data?.items || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await employeeApi.searchEmployees({
        query: debouncedQuery.trim() || undefined,
        departmentId: deptFilter || undefined,
        status: statusFilter || undefined,
        page,
        size: 10,
      });
      setEmployeesData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, deptFilter, statusFilter, page]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    if (tab === 'employees') {
      loadEmployees();
    }
  }, [tab, loadEmployees]);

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
      } else {
        await employeeApi.createEmployee(payload);
      }
      setEmpModalOpen(false);
      await Promise.all([loadEmployees(), loadReferenceData()]);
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
      await Promise.all([loadEmployees(), loadReferenceData()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmAction = async () => {
    if (!confirmState?.action) return;
    setConfirming(true);
    setError('');
    try {
      await confirmState.action();
      if (confirmState.toast) showToast(confirmState.toast);
      setConfirmState(null);
    } catch (err) {
      setError(err.message);
      setConfirmState(null);
    } finally {
      setConfirming(false);
    }
  };

  const requestDeleteEmployee = (emp) => {
    setConfirmState({
      title: 'Delete Employee Record',
      message: `Permanently delete employee ${emp.fullName} (${emp.employeeCode})? This cannot be undone.`,
      confirmLabel: 'Delete Employee',
      toast: `Deleted employee ${emp.fullName}.`,
      action: async () => {
        await employeeApi.deleteEmployee(emp.id);
        await Promise.all([loadEmployees(), loadReferenceData()]);
      },
    });
  };

  const saveDepartment = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        code: deptForm.code.trim(),
        name: deptForm.name.trim(),
        description: deptForm.description || null,
        managerEmployeeId: deptForm.managerEmployeeId ? Number(deptForm.managerEmployeeId) : null,
        active: deptForm.active,
      };
      if (editingDept) {
        await employeeApi.updateDepartment(editingDept.id, payload);
      } else {
        await employeeApi.createDepartment(payload);
      }
      setDeptModalOpen(false);
      showToast(editingDept ? 'Department updated.' : 'Department created.');
      await loadReferenceData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const requestDeleteDepartment = (dept) => {
    setConfirmState({
      title: 'Delete Department',
      message: `Delete department "${dept.name}" (${dept.code})?`,
      confirmLabel: 'Delete Department',
      toast: `Deleted department ${dept.name}.`,
      action: async () => {
        await employeeApi.deleteDepartment(dept.id);
        await loadReferenceData();
      },
    });
  };

  const saveDesignation = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...desigForm, gradeLevel: Number(desigForm.gradeLevel) };
      if (editingDesig) {
        await employeeApi.updateDesignation(editingDesig.id, payload);
      } else {
        await employeeApi.createDesignation(payload);
      }
      setDesigModalOpen(false);
      showToast(editingDesig ? 'Designation updated.' : 'Designation created.');
      await loadReferenceData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const requestDeleteDesignation = (desig) => {
    setConfirmState({
      title: 'Delete Designation',
      message: `Delete designation "${desig.title}" (${desig.code})?`,
      confirmLabel: 'Delete Designation',
      toast: `Deleted designation ${desig.title}.`,
      action: async () => {
        await employeeApi.deleteDesignation(desig.id);
        await loadReferenceData();
      },
    });
  };

  const employeeColumns = [
    { key: 'employeeCode', label: 'Emp ID' },
    { key: 'fullName', label: 'Name' },
    { key: 'workEmail', label: 'Work Email' },
    { key: 'departmentName', label: 'Department' },
    { key: 'designationTitle', label: 'Designation' },
    { key: 'baseSalary', label: 'Base Salary', align: 'right', render: (r) => formatCurrency(r.baseSalary) },
    {
      key: 'employmentStatus',
      label: 'Status',
      render: (r) => <StatusBadge label={r.employmentStatus} variant={statusToVariant(r.employmentStatus)} />,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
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
                  onClick={() => requestDeleteEmployee(r)}
                  aria-label={`Delete employee ${r.fullName}`}
                  title="Delete employee"
                  className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Organization"
        description="Manage employee profiles, departments, designations, and employment lifecycle."
        actions={
          canManage && (
            <>
              {tab === 'employees' && (
                <button
                  type="button"
                  onClick={openCreateEmployee}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Employee
                </button>
              )}
              {tab === 'departments' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDept(null);
                    setDeptForm({ code: '', name: '', description: '', managerEmployeeId: '', active: true });
                    setDeptModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  <Building className="h-4 w-4" />
                  Add Department
                </button>
              )}
              {tab === 'designations' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDesig(null);
                    setDesigForm({ code: '', title: '', gradeLevel: 1, description: '', active: true });
                    setDesigModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Designation
                </button>
              )}
            </>
          )
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'employees', label: 'Employees' },
          { id: 'departments', label: `Departments (${departments.length})` },
          { id: 'designations', label: `Designations (${designations.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(0);
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              tab === t.id
                ? 'bg-brand-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'employees' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={query}
            onSearchChange={(val) => {
              setQuery(val);
              setPage(0);
            }}
            searchPlaceholder="Search by name, code, or email..."
          >
            <select
              id="emp-department-filter"
              name="departmentId"
              aria-label="Filter employees by department"
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>

            <select
              id="emp-status-filter"
              name="employmentStatus"
              aria-label="Filter employees by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </SearchFilterBar>

          <DataTable
            columns={employeeColumns}
            rows={employeesData.items}
            loading={loading}
            page={employeesData.page}
            totalPages={employeesData.totalPages}
            totalElements={employeesData.totalElements}
            onPageChange={setPage}
            emptyMessage="No employees match the current filters."
          />
        </div>
      )}

      {tab === 'departments' && (
        <DataTable
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'name', label: 'Department Name' },
            { key: 'description', label: 'Description' },
            { key: 'managerName', label: 'Manager' },
            {
              key: 'active',
              label: 'Status',
              render: (r) => <StatusBadge label={r.active ? 'ACTIVE' : 'INACTIVE'} variant={r.active ? 'success' : 'neutral'} />,
            },
            ...(canManage
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit department ${r.name}`}
                          onClick={() => {
                            setEditingDept(r);
                            setDeptForm({
                              code: r.code,
                              name: r.name,
                              description: r.description || '',
                              managerEmployeeId: r.managerEmployeeId ? String(r.managerEmployeeId) : '',
                              active: r.active,
                            });
                            setDeptModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete department ${r.name}`}
                          onClick={() => requestDeleteDepartment(r)}
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
          rows={departments}
        />
      )}

      {tab === 'designations' && (
        <DataTable
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'title', label: 'Title' },
            { key: 'gradeLevel', label: 'Grade Level' },
            { key: 'description', label: 'Description' },
            {
              key: 'active',
              label: 'Status',
              render: (r) => <StatusBadge label={r.active ? 'ACTIVE' : 'INACTIVE'} variant={r.active ? 'success' : 'neutral'} />,
            },
            ...(canManage
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit designation ${r.title}`}
                          onClick={() => {
                            setEditingDesig(r);
                            setDesigForm({
                              code: r.code,
                              title: r.title,
                              gradeLevel: r.gradeLevel,
                              description: r.description || '',
                              active: r.active,
                            });
                            setDesigModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete designation ${r.title}`}
                          onClick={() => requestDeleteDesignation(r)}
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
          rows={designations}
        />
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
      <Modal isOpen={Boolean(resignTarget)} onClose={() => setResignTarget(null)} title="Record Resignation" size="sm">
        <form onSubmit={submitResignation} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Mark <strong>{resignTarget?.fullName}</strong> ({resignTarget?.employeeCode}) as resigned.
          </p>
          <TextField label="Resignation Date" type="date" required value={resignDate} onChange={(e) => setResignDate(e.target.value)} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResignTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700">Confirm Resignation</button>
          </div>
        </form>
      </Modal>

      {/* Department Modal */}
      <Modal isOpen={deptModalOpen} onClose={() => setDeptModalOpen(false)} title={editingDept ? 'Edit Department' : 'Create Department'} size="md">
        <form onSubmit={saveDepartment} className="space-y-4">
          <TextField label="Department Code" required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="ENG" />
          <TextField label="Department Name" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} placeholder="Engineering" />
          <SelectField label="Department Manager (optional)" value={deptForm.managerEmployeeId} onChange={(e) => setDeptForm({ ...deptForm, managerEmployeeId: e.target.value })}>
            <option value="">Unassigned</option>
            {allEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>
            ))}
          </SelectField>
          <TextareaField label="Description" value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeptModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">{saving ? 'Saving...' : 'Save Department'}</button>
          </div>
        </form>
      </Modal>

      {/* Designation Modal */}
      <Modal isOpen={desigModalOpen} onClose={() => setDesigModalOpen(false)} title={editingDesig ? 'Edit Designation' : 'Create Designation'} size="md">
        <form onSubmit={saveDesignation} className="space-y-4">
          <TextField label="Code" required value={desigForm.code} onChange={(e) => setDesigForm({ ...desigForm, code: e.target.value })} placeholder="SWE" />
          <TextField label="Title" required value={desigForm.title} onChange={(e) => setDesigForm({ ...desigForm, title: e.target.value })} placeholder="Software Engineer" />
          <TextField label="Grade Level" type="number" min="1" required value={desigForm.gradeLevel} onChange={(e) => setDesigForm({ ...desigForm, gradeLevel: e.target.value })} />
          <TextareaField label="Description" value={desigForm.description} onChange={(e) => setDesigForm({ ...desigForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDesigModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">{saving ? 'Saving...' : 'Save Designation'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={confirmAction}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        loading={confirming}
      />
    </div>
  );
}
