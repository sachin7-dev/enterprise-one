import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, ShoppingCart, Trash2, Truck } from 'lucide-react';
import { inventoryApi } from '../api/inventoryApi';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, statusToVariant } from '../utils/formatters';

export default function SuppliersPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManageProcurement = hasAnyRole('ADMIN', 'MANAGER', 'FINANCE');

  const [tab, setTab] = useState('suppliers');
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [poData, setPoData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [supplierForm, setSupplierForm] = useState({
    supplierCode: '',
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
  });

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    orderDate: new Date().toISOString().slice(0, 10),
    expectedDeliveryDate: '',
    notes: '',
    items: [{ productId: '', quantity: '1', unitCost: '0.00' }],
  });

  const [confirmCancelPo, setConfirmCancelPo] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [supRes, prodRes, poRes] = await Promise.all([
        inventoryApi.listSuppliers(),
        inventoryApi.searchProducts({ page: 0, size: 100 }),
        inventoryApi.listPurchaseOrders({ page, size: 10 }),
      ]);
      setSuppliers(supRes.data || []);
      setProducts(prodRes.data?.items || []);
      setPoData(poRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveSupplier = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingSupplier) {
        await inventoryApi.updateSupplier(editingSupplier.id, { ...supplierForm, active: true });
        showToast('Supplier profile updated.');
      } else {
        await inventoryApi.createSupplier({ ...supplierForm, active: true });
        showToast('Supplier registered.');
      }
      setSupplierModalOpen(false);
      setEditingSupplier(null);
      setSupplierForm({ supplierCode: '', name: '', contactPerson: '', email: '', phone: '', address: '' });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const savePurchaseOrder = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await inventoryApi.createPurchaseOrder({
        supplierId: Number(poForm.supplierId),
        orderDate: poForm.orderDate,
        expectedDeliveryDate: poForm.expectedDeliveryDate || null,
        notes: poForm.notes || null,
        items: poForm.items.map((item) => ({
          productId: Number(item.productId),
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      });
      setPoModalOpen(false);
      showToast('Purchase order created.');
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const updatePoStatus = async (id, status) => {
    setError('');
    try {
      await inventoryApi.updatePurchaseOrderStatus(id, status);
      showToast(`Purchase order updated to ${status}.`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmPoCancel = async () => {
    if (!confirmCancelPo) return;
    setConfirming(true);
    setError('');
    try {
      await inventoryApi.updatePurchaseOrderStatus(confirmCancelPo.id, 'CANCELLED');
      showToast(`Cancelled PO ${confirmCancelPo.poNumber}.`, 'info');
      setConfirmCancelPo(null);
      loadData();
    } catch (err) {
      setError(err.message);
      setConfirmCancelPo(null);
    } finally {
      setConfirming(false);
    }
  };

  const poEstimatedTotal = poForm.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Suppliers & Procurement"
        description="Manage vendor relationships and automate inventory receipts through purchase orders."
        actions={
          canManageProcurement && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingSupplier(null);
                  setSupplierForm({ supplierCode: '', name: '', contactPerson: '', email: '', phone: '', address: '' });
                  setSupplierModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Truck className="h-3.5 w-3.5" /> Add Supplier
              </button>
              <button
                type="button"
                onClick={() => {
                  setPoForm({
                    supplierId: suppliers[0]?.id ? String(suppliers[0].id) : '',
                    orderDate: new Date().toISOString().slice(0, 10),
                    expectedDeliveryDate: '',
                    notes: '',
                    items: [{ productId: products[0]?.id ? String(products[0].id) : '', quantity: '10', unitCost: products[0]?.unitPrice ? String(products[0].unitPrice) : '0.00' }],
                  });
                  setPoModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <ShoppingCart className="h-3.5 w-3.5" /> Create Purchase Order
              </button>
            </div>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Registered Suppliers</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{suppliers.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Purchase Orders</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{poData.totalElements}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Received POs (Shown)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-green-600">
            {poData.items.filter((po) => po.status === 'RECEIVED').length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'suppliers', label: `Supplier Directory (${suppliers.length})` },
          { id: 'orders', label: `Purchase Orders (${poData.totalElements})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setPage(0);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-navy-900 text-white dark:bg-brand-600' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} />}

      {tab === 'suppliers' ? (
        <DataTable
          loading={loading}
          columns={[
            { key: 'supplierCode', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold">{r.supplierCode}</span> },
            { key: 'name', label: 'Supplier Name' },
            { key: 'contactPerson', label: 'Primary Contact' },
            { key: 'email', label: 'Email' },
            { key: 'phone', label: 'Phone' },
            { key: 'active', label: 'Status', render: (r) => <StatusBadge label={r.active ? 'ACTIVE' : 'INACTIVE'} variant={r.active ? 'success' : 'neutral'} /> },
            ...(canManageProcurement
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => (
                      <button
                        type="button"
                        aria-label={`Edit supplier ${r.name}`}
                        onClick={() => {
                          setEditingSupplier(r);
                          setSupplierForm({
                            supplierCode: r.supplierCode,
                            name: r.name,
                            contactPerson: r.contactPerson || '',
                            email: r.email || '',
                            phone: r.phone || '',
                            address: r.address || '',
                          });
                          setSupplierModalOpen(true);
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
          rows={suppliers}
        />
      ) : (
        <DataTable
          columns={[
            { key: 'poNumber', label: 'PO #' },
            { key: 'supplierName', label: 'Supplier' },
            { key: 'orderDate', label: 'Order Date' },
            { key: 'totalAmount', label: 'Total', align: 'right', render: (r) => formatCurrency(r.totalAmount) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge label={r.status} variant={statusToVariant(r.status)} /> },
            ...(canManageProcurement
              ? [
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) =>
                      r.status === 'DRAFT' || r.status === 'ORDERED' ? (
                        <div className="flex gap-1.5">
                          {r.status === 'DRAFT' && (
                            <button type="button" onClick={() => updatePoStatus(r.id, 'ORDERED')} className="rounded border border-slate-200 px-2 py-1 text-xs hover:bg-slate-100 dark:border-slate-700">
                              Order
                            </button>
                          )}
                          <button type="button" onClick={() => updatePoStatus(r.id, 'RECEIVED')} className="rounded bg-emerald-50 px-2 py-1 text-xs font-medium text-green-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Receive
                          </button>
                          <button type="button" onClick={() => setConfirmCancelPo(r)} className="rounded bg-rose-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        '—'
                      ),
                  },
                ]
              : []),
          ]}
          rows={poData.items}
          loading={loading}
          page={poData.page}
          totalPages={poData.totalPages}
          totalElements={poData.totalElements}
          onPageChange={setPage}
        />
      )}

      <Modal isOpen={supplierModalOpen} onClose={() => setSupplierModalOpen(false)} title={editingSupplier ? 'Edit Supplier' : 'Register Supplier'} size="md">
        <form onSubmit={saveSupplier} className="space-y-4">
          <TextField label="Supplier Code" required disabled={Boolean(editingSupplier)} value={supplierForm.supplierCode} onChange={(e) => setSupplierForm({ ...supplierForm, supplierCode: e.target.value })} placeholder="SUP-101" />
          <TextField label="Name" required value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
          <TextField label="Contact Person" value={supplierForm.contactPerson} onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })} />
          <TextField label="Email" type="email" value={supplierForm.email} onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })} />
          <TextField label="Phone" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
          <TextareaField label="Address" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSupplierModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Supplier</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={poModalOpen} onClose={() => setPoModalOpen(false)} title="Create Purchase Order" size="lg">
        <form onSubmit={savePurchaseOrder} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SelectField label="Supplier" required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
              <option value="">Select supplier</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </SelectField>
            <TextField label="Order Date" type="date" required value={poForm.orderDate} onChange={(e) => setPoForm({ ...poForm, orderDate: e.target.value })} />
            <TextField label="Expected Delivery" type="date" value={poForm.expectedDeliveryDate} onChange={(e) => setPoForm({ ...poForm, expectedDeliveryDate: e.target.value })} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-slate-500">Order Items</p>
              <button
                type="button"
                onClick={() => setPoForm((p) => ({ ...p, items: [...p.items, { productId: products[0]?.id ? String(products[0].id) : '', quantity: '1', unitCost: '0.00' }] }))}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {poForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <select
                  aria-label={`Order line ${idx + 1} product`}
                  value={item.productId}
                  required
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx] = { ...next[idx], productId: e.target.value };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="sm:col-span-6 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select product</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  aria-label={`Order line ${idx + 1} quantity`}
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx] = { ...next[idx], quantity: e.target.value };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  aria-label={`Order line ${idx + 1} unit cost`}
                  value={item.unitCost}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx] = { ...next[idx], unitCost: e.target.value };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="sm:col-span-3 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  aria-label={`Remove line ${idx + 1}`}
                  disabled={poForm.items.length === 1}
                  onClick={() => setPoForm((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))}
                  className="flex items-center justify-center rounded-lg border border-slate-200 text-red-500 disabled:opacity-40 dark:border-slate-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <TextareaField label="Notes" value={poForm.notes} onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })} />

          <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-sm font-semibold tabular-nums">Order Total: {formatCurrency(poEstimatedTotal)}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPoModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
              <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Create Order</button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmCancelPo)}
        onClose={() => setConfirmCancelPo(null)}
        onConfirm={confirmPoCancel}
        title="Cancel Purchase Order"
        message={confirmCancelPo ? `Cancel purchase order ${confirmCancelPo.poNumber} (${confirmCancelPo.supplierName})?` : ''}
        confirmLabel="Cancel Order"
        loading={confirming}
      />
    </div>
  );
}
