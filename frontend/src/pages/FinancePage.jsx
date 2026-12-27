import { useCallback, useEffect, useState } from 'react';
import { CreditCard, FilePlus2, History, Plus, Send, Trash2, XCircle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsApi } from '../api/analyticsApi';
import { financeApi } from '../api/financeAndReportApi';
import { projectApi } from '../api/projectApi';
import Card from '../components/common/Card';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatTimestamp, statusToVariant } from '../utils/formatters';

export default function FinancePage({ initialTab = 'invoices' }) {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canEditFinance = hasAnyRole('ADMIN', 'FINANCE');
  const [confirmCancelInvoice, setConfirmCancelInvoice] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [tab, setTab] = useState(initialTab);
  const [summary, setSummary] = useState(null);
  const [financialTrend, setFinancialTrend] = useState([]);
  const [projects, setProjects] = useState([]);
  const [invoicesData, setInvoicesData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [txData, setTxData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({
    clientName: '',
    clientEmail: '',
    projectId: '',
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    taxAmount: '0.00',
    notes: '',
    items: [{ description: '', quantity: '1', unitPrice: '' }],
  });

  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: '', paymentMethod: 'BANK_TRANSFER', referenceNo: '', notes: '' });
  const [historyInvoice, setHistoryInvoice] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txForm, setTxForm] = useState({
    entryType: 'EXPENSE',
    category: 'OPERATIONS',
    amount: '',
    transactionDate: new Date().toISOString().slice(0, 10),
    description: '',
  });

  useEffect(() => {
    setTab(initialTab);
    setPage(0);
  }, [initialTab]);

  const loadSummary = useCallback(async () => {
    try {
      const [sumRes, projRes, trendRes] = await Promise.all([
        financeApi.getSummary({}),
        projectApi.searchProjects({ page: 0, size: 100 }),
        analyticsApi.getDashboard(6).catch(() => null),
      ]);
      setSummary(sumRes.data);
      setProjects(projRes.data?.items || []);
      setFinancialTrend(trendRes?.data?.financialTrend || []);
    } catch {
      // Handled gracefully
    }
  }, []);

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'invoices') {
        const res = await financeApi.searchInvoices({
          query: query.trim() || undefined,
          status: statusFilter || undefined,
          page,
          size: 10,
        });
        setInvoicesData(res.data);
      } else {
        const res = await financeApi.searchTransactions({
          entryType: entryTypeFilter || undefined,
          page,
          size: 10,
        });
        setTxData(res.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, query, statusFilter, entryTypeFilter, page]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const createInvoice = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await financeApi.createInvoice({
        projectId: invoiceForm.projectId ? Number(invoiceForm.projectId) : null,
        clientName: invoiceForm.clientName.trim(),
        clientEmail: invoiceForm.clientEmail.trim() || null,
        issueDate: invoiceForm.issueDate,
        dueDate: invoiceForm.dueDate,
        taxAmount: Number(invoiceForm.taxAmount || 0),
        notes: invoiceForm.notes || null,
        items: invoiceForm.items.map((item) => ({
          description: item.description.trim(),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
      });
      setInvoiceModalOpen(false);
      showToast('Client invoice created.');
      await loadSummary();
      loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    if (!paymentTarget) return;
    setError('');
    try {
      await financeApi.recordPayment(paymentTarget.id, {
        amount: Number(paymentForm.amount),
        paymentMethod: paymentForm.paymentMethod,
        referenceNo: paymentForm.referenceNo || null,
        notes: paymentForm.notes || null,
      });
      setPaymentTarget(null);
      showToast('Payment recorded and balance updated.');
      await loadSummary();
      loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const openPaymentHistory = async (invoice) => {
    setError('');
    setHistoryInvoice(invoice);
    try {
      const res = await financeApi.listPayments(invoice.id);
      setPaymentHistory(res.data || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const updateInvoiceStatus = async (id, status) => {
    setError('');
    try {
      await financeApi.updateInvoiceStatus(id, status);
      showToast(`Invoice updated to ${status}.`);
      await loadSummary();
      loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmInvoiceCancel = async () => {
    if (!confirmCancelInvoice) return;
    setConfirming(true);
    setError('');
    try {
      await financeApi.updateInvoiceStatus(confirmCancelInvoice.id, 'CANCELLED');
      showToast(`Cancelled invoice ${confirmCancelInvoice.invoiceNumber}.`, 'info');
      setConfirmCancelInvoice(null);
      await loadSummary();
      loadTab();
    } catch (err) {
      setError(err.message);
      setConfirmCancelInvoice(null);
    } finally {
      setConfirming(false);
    }
  };

  const recordTransaction = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await financeApi.recordTransaction({
        ...txForm,
        amount: Number(txForm.amount),
      });
      setTxModalOpen(false);
      showToast('Financial ledger entry recorded.');
      setTxForm({
        entryType: 'EXPENSE',
        category: 'OPERATIONS',
        amount: '',
        transactionDate: new Date().toISOString().slice(0, 10),
        description: '',
      });
      await loadSummary();
      loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const invoiceSubtotal = invoiceForm.items.reduce(
    (sum, it) => sum + Number(it.quantity || 0) * Number(it.unitPrice || 0),
    0
  );
  const invoiceGrandTotal = invoiceSubtotal + Number(invoiceForm.taxAmount || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Management"
        description="Manage invoices, payment reconciliation, and income/expense ledger entries."
        actions={
          canEditFinance && (
            <>
              <button type="button" onClick={() => setTxModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <Plus className="h-4 w-4" /> Record Entry
              </button>
              <button
                type="button"
                onClick={() => {
                  setInvoiceForm({
                    clientName: '', clientEmail: '', projectId: '',
                    issueDate: new Date().toISOString().slice(0, 10),
                    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
                    taxAmount: '0.00', notes: '',
                    items: [{ description: '', quantity: '1', unitPrice: '' }],
                  });
                  setInvoiceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                <FilePlus2 className="h-4 w-4" /> Create Invoice
              </button>
            </>
          )
        }
      />

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Period Income</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">{formatCurrency(summary.totalIncome)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Period Expenses</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600">{formatCurrency(summary.totalExpenses)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Net Profit</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(summary.netProfit)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500">Outstanding Receivables</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600">{formatCurrency(summary.outstandingReceivables)}</p>
          </div>
        </div>
      )}

      {financialTrend.length > 0 && (
        <Card title="Revenue vs. Expenses Overview" subtitle="Monthly income, expenses, and payroll ledger trends">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financialTrend} margin={{ top: 10, right: 12, left: 0, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="income" name="Revenue" fill="#16A34A" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="expenses" name="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="payroll" name="Payroll" fill="#2563EB" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'invoices', label: 'Invoices & Payments' },
          { id: 'transactions', label: 'Income & Expense Ledger' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(0);
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              tab === t.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'invoices' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={query}
            onSearchChange={(val) => {
              setQuery(val);
              setPage(0);
            }}
            searchPlaceholder="Search by invoice # or client..."
          >
            <select
              id="invoice-status-filter"
              name="invoiceStatus"
              aria-label="Filter invoices by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SENT">SENT</option>
              <option value="PARTIAL">PARTIAL</option>
              <option value="PAID">PAID</option>
              <option value="OVERDUE">OVERDUE</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'invoiceNumber', label: 'Invoice #' },
              { key: 'clientName', label: 'Client' },
              { key: 'dueDate', label: 'Due Date' },
              { key: 'totalAmount', label: 'Total', align: 'right', render: (r) => formatCurrency(r.totalAmount) },
              { key: 'paidAmount', label: 'Paid', align: 'right', render: (r) => formatCurrency(r.paidAmount) },
              { key: 'balanceDue', label: 'Balance', align: 'right', render: (r) => <strong>{formatCurrency(r.balanceDue)}</strong> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => openPaymentHistory(r)} title="Payment History" className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300">
                      <History className="h-3.5 w-3.5" />
                    </button>
                    {canEditFinance && r.status !== 'PAID' && r.status !== 'CANCELLED' && (
                      <>
                        {r.status === 'DRAFT' && (
                          <button type="button" onClick={() => updateInvoiceStatus(r.id, 'SENT')} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs hover:bg-slate-100 dark:border-slate-700">
                            <Send className="h-3 w-3" /> Send
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentTarget(r);
                            setPaymentForm({ amount: String(r.balanceDue), paymentMethod: 'BANK_TRANSFER', referenceNo: '', notes: '' });
                          }}
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          <CreditCard className="h-3 w-3" /> Pay
                        </button>
                        {Number(r.paidAmount) === 0 && (
                          <button type="button" aria-label={`Cancel invoice ${r.invoiceNumber}`} onClick={() => setConfirmCancelInvoice(r)} title="Cancel Invoice" className="rounded p-1.5 text-rose-500 hover:bg-rose-50">
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ),
              },
            ]}
            rows={invoicesData.items}
            loading={loading}
            page={invoicesData.page}
            totalPages={invoicesData.totalPages}
            totalElements={invoicesData.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === 'transactions' && (
        <div className="space-y-4">
          <SearchFilterBar>
            <select
              id="tx-type-filter"
              name="entryType"
              aria-label="Filter transactions by type"
              value={entryTypeFilter}
              onChange={(e) => {
                setEntryTypeFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Entry Types</option>
              <option value="INCOME">INCOME</option>
              <option value="EXPENSE">EXPENSE</option>
            </select>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'transactionDate', label: 'Date' },
              { key: 'entryType', label: 'Type', render: (r) => <StatusBadge label={r.entryType} variant={statusToVariant(r.entryType)} /> },
              { key: 'category', label: 'Category' },
              { key: 'description', label: 'Description' },
              { key: 'amount', label: 'Amount', align: 'right', render: (r) => <strong>{formatCurrency(r.amount)}</strong> },
            ]}
            rows={txData.items}
            loading={loading}
            page={txData.page}
            totalPages={txData.totalPages}
            totalElements={txData.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal isOpen={invoiceModalOpen} onClose={() => setInvoiceModalOpen(false)} title="Create Client Invoice" size="lg">
        <form onSubmit={createInvoice} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Client Name" required value={invoiceForm.clientName} onChange={(e) => setInvoiceForm({ ...invoiceForm, clientName: e.target.value })} />
            <TextField label="Client Email" type="email" value={invoiceForm.clientEmail} onChange={(e) => setInvoiceForm({ ...invoiceForm, clientEmail: e.target.value })} />
            <TextField label="Issue Date" type="date" required value={invoiceForm.issueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, issueDate: e.target.value })} />
            <TextField label="Due Date" type="date" required value={invoiceForm.dueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })} />
            <SelectField label="Project (optional)" value={invoiceForm.projectId} onChange={(e) => setInvoiceForm({ ...invoiceForm, projectId: e.target.value })}>
              <option value="">None</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.projectCode} — {p.name}</option>)}
            </SelectField>
            <TextField label="Tax Amount ($)" type="number" step="0.01" min="0" value={invoiceForm.taxAmount} onChange={(e) => setInvoiceForm({ ...invoiceForm, taxAmount: e.target.value })} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-slate-500">Line Items</p>
              <button
                type="button"
                onClick={() => setInvoiceForm((inv) => ({ ...inv, items: [...inv.items, { description: '', quantity: '1', unitPrice: '' }] }))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600"
              >
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
            </div>
            {invoiceForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  required
                  placeholder="Description"
                  value={item.description}
                  onChange={(e) => {
                    const next = [...invoiceForm.items];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setInvoiceForm({ ...invoiceForm, items: next });
                  }}
                  className="sm:col-span-6 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...invoiceForm.items];
                    next[idx] = { ...next[idx], quantity: e.target.value };
                    setInvoiceForm({ ...invoiceForm, items: next });
                  }}
                  className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  placeholder="Unit Price"
                  value={item.unitPrice}
                  onChange={(e) => {
                    const next = [...invoiceForm.items];
                    next[idx] = { ...next[idx], unitPrice: e.target.value };
                    setInvoiceForm({ ...invoiceForm, items: next });
                  }}
                  className="sm:col-span-3 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  disabled={invoiceForm.items.length === 1}
                  onClick={() => setInvoiceForm((inv) => ({ ...inv, items: inv.items.filter((_, i) => i !== idx) }))}
                  className="flex items-center justify-center rounded-lg border border-slate-200 text-rose-500 disabled:opacity-40 dark:border-slate-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-sm font-semibold">
              Subtotal: {formatCurrency(invoiceSubtotal)} | Total: {formatCurrency(invoiceGrandTotal)}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setInvoiceModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
              <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Create Invoice</button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(paymentTarget)} onClose={() => setPaymentTarget(null)} title={`Record Payment: ${paymentTarget?.invoiceNumber}`} size="sm">
        <form onSubmit={recordPayment} className="space-y-4">
          <TextField label="Amount ($)" type="number" step="0.01" min="0.01" required value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} />
          <SelectField
            label="Payment Method"
            value={paymentForm.paymentMethod}
            onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
            options={[
              { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
              { value: 'CARD', label: 'Card' },
              { value: 'UPI', label: 'UPI' },
              { value: 'CASH', label: 'Cash' },
              { value: 'CHECK', label: 'Check' },
            ]}
          />
          <TextField label="Reference No" value={paymentForm.referenceNo} onChange={(e) => setPaymentForm({ ...paymentForm, referenceNo: e.target.value })} />
          <TextareaField label="Notes" value={paymentForm.notes} onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPaymentTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">Record Payment</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(historyInvoice)} onClose={() => setHistoryInvoice(null)} title={`Payments: ${historyInvoice?.invoiceNumber}`} size="md">
        <DataTable
          columns={[
            { key: 'paidAt', label: 'Paid At', render: (r) => formatTimestamp(r.paidAt) },
            { key: 'paymentMethod', label: 'Method' },
            { key: 'referenceNo', label: 'Reference' },
            { key: 'amount', label: 'Amount', render: (r) => formatCurrency(r.amount) },
          ]}
          rows={paymentHistory}
          emptyMessage="No payments recorded for this invoice yet."
        />
      </Modal>

      <Modal isOpen={txModalOpen} onClose={() => setTxModalOpen(false)} title="Record Financial Entry" size="md">
        <form onSubmit={recordTransaction} className="space-y-4">
          <SelectField
            label="Entry Type"
            value={txForm.entryType}
            onChange={(e) => setTxForm({ ...txForm, entryType: e.target.value })}
            options={[
              { value: 'INCOME', label: 'INCOME' },
              { value: 'EXPENSE', label: 'EXPENSE' },
            ]}
          />
          <TextField label="Category" required value={txForm.category} onChange={(e) => setTxForm({ ...txForm, category: e.target.value })} />
          <TextField label="Amount ($)" type="number" step="0.01" min="0.01" required value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} />
          <TextField label="Transaction Date" type="date" required value={txForm.transactionDate} onChange={(e) => setTxForm({ ...txForm, transactionDate: e.target.value })} />
          <TextareaField label="Description" required value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTxModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Entry</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmCancelInvoice)}
        onClose={() => setConfirmCancelInvoice(null)}
        onConfirm={confirmInvoiceCancel}
        title="Cancel Invoice"
        message={confirmCancelInvoice ? `Cancel unpaid invoice ${confirmCancelInvoice.invoiceNumber} (${confirmCancelInvoice.clientName})?` : ''}
        confirmLabel="Cancel Invoice"
        loading={confirming}
      />
    </div>
  );
}
