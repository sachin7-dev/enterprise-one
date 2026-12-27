import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { notificationApi } from '../../api/financeAndReportApi';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../utils/useDocumentTitle';
import Sidebar, { ERP_NAVIGATION } from './Sidebar';
import Topbar from './Topbar';

export default function AppShell() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const activeNav = ERP_NAVIGATION.find((item) =>
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
  );
  useDocumentTitle(activeNav?.label || 'Console');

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
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} unreadCount={unreadCount} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenSidebar={() => setSidebarOpen(true)} unreadCount={unreadCount} moduleLabel={activeNav?.label} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
