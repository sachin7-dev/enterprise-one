import { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CalendarRange,
  Kanban,
  ListTodo,
  Pencil,
  Plus,
  Table2,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { employeeApi } from '../api/employeeApi';
import { projectApi } from '../api/projectApi';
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
import { formatCurrency, statusToVariant } from '../utils/formatters';

const KANBAN_COLUMNS = [
  { id: 'TODO', label: 'To Do', dot: 'bg-slate-400' },
  { id: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-brand-600' },
  { id: 'IN_REVIEW', label: 'In Review', dot: 'bg-amber-500' },
  { id: 'DONE', label: 'Done', dot: 'bg-green-600' },
];

export default function ProjectsPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManage = hasAnyRole('ADMIN', 'MANAGER');

  const [viewMode, setViewMode] = useState('list');
  const [projectsData, setProjectsData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [employees, setEmployees] = useState([]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState({
    name: '',
    description: '',
    clientName: '',
    managerEmployeeId: '',
    startDate: new Date().toISOString().slice(0, 10),
    deadline: '',
    status: 'IN_PROGRESS',
    budget: '0.00',
  });

  const [selectedBoardProjectId, setSelectedBoardProjectId] = useState('');
  const [boardTasks, setBoardTasks] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [memberForm, setMemberForm] = useState({ employeeId: '', projectRole: 'Developer' });
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigneeEmployeeId: '',
    priority: 'MEDIUM',
    dueDate: '',
  });
  const [confirmProject, setConfirmProject] = useState(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!canManage) return;
    employeeApi
      .searchEmployees({ page: 0, size: 100 })
      .then((res) => setEmployees(res.data?.items || []))
      .catch(() => {});
  }, [canManage]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectApi.searchProjects({
        query: debouncedQuery.trim() || undefined,
        status: statusFilter || undefined,
        page,
        size: 12,
      });
      setProjectsData(res.data);
      const firstId = res.data?.items?.[0]?.id;
      if (firstId) {
        setSelectedBoardProjectId((prev) => prev || String(firstId));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, statusFilter, page]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const loadBoardTasks = useCallback(async (projectId) => {
    if (!projectId) {
      setBoardTasks([]);
      return;
    }
    try {
      const res = await projectApi.listTasks(projectId);
      setBoardTasks(res.data || []);
    } catch {
      setBoardTasks([]);
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'kanban' && selectedBoardProjectId) {
      loadBoardTasks(selectedBoardProjectId);
    }
  }, [viewMode, selectedBoardProjectId, loadBoardTasks]);

  const openWorkspace = async (project) => {
    setActiveProject(project);
    setError('');
    try {
      const [memRes, taskRes] = await Promise.all([
        projectApi.listMembers(project.id),
        projectApi.listTasks(project.id),
      ]);
      setMembers(memRes.data || []);
      setTasks(taskRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const refreshWorkspace = async (projectId) => {
    const [projRes, memRes, taskRes] = await Promise.all([
      projectApi.getProject(projectId),
      projectApi.listMembers(projectId),
      projectApi.listTasks(projectId),
    ]);
    setActiveProject(projRes.data);
    setMembers(memRes.data || []);
    setTasks(taskRes.data || []);
    loadProjects();
    if (String(projectId) === String(selectedBoardProjectId)) {
      setBoardTasks(taskRes.data || []);
    }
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
        showToast('Project updated.');
      } else {
        await projectApi.createProject(payload);
        showToast('Project created.');
      }
      setProjectModalOpen(false);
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
      showToast(`Deleted project ${confirmProject.name}.`, 'info');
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
      showToast('Member assigned to project.');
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
      showToast('Task added.');
      await refreshWorkspace(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const changeTaskStatus = async (projectId, taskId, status) => {
    setError('');
    try {
      await projectApi.updateTaskStatus(projectId, taskId, status);
      showToast(`Task moved to ${status}.`);
      if (activeProject && activeProject.id === projectId) {
        await refreshWorkspace(projectId);
      } else {
        await Promise.all([loadBoardTasks(projectId), loadProjects()]);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const triggerReminders = async () => {
    setError('');
    try {
      const res = await projectApi.triggerDeadlineReminders(3);
      showToast(`Processed ${res.data?.remindersSent || 0} deadline reminder(s).`, 'info');
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Projects & Task Execution"
        description="Plan initiatives, coordinate cross-functional teams, manage Kanban boards, and track schedules."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              {[
                { id: 'list', label: 'Overview', icon: Table2 },
                { id: 'kanban', label: 'Kanban Board', icon: Kanban },
                { id: 'timeline', label: 'Timeline', icon: CalendarRange },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      viewMode === m.id ? 'bg-navy-900 text-white dark:bg-brand-600' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {m.label}
                  </button>
                );
              })}
            </div>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={triggerReminders}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <BellRing className="h-3.5 w-3.5" /> Deadlines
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-3.5 w-3.5" /> New Project
                </button>
              </>
            )}
          </div>
        }
      />

      {error && <ErrorAlert message={error} />}

      {viewMode === 'list' && (
        <>
          <SearchFilterBar
            searchValue={query}
            onSearchChange={(val) => {
              setQuery(val);
              setPage(0);
            }}
            searchPlaceholder="Search project code, name, or client..."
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
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
              { key: 'projectCode', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold">{r.projectCode}</span> },
              { key: 'name', label: 'Project' },
              { key: 'clientName', label: 'Client' },
              { key: 'managerName', label: 'Manager' },
              { key: 'deadline', label: 'Deadline' },
              { key: 'budget', label: 'Budget', align: 'right', render: (r) => formatCurrency(r.budget) },
              {
                key: 'progressPercent',
                label: 'Progress',
                render: (r) => (
                  <div className="flex w-28 items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full bg-brand-600" style={{ width: `${r.progressPercent}%` }} />
                    </div>
                    <span className="text-xs font-semibold tabular-nums">{r.progressPercent}%</span>
                  </div>
                ),
              },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openWorkspace(r)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                    >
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
        </>
      )}

      {viewMode === 'kanban' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label htmlFor="kanban-project" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Active Project Board:
                </label>
                <select
                  id="kanban-project"
                  value={selectedBoardProjectId}
                  onChange={(e) => setSelectedBoardProjectId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {projectsData.items.map((p) => (
                    <option key={p.id} value={p.id}>{p.projectCode} — {p.name} ({p.progressPercent}%)</option>
                  ))}
                </select>
              </div>
              {selectedBoardProjectId && (
                <button
                  type="button"
                  onClick={() => {
                    const proj = projectsData.items.find((p) => String(p.id) === String(selectedBoardProjectId));
                    if (proj) openWorkspace(proj);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-brand-600"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Task / Team
                </button>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {KANBAN_COLUMNS.map((col) => {
              const colTasks = boardTasks.filter((t) => t.status === col.id);
              return (
                <div
                  key={col.id}
                  className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {col.label}
                      </h3>
                    </div>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 shadow-card dark:bg-slate-800 dark:text-slate-300">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colTasks.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-[11px] text-slate-400 dark:border-slate-800">
                        No tasks in {col.label}
                      </div>
                    ) : (
                      colTasks.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-950"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.title}</p>
                            <StatusBadge label={t.priority} variant={t.priority === 'HIGH' ? 'danger' : t.priority === 'MEDIUM' ? 'warning' : 'neutral'} />
                          </div>
                          {t.description && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">{t.description}</p>
                          )}
                          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                            <span className="truncate text-slate-500">{t.assigneeName || 'Unassigned'}</span>
                            <select
                              aria-label={`Move task ${t.title}`}
                              value={t.status}
                              onChange={(e) => changeTaskStatus(Number(selectedBoardProjectId), t.id, e.target.value)}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            >
                              {KANBAN_COLUMNS.map((c) => (
                                <option key={c.id} value={c.id}>{c.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'timeline' && (
        <Card title="Project Schedule & Progress Timeline" subtitle="Ordered across start dates and deadlines">
          {projectsData.items.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No projects scheduled.</p>
          ) : (
            <div className="space-y-4">
              {projectsData.items.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-300">{p.projectCode}</span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{p.name}</h4>
                        <StatusBadge label={p.status} variant={statusToVariant(p.status)} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Start: {p.startDate} · Deadline: {p.deadline || 'Open'} · Manager: {p.managerName || 'Unassigned'}
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-navy-900 dark:text-white">{p.progressPercent}%</span>
                  </div>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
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
      )}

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

      {/* Project Workspace Modal */}
      <Modal
        isOpen={Boolean(activeProject)}
        onClose={() => setActiveProject(null)}
        title={activeProject ? `${activeProject.projectCode} — ${activeProject.name}` : ''}
        subtitle={activeProject ? `Completion: ${activeProject.progressPercent}% | Budget: ${formatCurrency(activeProject.budget)}` : ''}
        size="xl"
      >
        <div className="space-y-6">
          <div>
            <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Assigned Team ({members.length})</h4>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <div key={m.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <span className="font-medium">{m.employeeName}</span>
                  <span className="text-slate-400">({m.projectRole})</span>
                  {canManage && (
                    <button type="button" onClick={() => removeMember(m.employeeId)} aria-label={`Remove ${m.employeeName}`} className="text-red-500 hover:text-red-700">×</button>
                  )}
                </div>
              ))}
            </div>
            {canManage && (
              <form onSubmit={assignMember} className="mt-3 flex flex-wrap gap-2">
                <select
                  required
                  aria-label="Employee to assign"
                  value={memberForm.employeeId}
                  onChange={(e) => setMemberForm({ ...memberForm, employeeId: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Assign employee...</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} — {e.fullName}</option>)}
                </select>
                <input
                  required
                  aria-label="Project role"
                  value={memberForm.projectRole}
                  onChange={(e) => setMemberForm({ ...memberForm, projectRole: e.target.value })}
                  placeholder="Role (e.g. Tech Lead)"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white">
                  <UserPlus className="h-3.5 w-3.5" /> Assign
                </button>
              </form>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Tasks ({tasks.length})</h4>
            {canManage && (
              <form onSubmit={createTask} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
                <input
                  required
                  placeholder="New task title..."
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <select
                  aria-label="Task assignee"
                  value={taskForm.assigneeEmployeeId}
                  onChange={(e) => setTaskForm({ ...taskForm, assigneeEmployeeId: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Assignee...</option>
                  {members.map((m) => <option key={m.employeeId} value={m.employeeId}>{m.employeeName}</option>)}
                </select>
                <select
                  aria-label="Task priority"
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                </select>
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
                    onChange={(e) => changeTaskStatus(activeProject.id, t.id, e.target.value)}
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
