import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  ChevronRight,
  Globe,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { employeeApi } from '../../api/employeeApi';
import { financeApi, notificationApi } from '../../api/financeAndReportApi';
import { inventoryApi } from '../../api/inventoryApi';
import { projectApi } from '../../api/projectApi';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatTimestamp } from '../../utils/formatters';
import { ERP_NAVIGATION } from './Sidebar';

export default function Topbar({
  onOpenSidebar,
  unreadCount = 0,
  activeItem,
  breadcrumbs = [],
}) {
  const { theme, toggleTheme } = useTheme();
  const { user, hasAnyRole, logout } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState([]);

  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const canSearchEmployees = hasAnyRole('ADMIN', 'HR', 'MANAGER', 'FINANCE');
  const canSearchFinance = hasAnyRole('ADMIN', 'FINANCE', 'MANAGER');

  // Keyboard shortcut Cmd/Ctrl+K -> focus global search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Click outside to close popovers
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Scoped global search querying existing endpoints & visible navigation modules
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const qLower = trimmed.toLowerCase();
    const navMatches = ERP_NAVIGATION.filter(
      (item) =>
        (item.roles.length === 0 || hasAnyRole(...item.roles)) &&
        item.label.toLowerCase().includes(qLower)
    )
      .slice(0, 4)
      .map((item) => ({
        id: `nav-${item.path}`,
        kind: 'Module',
        title: item.label,
        subtitle: item.section,
        to: item.path,
      }));

    if (trimmed.length < 2) {
      setSearchResults(navMatches);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const requests = [
          canSearchEmployees
            ? employeeApi.searchEmployees({ query: trimmed, size: 3 }).catch(() => null)
            : Promise.resolve(null),
          projectApi.searchProjects({ query: trimmed, size: 3 }).catch(() => null),
          inventoryApi.searchProducts({ query: trimmed, size: 3 }).catch(() => null),
          canSearchFinance
            ? financeApi.searchInvoices({ query: trimmed, size: 3 }).catch(() => null)
            : Promise.resolve(null),
        ];

        const [empRes, projRes, prodRes, invRes] = await Promise.all(requests);
        const items = [...navMatches];

        (empRes?.data?.items || []).forEach((e) =>
          items.push({
            id: `emp-${e.id}`,
            kind: 'Employee',
            title: e.fullName,
            subtitle: `${e.employeeCode} · ${e.departmentName || 'Unassigned'}`,
            to: `/employees/${e.id}`,
          })
        );
        (projRes?.data?.items || []).forEach((p) =>
          items.push({
            id: `proj-${p.id}`,
            kind: 'Project',
            title: p.name,
            subtitle: `${p.projectCode} · ${p.status}`,
            to: '/projects',
          })
        );
        (prodRes?.data?.items || []).forEach((pr) =>
          items.push({
            id: `prod-${pr.id}`,
            kind: 'Inventory',
            title: pr.name,
            subtitle: `SKU ${pr.sku} · ${pr.stockQuantity} ${pr.unitOfMeasure}`,
            to: '/inventory',
          })
        );
        (invRes?.data?.items || []).forEach((inv) =>
          items.push({
            id: `inv-${inv.id}`,
            kind: 'Invoice',
            title: inv.invoiceNumber,
            subtitle: `${inv.clientName} · ${inv.status}`,
            to: '/finance/invoices',
          })
        );

        setSearchResults(items.slice(0, 10));
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, canSearchEmployees, canSearchFinance]);

  const toggleNotificationsPopover = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setProfileOpen(false);
    if (next) {
      try {
        const res = await notificationApi.list({ page: 0, size: 5 });
        setRecentNotifs(res?.data?.items || []);
      } catch {
        setRecentNotifs([]);
      }
    }
  };

  const quickMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      setRecentNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore transient errors
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 sm:px-6">
      {/* Left: Mobile Trigger & Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex">
          <Link to="/dashboard" className="font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            EnterpriseOne
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb.label} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-slate-600" />
              {idx === breadcrumbs.length - 1 ? (
                <span className="truncate font-semibold text-slate-900 dark:text-white">{crumb.label}</span>
              ) : (
                <span className="truncate font-medium text-slate-500 dark:text-slate-400">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>

        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white sm:hidden">
          {activeItem?.label || 'Dashboard'}
        </span>
      </div>

      {/* Center: Global Search */}
      <div ref={searchRef} className="relative hidden w-full max-w-md md:block">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            id="global-search"
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            aria-label="Global workspace search"
            placeholder="Search modules, employees, projects, SKUs... (⌘K)"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
              }}
              aria-label="Clear global search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {searchOpen && (searchQuery.trim() || searching) && (
          <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-slate-900">
            {searching ? (
              <p className="px-4 py-3 text-xs text-slate-500">Searching accessible records...</p>
            ) : searchResults.length === 0 ? (
              <p className="px-4 py-3 text-xs text-slate-500">No matching modules or records found.</p>
            ) : (
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {searchResults.map((res) => (
                  <li key={res.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(res.to);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{res.title}</p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{res.subtitle}</p>
                      </div>
                      <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {res.kind}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right Controls: Notifications, Theme, Profile Dropdown */}
      <div className="flex items-center gap-2">
        {/* Notifications Popover */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={toggleNotificationsPopover}
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold tabular-nums text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                </p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={quickMarkAllRead}
                    className="text-[11px] font-medium text-brand-600 hover:underline dark:text-brand-300"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {recentNotifs.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">No recent notifications.</p>
                ) : (
                  recentNotifs.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-2.5 text-xs ${!n.read ? 'bg-brand-50/40 dark:bg-brand-600/10' : ''}`}
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">{n.message}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{formatTimestamp(n.createdAt)}</p>
                    </div>
                  ))
                )}
              </div>
              <Link
                to="/notifications"
                onClick={() => setNotifOpen(false)}
                className="flex items-center justify-center gap-1 border-t border-slate-100 px-4 py-2.5 text-xs font-semibold text-brand-600 hover:bg-slate-50 dark:border-slate-800 dark:text-brand-300 dark:hover:bg-slate-800"
              >
                Open Notification Center
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Theme Switch */}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* User Profile Menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((p) => !p);
              setNotifOpen(false);
            }}
            aria-expanded={profileOpen}
            aria-label="User profile menu"
            className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-[10px] font-bold uppercase text-white dark:bg-brand-600">
              {(user?.username || 'U').slice(0, 2)}
            </span>
            <span className="hidden font-semibold text-slate-800 dark:text-white sm:inline">
              {user?.username}
            </span>
            <span className="hidden rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-600/20 dark:text-brand-200 md:inline">
              {user?.roles?.[0]?.replace('ROLE_', '') || 'USER'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-elevated dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{user?.username}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{user?.email || 'Authenticated Session'}</p>
              </div>
              <Link
                to="/profile"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <User className="h-3.5 w-3.5 text-slate-400" />
                User Profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Settings className="h-3.5 w-3.5 text-slate-400" />
                Settings & Security
              </Link>
              <Link
                to="/welcome"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                Public Website
              </Link>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  logout(false);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
