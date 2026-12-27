import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { notificationApi } from '../../api/financeAndReportApi';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../utils/useDocumentTitle';
import Sidebar, { ERP_NAVIGATION } from './Sidebar';
import Topbar from './Topbar';

const SIDEBAR_COLLAPSE_KEY = 'enterpriseone-sidebar-collapsed';

export default function AppShell() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true');
  const [unreadCount, setUnreadCount] = useState(0);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
      return next;
    });
  };

  const activeNav =
    ERP_NAVIGATION.find(
      (item) =>
        (item.path === '/dashboard' && (location.pathname === '/' || location.pathname === '/dashboard')) ||
        location.pathname === item.path ||
        location.pathname.startsWith(`${item.path}/`) ||
        item.alsoMatch?.includes(location.pathname)
    ) || null;

  const extraBreadcrumbs = [];
  if (location.pathname === '/profile') {
    extraBreadcrumbs.push({ label: 'SYSTEM' }, { label: 'User Profile' });
  } else if (/^\/employees\/\d+$/.test(location.pathname)) {
    extraBreadcrumbs.push({ label: 'PEOPLE' }, { label: 'Employees' }, { label: 'Profile Details' });
  } else if (activeNav) {
    extraBreadcrumbs.push({ label: activeNav.section }, { label: activeNav.label });
  }

  useDocumentTitle(
    location.pathname === '/profile'
      ? 'User Profile'
      : /^\/employees\/\d+$/.test(location.pathname)
        ? 'Employee Details'
        : activeNav?.label || 'Console'
  );

  const refreshUnread = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationApi.unreadCount();
      setUnreadCount(res?.data?.unreadCount || 0);
    } catch {
      // Ignore transient errors in shell badge polling
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshUnread();
    const listener = () => refreshUnread();
    window.addEventListener('enterpriseone-notifications-updated', listener);
    return () => window.removeEventListener('enterpriseone-notifications-updated', listener);
  }, [refreshUnread, location.pathname]);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-navy-950">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        unreadCount={unreadCount}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenSidebar={() => setSidebarOpen(true)}
          unreadCount={unreadCount}
          activeItem={activeNav}
          breadcrumbs={extraBreadcrumbs}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
