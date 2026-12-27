import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationApi } from '../api/financeAndReportApi';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useToast } from '../context/ToastContext';
import { formatTimestamp } from '../utils/formatters';

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationApi.list({ page, size: 15 });
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await notificationApi.markAsRead(id);
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      loadNotifications();
    } catch (err) {
      setError(err.message);
    }
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      showToast('Marked all notifications as read.');
      loadNotifications();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        description="System alerts for leave approvals, low inventory, payroll runs, and project deadlines."
        actions={
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        }
      />

      {error && <ErrorAlert message={error} />}

      <DataTable
        columns={[
          {
            key: 'category',
            label: 'Category',
            render: (r) => <StatusBadge label={r.category} variant={r.read ? 'neutral' : 'info'} icon={Bell} />,
          },
          { key: 'title', label: 'Title', render: (r) => <span className={r.read ? '' : 'font-semibold'}>{r.title}</span> },
          { key: 'message', label: 'Message', cellClassName: 'max-w-md whitespace-normal' },
          { key: 'createdAt', label: 'Received', render: (r) => formatTimestamp(r.createdAt) },
          {
            key: 'actions',
            label: 'Status',
            render: (r) =>
              r.read ? (
                <span className="text-xs text-slate-400">Read</span>
              ) : (
                <button
                  type="button"
                  onClick={() => markRead(r.id)}
                  className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                >
                  Mark Read
                </button>
              ),
          },
        ]}
        rows={data.items}
        loading={loading}
        page={data.page}
        totalPages={data.totalPages}
        totalElements={data.totalElements}
        onPageChange={setPage}
      />
    </div>
  );
}
