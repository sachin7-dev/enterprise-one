import { useCallback, useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { reportApi } from '../api/financeAndReportApi';
import Card from '../components/common/Card';
import ErrorAlert from '../components/common/ErrorAlert';
import { TextField } from '../components/common/FormFields';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import { useToast } from '../context/ToastContext';

const REPORT_TYPES = [
  { value: 'EMPLOYEES', label: 'Employee Directory' },
  { value: 'ATTENDANCE', label: 'Attendance' },
  { value: 'PAYROLL', label: 'Payroll Summary' },
  { value: 'INVENTORY', label: 'Inventory Stock' },
  { value: 'FINANCE', label: 'Financial Ledger' },
];

export default function ReportsPage({ defaultType = 'EMPLOYEES' }) {
  const { showToast } = useToast();
  const [type, setType] = useState(defaultType);
  const [filters, setFilters] = useState({ startDate: '', endDate: '', year: '', month: '' });

  useEffect(() => {
    setType(defaultType);
  }, [defaultType]);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const buildParams = useCallback(() => ({
    startDate: filters.startDate || undefined,
    endDate: filters.endDate || undefined,
    year: filters.year ? Number(filters.year) : undefined,
    month: filters.month ? Number(filters.month) : undefined,
  }), [filters]);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await reportApi.preview(type, buildParams());
      setReportData(res.data);
    } catch (err) {
      setReportData(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [type, buildParams]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const handleExport = async (format) => {
    setExporting(true);
    setError('');
    try {
      await reportApi.exportReport(type, format, buildParams());
      showToast(`Exported ${type} report (${format}).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Export Center"
        description="Preview real-time operational datasets and export formatted PDF or Excel (.xlsx) reports."
        actions={
          <>
            <button type="button" disabled={exporting} onClick={() => handleExport('PDF')} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60">
              <FileDown className="h-4 w-4" /> Export PDF
            </button>
            <button type="button" disabled={exporting} onClick={() => handleExport('XLSX')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
              <FileSpreadsheet className="h-4 w-4" /> Export Excel
            </button>
          </>
        }
      />

      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {REPORT_TYPES.map((rt) => (
                <button
                  key={rt.value}
                  type="button"
                  onClick={() => setType(rt.value)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    type === rt.value ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {rt.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={loadPreview} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {(type === 'ATTENDANCE' || type === 'FINANCE') && (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-4">
              <TextField label="Start Date" type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} />
              <TextField label="End Date" type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} />
            </div>
          )}

          {type === 'PAYROLL' && (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-4">
              <TextField label="Year (optional)" type="number" placeholder="2026" value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })} />
              <TextField label="Month (optional)" type="number" min="1" max="12" placeholder="1-12" value={filters.month} onChange={(e) => setFilters({ ...filters, month: e.target.value })} />
            </div>
          )}
        </div>
      </Card>

      {error && <ErrorAlert message={error} />}

      <Card
        title={reportData?.title || 'Report Preview'}
        action={
          reportData && (
            <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
              {reportData.rows.length} {reportData.rows.length === 1 ? 'row' : 'rows'}
            </span>
          )
        }
      >
        {loading && <LoadingSpinner label="Generating report preview..." />}
        {!loading && reportData && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/70">
                <tr>
                  {reportData.headers.map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-slate-500">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reportData.rows.length === 0 && (
                  <tr>
                    <td colSpan={reportData.headers.length} className="px-4 py-8 text-center text-slate-500">
                      No rows available for this report.
                    </td>
                  </tr>
                )}
                {reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-700 dark:text-slate-200">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
