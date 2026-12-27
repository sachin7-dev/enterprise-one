import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Lock, LogOut, Moon, Pencil, Plus, Shield, Sun, Trash2, Unlock } from 'lucide-react';
import { authApi, userAdminApi } from '../api/authApi';
import Card from '../components/common/Card';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useOptionalTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatTimestamp } from '../utils/formatters';

const ALL_ROLES = ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_MANAGER', 'ROLE_EMPLOYEE', 'ROLE_FINANCE'];

export default function SecurityPage() {
  const { user, hasAnyRole, logout } = useAuth();
  const themeCtx = useOptionalTheme();
  const { showToast } = useToast();
  const isAdmin = hasAnyRole('ADMIN');
  const [confirmState, setConfirmState] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [tab, setTab] = useState('account');
  const [sessions, setSessions] = useState([]);
  const [usersData, setUsersData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [auditData, setAuditData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({ username: '', email: '', password: '', roles: ['ROLE_EMPLOYEE'] });

  const [roleTarget, setRoleTarget] = useState(null);
  const [editingRoles, setEditingRoles] = useState([]);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authApi.listSessions();
      setSessions(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await userAdminApi.listUsers({ page, size: 10 });
      setUsersData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, page]);

  const loadAuditLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await userAdminApi.listAuditLogs({ page, size: 15 });
      setAuditData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, page]);

  useEffect(() => {
    if (tab === 'account') loadSessions();
    else if (tab === 'users') loadUsers();
    else if (tab === 'audit') loadAuditLogs();
  }, [tab, loadSessions, loadUsers, loadAuditLogs]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    if (pwdForm.newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    try {
      await authApi.changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password changed successfully.');
      loadSessions();
    } catch (err) {
      setError(err.message);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmState?.action) return;
    setConfirming(true);
    setError('');
    try {
      await confirmState.action();
      if (confirmState.toast) showToast(confirmState.toast, 'info');
      setConfirmState(null);
    } catch (err) {
      setError(err.message);
      setConfirmState(null);
    } finally {
      setConfirming(false);
    }
  };

  const requestRevokeSession = (sessionRow) => {
    setConfirmState({
      title: 'Revoke Active Session',
      message: `Revoke refresh session #${sessionRow.id} (${sessionRow.ipAddress || 'unknown IP'})?`,
      confirmLabel: 'Revoke Session',
      toast: `Session #${sessionRow.id} revoked.`,
      action: async () => {
        await authApi.revokeSession(sessionRow.id);
        loadSessions();
      },
    });
  };

  const createUser = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await userAdminApi.createUser(userForm);
      setUserModalOpen(false);
      setUserForm({ username: '', email: '', password: '', roles: ['ROLE_EMPLOYEE'] });
      showToast('User account created.');
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const saveEditedRoles = async (e) => {
    e.preventDefault();
    if (!roleTarget) return;
    setError('');
    try {
      await userAdminApi.updateRoles(roleTarget.id, editingRoles);
      setRoleTarget(null);
      showToast('User roles updated.');
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleSelection = (list, role, setter) => {
    const exists = list.includes(role);
    const next = exists ? list.filter((r) => r !== role) : [...list, role];
    if (next.length > 0) setter(next);
  };

  const toggleUserStatus = async (u) => {
    setError('');
    const isCurrentlyActive = u.enabled && !u.accountLocked;
    if (isCurrentlyActive) {
      setConfirmState({
        title: 'Disable User Account',
        message: `Disable access for "${u.username}" (${u.email})? They will be blocked from signing in until re-enabled.`,
        confirmLabel: 'Disable User',
        toast: `Disabled user ${u.username}.`,
        action: async () => {
          await userAdminApi.updateStatus(u.id, { enabled: false, accountLocked: false });
          loadUsers();
        },
      });
      return;
    }
    try {
      await userAdminApi.updateStatus(u.id, {
        enabled: true,
        accountLocked: false,
      });
      showToast(`Unlocked/enabled user ${u.username}.`);
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security, Sessions & RBAC"
        description="Manage active JWT refresh sessions, update passwords, and govern users & audit trails."
        actions={
          <div className="flex gap-2">
            {tab === 'account' && (
              <button type="button" onClick={() => logout(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                <LogOut className="h-4 w-4" /> Logout All Sessions
              </button>
            )}
            {isAdmin && tab === 'users' && (
              <button type="button" onClick={() => setUserModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                <Plus className="h-4 w-4" /> Create User
              </button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button type="button" onClick={() => setTab('account')} className={`rounded-lg px-3.5 py-2 text-sm font-medium ${tab === 'account' ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'}`}>
          My Sessions & Password
        </button>
        {isAdmin && (
          <>
            <button type="button" onClick={() => { setTab('users'); setPage(0); }} className={`rounded-lg px-3.5 py-2 text-sm font-medium ${tab === 'users' ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'}`}>
              Users & Roles
            </button>
            <button type="button" onClick={() => { setTab('audit'); setPage(0); }} className={`rounded-lg px-3.5 py-2 text-sm font-medium ${tab === 'audit' ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'}`}>
              Audit Logs
            </button>
          </>
        )}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'account' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            {themeCtx && (
              <Card title="Workspace Appearance" subtitle="Choose light or dark theme preference for this browser">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => themeCtx.setTheme('light')}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                      themeCtx.theme === 'light'
                        ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-600/20 dark:text-brand-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Sun className="h-4 w-4" /> Light Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => themeCtx.setTheme('dark')}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                      themeCtx.theme === 'dark'
                        ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-600/20 dark:text-brand-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Moon className="h-4 w-4" /> Dark Mode
                  </button>
                </div>
              </Card>
            )}
            <Card title="Change Password" subtitle="Revokes other active refresh sessions on update">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={user?.username || ''}
                  readOnly
                  hidden
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <TextField label="Current Password" type="password" required autoComplete="current-password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} />
                <TextField label="New Password" type="password" required autoComplete="new-password" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} />
                <TextField label="Confirm New Password" type="password" required autoComplete="new-password" value={pwdForm.confirmPassword} onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })} />
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                  <KeyRound className="h-4 w-4" /> Update Password
                </button>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card title="Active Sessions" subtitle="Authenticated refresh tokens bound to your account">
              <DataTable
                compact
                columns={[
                  { key: 'deviceInfo', label: 'Client', cellClassName: 'max-w-[140px] truncate' },
                  { key: 'ipAddress', label: 'IP' },
                  { key: 'expiresAt', label: 'Expires', cellClassName: 'whitespace-normal text-xs', render: (r) => formatTimestamp(r.expiresAt) },
                  {
                    key: 'actions',
                    label: 'Revoke',
                    render: (r) => (
                      <button type="button" aria-label={`Revoke session ${r.id}`} onClick={() => requestRevokeSession(r)} className="rounded p-1.5 text-rose-500 hover:bg-rose-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ),
                  },
                ]}
                rows={sessions}
                loading={loading}
                emptyMessage="No active sessions."
              />
            </Card>
          </div>
        </div>
      )}

      {tab === 'users' && isAdmin && (
        <DataTable
          columns={[
            { key: 'id', label: 'ID' },
            { key: 'username', label: 'Username' },
            { key: 'email', label: 'Email' },
            {
              key: 'roles',
              label: 'Roles',
              render: (r) => (
                <div className="flex flex-wrap gap-1">
                  {r.roles.map((role) => <StatusBadge key={role} label={role.replace('ROLE_', '')} variant="info" icon={Shield} />)}
                </div>
              ),
            },
            {
              key: 'enabled',
              label: 'Status',
              render: (r) => (
                <StatusBadge
                  label={r.accountLocked ? 'LOCKED' : r.enabled ? 'ACTIVE' : 'DISABLED'}
                  variant={r.accountLocked || !r.enabled ? 'danger' : 'success'}
                />
              ),
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRoleTarget(r);
                      setEditingRoles([...r.roles]);
                    }}
                    title="Edit Roles"
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                  >
                    <Pencil className="h-3 w-3" /> Roles
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleUserStatus(r)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                  >
                    {r.enabled && !r.accountLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    {r.enabled && !r.accountLocked ? 'Disable' : 'Unlock'}
                  </button>
                </div>
              ),
            },
          ]}
          rows={usersData.items}
          loading={loading}
          page={usersData.page}
          totalPages={usersData.totalPages}
          totalElements={usersData.totalElements}
          onPageChange={setPage}
        />
      )}

      {tab === 'audit' && isAdmin && (
        <DataTable
          columns={[
            { key: 'createdAt', label: 'Time', render: (r) => formatTimestamp(r.createdAt) },
            { key: 'actorUsername', label: 'Actor' },
            { key: 'action', label: 'Action' },
            { key: 'entityType', label: 'Entity' },
            { key: 'details', label: 'Details', cellClassName: 'max-w-md truncate' },
            { key: 'ipAddress', label: 'IP' },
          ]}
          rows={auditData.items}
          loading={loading}
          page={auditData.page}
          totalPages={auditData.totalPages}
          totalElements={auditData.totalElements}
          onPageChange={setPage}
        />
      )}

      <Modal isOpen={userModalOpen} onClose={() => setUserModalOpen(false)} title="Provision User Account" size="md">
        <form onSubmit={createUser} className="space-y-4">
          <TextField label="Username" required autoComplete="off" value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} />
          <TextField label="Email" type="email" required autoComplete="off" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          <TextField label="Password" type="password" required autoComplete="new-password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          <div>
            <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">Assign Roles</p>
            <div className="flex flex-wrap gap-2">
              {ALL_ROLES.map((role) => (
                <label key={role} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={userForm.roles.includes(role)}
                    onChange={() => toggleSelection(userForm.roles, role, (roles) => setUserForm({ ...userForm, roles }))}
                  />
                  {role.replace('ROLE_', '')}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUserModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Create User</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(roleTarget)} onClose={() => setRoleTarget(null)} title={`Edit Roles: ${roleTarget?.username}`} size="sm">
        <form onSubmit={saveEditedRoles} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {ALL_ROLES.map((role) => (
              <label key={role} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={editingRoles.includes(role)}
                  onChange={() => toggleSelection(editingRoles, role, setEditingRoles)}
                />
                {role.replace('ROLE_', '')}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRoleTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Roles</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={executeConfirmedAction}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        loading={confirming}
      />
    </div>
  );
}
