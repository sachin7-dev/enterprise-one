import { useCallback, useEffect, useState } from 'react';
import { Award, Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { employeeApi } from '../api/employeeApi';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function DepartmentsPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManage = hasAnyRole('ADMIN', 'HR');

  const [tab, setTab] = useState('departments');
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ code: '', name: '', description: '', managerEmployeeId: '', active: true });

  const [desigModalOpen, setDesigModalOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState(null);
  const [desigForm, setDesigForm] = useState({ code: '', title: '', gradeLevel: 1, description: '', active: true });

  const [confirmState, setConfirmState] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [deptRes, desigRes, empRes] = await Promise.all([
        employeeApi.listDepartments(),
        employeeApi.listDesignations(),
        employeeApi.searchEmployees({ page: 0, size: 100 }),
      ]);
      setDepartments(deptRes.data || []);
      setDesignations(desigRes.data || []);
      setEmployees(empRes.data?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
        showToast('Department updated.');
      } else {
        await employeeApi.createDepartment(payload);
        showToast('Department created.');
      }
      setDeptModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveDesignation = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...desigForm, gradeLevel: Number(desigForm.gradeLevel) };
      if (editingDesig) {
        await employeeApi.updateDesignation(editingDesig.id, payload);
        showToast('Designation updated.');
      } else {
        await employeeApi.createDesignation(payload);
        showToast('Designation created.');
      }
      setDesigModalOpen(false);
      await loadData();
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
      if (confirmState.type === 'department') {
        await employeeApi.deleteDepartment(confirmState.id);
        showToast(`Deleted department ${confirmState.label}.`, 'info');
      } else {
        await employeeApi.deleteDesignation(confirmState.id);
        showToast(`Deleted designation ${confirmState.label}.`, 'info');
      }
      setConfirmState(null);
      await loadData();
    } catch (err) {
      setError(err.message);
      setConfirmState(null);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Departments & Designations"
        description="Configure organizational hierarchy, department leadership, and job title grades."
        actions={
          canManage && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingDept(null);
                  setDeptForm({ code: '', name: '', description: '', managerEmployeeId: '', active: true });
                  setDeptModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> Add Department
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingDesig(null);
                  setDesigForm({ code: '', title: '', gradeLevel: 1, description: '', active: true });
                  setDesigModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Award className="h-4 w-4" /> Add Designation
              </button>
            </div>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Departments</span>
            <Building2 className="h-4 w-4 text-navy-900 dark:text-brand-300" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{departments.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Job Designations</span>
            <Award className="h-4 w-4 text-brand-600 dark:text-brand-300" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{designations.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Assigned Department Leads</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {departments.filter((d) => d.managerEmployeeId).length}
          </p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'departments', label: `Departments (${departments.length})` },
          { id: 'designations', label: `Designations (${designations.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-navy-900 text-white dark:bg-brand-600' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'departments' ? (
        <DataTable
          loading={loading}
          columns={[
            { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
            { key: 'name', label: 'Department Name' },
            { key: 'managerName', label: 'Manager' },
            { key: 'description', label: 'Description', cellClassName: 'max-w-xs truncate' },
            { key: 'active', label: 'Status', render: (r) => <StatusBadge label={r.active ? 'ACTIVE' : 'INACTIVE'} variant={r.active ? 'success' : 'neutral'} /> },
            ...(canManage
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <div className="flex gap-1">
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
                          onClick={() => setConfirmState({ type: 'department', id: r.id, label: r.name })}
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
      ) : (
        <DataTable
          loading={loading}
          columns={[
            { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
            { key: 'title', label: 'Designation Title' },
            { key: 'gradeLevel', label: 'Grade', align: 'right' },
            { key: 'description', label: 'Description', cellClassName: 'max-w-xs truncate' },
            { key: 'active', label: 'Status', render: (r) => <StatusBadge label={r.active ? 'ACTIVE' : 'INACTIVE'} variant={r.active ? 'success' : 'neutral'} /> },
            ...(canManage
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <div className="flex gap-1">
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
                          onClick={() => setConfirmState({ type: 'designation', id: r.id, label: r.title })}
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

      <Modal isOpen={deptModalOpen} onClose={() => setDeptModalOpen(false)} title={editingDept ? 'Edit Department' : 'Create Department'} size="md">
        <form onSubmit={saveDepartment} className="space-y-4">
          <TextField label="Code" required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="ENG" />
          <TextField label="Name" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} placeholder="Engineering" />
          <SelectField label="Department Manager (optional)" value={deptForm.managerEmployeeId} onChange={(e) => setDeptForm({ ...deptForm, managerEmployeeId: e.target.value })}>
            <option value="">Unassigned</option>
            {employees.map((emp) => (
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
        onConfirm={confirmDelete}
        title={confirmState?.type === 'department' ? 'Delete Department' : 'Delete Designation'}
        message={confirmState ? `Delete ${confirmState.type} "${confirmState.label}"?` : ''}
        confirmLabel="Delete"
        loading={confirming}
      />
    </div>
  );
}
