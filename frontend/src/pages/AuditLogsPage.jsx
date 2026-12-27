import { useCallback, useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { userAdminApi } from '../api/authApi';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { formatTimestamp } from '../utils/formatters';

export default function AuditLogsPage() {
  const [auditData, setAuditData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [page, setPage] = useState(0);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAuditLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userAdminApi.listAuditLogs({ page, size: 20 });
      setAuditData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  const filteredItems = filterText.trim()
    ? auditData.items.filter((row) =>
        [row.actorUsername, row.action, row.entityType, row.details, row.ipAddress]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(filterText.trim().toLowerCase()))
      )
    : auditData.items;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Security Audit Logs"
        description="Immutable ledger of authentication, role governance, and sensitive enterprise mutations."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold tabular-nums text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <ScrollText className="h-3.5 w-3.5 text-brand-600" />
            {auditData.totalElements} Events Logged
          </span>
        }
      />

      {error && <ErrorAlert message={error} />}

      <SearchFilterBar
        searchValue={filterText}
        onSearchChange={setFilterText}
        searchPlaceholder="Filter current page by actor, action, entity, or IP..."
      />

      <DataTable
        columns={[
          { key: 'createdAt', label: 'Timestamp', render: (r) => formatTimestamp(r.createdAt) },
          { key: 'actorUsername', label: 'Actor', render: (r) => <span className="font-semibold">{r.actorUsername || 'system'}</span> },
          { key: 'action', label: 'Action', render: (r) => <StatusBadge label={r.action} variant="info" /> },
          { key: 'entityType', label: 'Entity' },
          { key: 'details', label: 'Details', cellClassName: 'max-w-md truncate' },
          { key: 'ipAddress', label: 'IP Address', render: (r) => <span className="font-mono text-xs">{r.ipAddress || '—'}</span> },
        ]}
        rows={filteredItems}
        loading={loading}
        page={auditData.page}
        totalPages={auditData.totalPages}
        totalElements={auditData.totalElements}
        onPageChange={setPage}
      />
    </div>
  );
}
