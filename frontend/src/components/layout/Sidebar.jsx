import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  DollarSign,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../common/BrandLogo';

export const ERP_NAVIGATION = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: [], section: 'OVERVIEW' },

  { label: 'Employees', path: '/employees', icon: Users, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'], section: 'PEOPLE' },
  { label: 'Departments', path: '/departments', icon: Building2, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'], section: 'PEOPLE' },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck, roles: [], section: 'PEOPLE' },
  { label: 'Leave Management', path: '/leaves', icon: CalendarOff, roles: [], section: 'PEOPLE' },
  { label: 'Payroll', path: '/payroll', icon: DollarSign, roles: [], section: 'PEOPLE' },

  { label: 'Inventory', path: '/inventory', icon: Package, roles: [], section: 'OPERATIONS' },
  { label: 'Suppliers', path: '/suppliers', icon: Truck, roles: [], section: 'OPERATIONS' },
  { label: 'Projects', path: '/projects', icon: FolderKanban, roles: [], section: 'OPERATIONS' },

  { label: 'Invoices', path: '/finance/invoices', icon: Briefcase, roles: ['ADMIN', 'FINANCE', 'MANAGER'], section: 'FINANCE', alsoMatch: ['/finance'] },
  { label: 'Payments', path: '/finance/payments', icon: CreditCard, roles: ['ADMIN', 'FINANCE', 'MANAGER'], section: 'FINANCE' },
  { label: 'Financial Reports', path: '/finance/reports', icon: FileCheck2, roles: ['ADMIN', 'FINANCE', 'MANAGER'], section: 'FINANCE' },

  { label: 'Analytics', path: '/analytics', icon: BarChart3, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'], section: 'INSIGHTS' },
  { label: 'Reports', path: '/reports', icon: FileSpreadsheet, roles: ['ADMIN', 'HR', 'MANAGER', 'FINANCE'], section: 'INSIGHTS' },

  { label: 'Notifications', path: '/notifications', icon: Bell, roles: [], section: 'SYSTEM' },
  { label: 'Audit Logs', path: '/audit-logs', icon: ScrollText, roles: ['ADMIN'], section: 'SYSTEM' },
  { label: 'Settings', path: '/settings', icon: Settings, roles: [], section: 'SYSTEM', alsoMatch: ['/security', '/profile'] },
];

export default function Sidebar({
  isOpen,
  onClose,
  collapsed = false,
  onToggleCollapse,
  unreadCount = 0,
}) {
  const { user, hasAnyRole } = useAuth();
  const location = useLocation();

  const visibleItems = ERP_NAVIGATION.filter(
    (item) => item.roles.length === 0 || hasAnyRole(...item.roles)
  );

  const groupedSections = visibleItems.reduce((acc, item) => {
    const group = acc.find((g) => g.section === item.section);
    if (group) group.items.push(item);
    else acc.push({ section: item.section, items: [item] });
    return acc;
  }, []);

  const isPathActive = (item) => {
    if (item.path === '/dashboard' && (location.pathname === '/' || location.pathname === '/dashboard')) {
      return true;
    }
    if (location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)) {
      return true;
    }
    return Boolean(item.alsoMatch?.some((alt) => location.pathname === alt));
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-950 lg:static lg:translate-x-0 ${
          collapsed ? 'lg:w-[76px]' : 'w-64'
        } ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Header Brand + Collapse */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <NavLink
            to="/dashboard"
            onClick={onClose}
            className="flex min-w-0 items-center overflow-hidden"
            title="EnterpriseOne Dashboard"
          >
            {collapsed ? (
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white dark:bg-brand-600">
                <Building2 className="h-5 w-5" />
              </div>
            ) : (
              <BrandLogo size="sm" showTagline />
            )}
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>

          {onToggleCollapse && !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 lg:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && onToggleCollapse && (
          <div className="hidden justify-center border-b border-slate-100 py-2 dark:border-slate-800/70 lg:flex">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Workspace navigation">
          {groupedSections.map((group) => (
            <div key={group.section}>
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.section}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isPathActive(item);
                  const showUnread = item.path === '/notifications' && unreadCount > 0;

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      title={collapsed ? item.label : undefined}
                      className={`group relative flex items-center ${
                        collapsed ? 'justify-center px-2' : 'justify-between px-3'
                      } rounded-lg py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-600/20 dark:text-brand-100'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-brand-600 dark:bg-brand-400"
                        />
                      )}
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? 'text-brand-600 dark:text-brand-300'
                              : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {showUnread && !collapsed && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                      {showUnread && collapsed && (
                        <span
                          aria-label={`${unreadCount} unread`}
                          className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-red-600"
                        />
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Profile Footer */}
        <NavLink
          to="/profile"
          onClick={onClose}
          title={collapsed ? `${user?.username || 'Profile'}` : undefined}
          className="flex items-center gap-2.5 border-t border-slate-200 p-3.5 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold uppercase text-white dark:bg-brand-600">
            {(user?.username || 'U').slice(0, 2)}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {user?.username || 'Signed In'}
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {(user?.roles || []).map((r) => r.replace('ROLE_', '')).join(', ')}
              </p>
            </div>
          )}
        </NavLink>
      </aside>
    </>
  );
}
