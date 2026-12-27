import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, KeyRound, Mail, Phone, Shield, UserCheck } from 'lucide-react';
import { authApi } from '../api/authApi';
import { employeeApi } from '../api/employeeApi';
import Card from '../components/common/Card';
import ErrorAlert from '../components/common/ErrorAlert';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatTimestamp, statusToVariant } from '../utils/formatters';

export default function ProfilePage() {
  const { user } = useAuth();
  const [account, setAccount] = useState(user);
  const [employee, setEmployee] = useState(null);
  const [sessionsCount, setSessionsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, empRes, sessRes] = await Promise.all([
        authApi.me(),
        employeeApi.getMyProfile().catch(() => null),
        authApi.listSessions().catch(() => null),
      ]);
      setAccount(meRes.data);
      setEmployee(empRes?.data || null);
      setSessionsCount((sessRes?.data || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="User Profile"
        description="Inspect your corporate identity, assigned RBAC roles, and linked employee dossier."
        actions={
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-brand-600"
          >
            <KeyRound className="h-3.5 w-3.5" /> Password & Sessions
          </Link>
        }
      />

      {error && <ErrorAlert message={error} />}
      {loading && <LoadingSpinner label="Loading user profile..." />}

      {!loading && account && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card title="Account Identity" className="lg:col-span-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-lg font-bold uppercase text-white dark:bg-brand-600">
                {(account.username || 'U').slice(0, 2)}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{account.username}</h3>
                <p className="text-xs text-slate-500">{account.email}</p>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div>
                <p className="mb-1.5 font-medium text-slate-500">Assigned Security Roles</p>
                <div className="flex flex-wrap gap-1.5">
                  {(account.roles || []).map((r) => (
                    <StatusBadge key={r} label={r.replace('ROLE_', '')} variant="info" icon={Shield} />
                  ))}
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Active Refresh Sessions</span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{sessionsCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Last Authenticated</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatTimestamp(account.lastLoginAt)}
                </span>
              </div>
            </div>
          </Card>

          <Card title="Linked Employee Record" className="lg:col-span-7">
            {!employee ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <UserCheck className="h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                  No linked employee directory record
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  System administration accounts can operate without an HR profile or be linked by HR under Employee Directory.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-brand-600">{employee.employeeCode}</span>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">{employee.fullName}</h4>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Building2 className="h-3.5 w-3.5" /> {employee.designationTitle} · {employee.departmentName}
                    </p>
                  </div>
                  <StatusBadge label={employee.employmentStatus} variant={statusToVariant(employee.employmentStatus)} />
                </div>

                <dl className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800 sm:grid-cols-2">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Mail className="h-3.5 w-3.5 text-slate-400" /> {employee.workEmail}
                  </div>
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Phone className="h-3.5 w-3.5 text-slate-400" /> {employee.phone || 'Not provided'}
                  </div>
                  <div>
                    <dt className="text-slate-400">Joining Date</dt>
                    <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{employee.joiningDate}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Base Monthly Salary</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(employee.baseSalary)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
