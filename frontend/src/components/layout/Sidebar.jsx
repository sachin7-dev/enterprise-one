import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarCheck,
  DollarSign,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const ERP_NAVIGATION = [
  { label: 'Overview', path: '/', icon: LayoutDashboard, roles: [] },
  { label: 'Employees & Org', path: '/employees', icon: Users, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'] },
  { label: 'Attendance & Leaves', path: '/attendance', icon: CalendarCheck, roles: [] },
  { label: 'Payroll', path: '/payroll', icon: DollarSign, roles: [] },
  { label: 'Inventory', path: '/inventory', icon: Package, roles: [] },
  { label: 'Projects & Tasks', path: '/projects', icon: FolderKanban, roles: [] },
  { label: 'Finance & Invoices', path: '/finance', icon: Briefcase, roles: ['ADMIN', 'FINANCE', 'MANAGER'] },
  { label: 'Analytics', path: '/analytics', icon: BarChart3, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'] },
  { label: 'Reports & Export', path: '/reports', icon: FileSpreadsheet, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'] },
  { label: 'Notifications', path: '/notifications', icon: Bell, roles: [] },
  { label: 'Security & Account', path: '/security', icon: ShieldCheck, roles: [] },
];

export default function Sidebar({ isOpen, onClose, unreadCount = 0 }) {
  const { user, hasAnyRole } = useAuth();

  const visibleItems = ERP_NAVIGATION.filter(
    (item) => item.roles.length === 0 || hasAnyRole(...item.roles)
  );

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                EnterpriseOne
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Smart ERP Suite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const showUnread = item.path === '/notifications' && unreadCount > 0;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-600/20 dark:text-brand-100'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {showUnread && (
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
            {user?.username || 'Signed In'}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-300">
            {(user?.roles || []).map((r) => r.replace('ROLE_', '')).join(', ')}
          </p>
        </div>
      </aside>
    </>
  );
}
