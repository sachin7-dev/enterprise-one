import { useCallback, useEffect, useState } from 'react';
import { BellRing, ListTodo, Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import { employeeApi } from '../api/employeeApi';
import { projectApi } from '../api/projectApi';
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

export default function ProjectsPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManage = hasAnyRole('ADMIN', 'MANAGER');
  const [confirmProject, setConfirmProject] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [projectsData, setProjectsData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [employees, setEmployees] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState({
    name: '', description: '', clientName: '', managerEmployeeId: '',
    startDate: new Date().toISOString().slice(0, 10), deadline: '',
    status: 'IN_PROGRESS', budget: '0.00',
  });

  const [activeProject, setActiveProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [memberForm, setMemberForm] = useState({ employeeId: '', projectRole: 'Developer' });
  const [taskForm, setTaskForm] = useState({
    title: '', description: '', assigneeEmployeeId: '', priority: 'MEDIUM', dueDate: '',
  });

  useEffect(() => {
    if (!canManage) return;
    employeeApi.searchEmployees({ page: 0, size: 100 })
      .then((res) => setEmployees(res.data?.items || []))
      .catch(() => {});
  }, [canManage]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectApi.searchProjects({
        query: query.trim() || undefined,
        status: statusFilter || undefined,
        page,
        size: 10,
      });
      setProjectsData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, page]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const openWorkspace = async (project) => {
    setError('');
    setActiveProject(project);
    try {
      const [mRes, tRes] = await Promise.all([
        projectApi.listMembers(project.id),
        projectApi.listTasks(project.id),
      ]);
      setMembers(mRes.data || []);
      setTasks(tRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const refreshWorkspace = async (projectId) => {
    const [pRes, mRes, tRes] = await Promise.all([
      projectApi.getProject(projectId),
      projectApi.listMembers(projectId),
      projectApi.listTasks(projectId),
    ]);
    setActiveProject(pRes.data);
    setMembers(mRes.data || []);
    setTasks(tRes.data || []);
    loadProjects();
  };

  const saveProject = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        name: projectForm.name.trim(),
        description: projectForm.description || null,
        clientName: projectForm.clientName || null,
        managerEmployeeId: projectForm.managerEmployeeId ? Number(projectForm.managerEmployeeId) : null,
        startDate: projectForm.startDate,
        deadline: projectForm.deadline || null,
        status: projectForm.status,
        budget: Number(projectForm.budget || 0),
      };
      if (editingProject) {
        await projectApi.updateProject(editingProject.id, payload);
      } else {
        await projectApi.createProject(payload);
      }
      setProjectModalOpen(false);
      showToast(editingProject ? 'Project updated.' : 'Project created.');
      loadProjects();
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmDeleteProject = async () => {
    if (!confirmProject) return;
    setConfirming(true);
    setError('');
    try {
      await projectApi.deleteProject(confirmProject.id);
      showToast(`Deleted project ${confirmProject.name}.`);
      setConfirmProject(null);
      loadProjects();
    } catch (err) {
      setError(err.message);
      setConfirmProject(null);
    } finally {
      setConfirming(false);
    }
  };

  const assignMember = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    try {
      await projectApi.assignMember(activeProject.id, {
        employeeId: Number(memberForm.employeeId),
        projectRole: memberForm.projectRole.trim(),
      });
      setMemberForm({ employeeId: '', projectRole: 'Developer' });
      await refreshWorkspace(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const removeMember = async (employeeId) => {
    if (!activeProject) return;
    try {
      await projectApi.removeMember(activeProject.id, employeeId);
      await refreshWorkspace(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const createTask = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    try {
      await projectApi.createTask(activeProject.id, {
        title: taskForm.title.trim(),
        description: taskForm.description || null,
        assigneeEmployeeId: taskForm.assigneeEmployeeId ? Number(taskForm.assigneeEmployeeId) : null,
        priority: taskForm.priority,
        status: 'TODO',
        dueDate: taskForm.dueDate || null,
      });
      setTaskForm({ title: '', description: '', assigneeEmployeeId: '', priority: 'MEDIUM', dueDate: '' });
      await refreshWorkspace(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const changeTaskStatus = async (taskId, status) => {
    if (!activeProject) return;
    setError('');
    try {
      await projectApi.updateTaskStatus(activeProject.id, taskId, status);
      await refreshWorkspace(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const triggerReminders = async () => {
    setError('');
    setNotice('');
    try {
      const res = await projectApi.triggerDeadlineReminders(3);
      setNotice(`Processed ${res.data?.remindersSent || 0} deadline reminder(s).`);
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Task Tracking"
        description="Assign teams, track milestone tasks, monitor deadlines, and calculate progress."
        actions={
          canManage && (
            <>
              <button type="button" onClick={triggerReminders} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <BellRing className="h-4 w-4" /> Check Deadlines
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingProject(null);
                  setProjectForm({
                    name: '', description: '', clientName: '', managerEmployeeId: '',
                    startDate: new Date().toISOString().slice(0, 10), deadline: '',
                    status: 'IN_PROGRESS', budget: '0.00',
                  });
                  setProjectModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> New Project
              </button>
            </>
          )
        }
      />

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </div>
      )}
      {error && <ErrorAlert message={error} />}

      <SearchFilterBar
        searchValue={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(0);
        }}
        searchPlaceholder="Search projects by code, name, or client..."
      >
        <select
          id="project-status-filter"
          name="projectStatus"
          aria-label="Filter projects by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="PLANNED">PLANNED</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="ON_HOLD">ON_HOLD</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </SearchFilterBar>

      <DataTable
        columns={[
          { key: 'projectCode', label: 'Code' },
          { key: 'name', label: 'Project Name' },
          { key: 'clientName', label: 'Client' },
          { key: 'deadline', label: 'Deadline' },
          { key: 'budget', label: 'Budget', render: (r) => formatCurrency(r.budget) },
          {
            key: 'progressPercent',
            label: 'Progress',
            render: (r) => (
              <div className="flex items-center gap-2">
                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div className="h-full bg-brand-600" style={{ width: `${r.progressPercent}%` }} />
                </div>
                <span className="text-xs font-semibold">{r.progressPercent}%</span>
              </div>
            ),
          },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => openWorkspace(r)} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700">
                  <ListTodo className="h-3.5 w-3.5" /> Tasks & Team
                </button>
                {canManage && (
                  <>
                    <button
                      type="button"
                      aria-label={`Edit project ${r.name}`}
                      onClick={() => {
                        setEditingProject(r);
                        setProjectForm({
                          name: r.name,
                          description: r.description || '',
                          clientName: r.clientName || '',
                          managerEmployeeId: r.managerEmployeeId ? String(r.managerEmployeeId) : '',
                          startDate: r.startDate,
                          deadline: r.deadline || '',
                          status: r.status,
                          budget: String(r.budget),
                        });
                        setProjectModalOpen(true);
                      }}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete project ${r.name}`}
                      onClick={() => setConfirmProject(r)}
                      className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            ),
          },
        ]}
        rows={projectsData.items}
        loading={loading}
        page={projectsData.page}
        totalPages={projectsData.totalPages}
        totalElements={projectsData.totalElements}
        onPageChange={setPage}
      />

      <Modal isOpen={projectModalOpen} onClose={() => setProjectModalOpen(false)} title={editingProject ? `Edit ${editingProject.projectCode}` : 'Create Project'}>
        <form onSubmit={saveProject} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Project Name" required value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} />
          <TextField label="Client Name" value={projectForm.clientName} onChange={(e) => setProjectForm({ ...projectForm, clientName: e.target.value })} />
          <TextField label="Start Date" type="date" required value={projectForm.startDate} onChange={(e) => setProjectForm({ ...projectForm, startDate: e.target.value })} />
          <TextField label="Deadline" type="date" value={projectForm.deadline} onChange={(e) => setProjectForm({ ...projectForm, deadline: e.target.value })} />
          <TextField label="Budget ($)" type="number" step="0.01" min="0" value={projectForm.budget} onChange={(e) => setProjectForm({ ...projectForm, budget: e.target.value })} />
          <SelectField label="Project Manager" value={projectForm.managerEmployeeId} onChange={(e) => setProjectForm({ ...projectForm, managerEmployeeId: e.target.value })}>
            <option value="">Unassigned</option>
            {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>)}
          </SelectField>
          <SelectField
            label="Status"
            value={projectForm.status}
            onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
            options={[
              { value: 'PLANNED', label: 'PLANNED' },
              { value: 'IN_PROGRESS', label: 'IN_PROGRESS' },
              { value: 'ON_HOLD', label: 'ON_HOLD' },
              { value: 'COMPLETED', label: 'COMPLETED' },
              { value: 'CANCELLED', label: 'CANCELLED' },
            ]}
          />
          <TextareaField label="Description" className="sm:col-span-2" value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setProjectModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Project</button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(activeProject)}
        onClose={() => setActiveProject(null)}
        title={`${activeProject?.projectCode}: ${activeProject?.name}`}
        subtitle={`Progress: ${activeProject?.progressPercent ?? 0}% | Status: ${activeProject?.status}`}
        size="xl"
      >
        <div className="space-y-6">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Assigned Team Members</h4>
            {canManage && (
              <form onSubmit={assignMember} className="mt-2 flex flex-wrap gap-2">
                <select
                  required
                  value={memberForm.employeeId}
                  onChange={(e) => setMemberForm({ ...memberForm, employeeId: e.target.value })}
                  className="min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select employee</option>
                  {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullName}</option>)}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Project Role"
                  value={memberForm.projectRole}
                  onChange={(e) => setMemberForm({ ...memberForm, projectRole: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white">
                  <UserPlus className="h-3.5 w-3.5" /> Assign
                </button>
              </form>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {members.length === 0 && <p className="text-xs text-slate-500">No members assigned yet.</p>}
              {members.map((m) => (
                <div key={m.id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <span><strong>{m.employeeName}</strong> ({m.projectRole})</span>
                  {canManage && (
                    <button type="button" onClick={() => removeMember(m.employeeId)} className="text-rose-500 hover:text-rose-700">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Tasks</h4>
            {canManage && (
              <form onSubmit={createTask} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-6">
                <input
                  type="text"
                  required
                  placeholder="Task title"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <select
                  value={taskForm.assigneeEmployeeId}
                  onChange={(e) => setTaskForm({ ...taskForm, assigneeEmployeeId: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.fullName}</option>)}
                </select>
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
                <input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white">
                  Add Task
                </button>
              </form>
            )}

            <div className="mt-3 space-y-2">
              {tasks.length === 0 && <p className="text-xs text-slate-500">No tasks created yet.</p>}
              {tasks.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      Priority: {t.priority} {t.assigneeName ? `| Assignee: ${t.assigneeName}` : ''} {t.dueDate ? `| Due: ${t.dueDate}` : ''}
                    </p>
                  </div>
                  <select
                    aria-label={`Status for task ${t.title}`}
                    value={t.status}
                    onChange={(e) => changeTaskStatus(t.id, e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="TODO">TODO</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="IN_REVIEW">IN_REVIEW</option>
                    <option value="DONE">DONE</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmProject)}
        onClose={() => setConfirmProject(null)}
        onConfirm={confirmDeleteProject}
        title="Delete Project"
        message={confirmProject ? `Delete project "${confirmProject.name}" (${confirmProject.projectCode}) and its tasks?` : ''}
        confirmLabel="Delete Project"
        loading={confirming}
      />
    </div>
  );
}
