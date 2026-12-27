import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownUp, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { inventoryApi } from '../api/inventoryApi';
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

export default function InventoryPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManageInventory = hasAnyRole('ADMIN', 'MANAGER');
  const canManageProcurement = hasAnyRole('ADMIN', 'MANAGER', 'FINANCE');
  const [confirmCancelPo, setConfirmCancelPo] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [tab, setTab] = useState('products');
  const [productsData, setProductsData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [allProducts, setAllProducts] = useState([]);
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [poData, setPoData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [txData, setTxData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });

  const [query, setQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    sku: '', name: '', category: '', description: '', supplierId: '',
    unitPrice: '', initialStock: '0', reorderLevel: '10', unitOfMeasure: 'UNIT',
  });

  const [stockTarget, setStockTarget] = useState(null);
  const [stockForm, setStockForm] = useState({ transactionType: 'STOCK_IN', quantityDelta: '1', referenceNo: '', remarks: '' });

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [supplierForm, setSupplierForm] = useState({
    supplierCode: '', name: '', contactPerson: '', email: '', phone: '', address: '',
  });

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    orderDate: new Date().toISOString().slice(0, 10),
    expectedDeliveryDate: '',
    notes: '',
    items: [{ productId: '', quantity: '10', unitCost: '' }],
  });

  const loadReference = useCallback(async () => {
    try {
      const [supRes, lowRes, prodListRes] = await Promise.all([
        inventoryApi.listSuppliers(),
        inventoryApi.listLowStock(),
        inventoryApi.searchProducts({ page: 0, size: 100 }),
      ]);
      setSuppliers(supRes.data || []);
      setLowStockAlerts(lowRes.data || []);
      setAllProducts(prodListRes.data?.items || []);
    } catch {
      // Handled gracefully
    }
  }, []);

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'products') {
        const res = await inventoryApi.searchProducts({
          query: query.trim() || undefined,
          lowStockOnly: lowStockOnly || undefined,
          page,
          size: 10,
        });
        setProductsData(res.data);
      } else if (tab === 'suppliers') {
        const res = await inventoryApi.listSuppliers();
        setSuppliers(res.data || []);
      } else if (tab === 'orders') {
        const res = await inventoryApi.listPurchaseOrders({ page, size: 10 });
        setPoData(res.data);
      } else if (tab === 'transactions') {
        const res = await inventoryApi.listTransactions({ page, size: 10 });
        setTxData(res.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, query, lowStockOnly, page]);

  useEffect(() => {
    loadReference();
  }, [loadReference]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const saveProduct = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        sku: productForm.sku.trim(),
        name: productForm.name.trim(),
        category: productForm.category.trim(),
        description: productForm.description || null,
        supplierId: productForm.supplierId ? Number(productForm.supplierId) : null,
        unitPrice: Number(productForm.unitPrice),
        initialStock: Number(productForm.initialStock || 0),
        reorderLevel: Number(productForm.reorderLevel || 0),
        unitOfMeasure: productForm.unitOfMeasure || 'UNIT',
        active: true,
      };
      if (editingProduct) {
        await inventoryApi.updateProduct(editingProduct.id, payload);
      } else {
        await inventoryApi.createProduct(payload);
      }
      setProductModalOpen(false);
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      await Promise.all([loadTab(), loadReference()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const submitStockAdjustment = async (e) => {
    e.preventDefault();
    if (!stockTarget) return;
    setError('');
    try {
      await inventoryApi.adjustStock(stockTarget.id, {
        transactionType: stockForm.transactionType,
        quantityDelta: Number(stockForm.quantityDelta),
        referenceNo: stockForm.referenceNo || null,
        remarks: stockForm.remarks || null,
      });
      setStockTarget(null);
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      await Promise.all([loadTab(), loadReference()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const saveSupplier = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingSupplier) {
        await inventoryApi.updateSupplier(editingSupplier.id, { ...supplierForm, active: true });
      } else {
        await inventoryApi.createSupplier({ ...supplierForm, active: true });
      }
      setSupplierModalOpen(false);
      setEditingSupplier(null);
      setSupplierForm({ supplierCode: '', name: '', contactPerson: '', email: '', phone: '', address: '' });
      await Promise.all([loadReference(), loadTab()]);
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
      loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const updatePoStatus = async (id, status) => {
    setError('');
    try {
      await inventoryApi.updatePurchaseOrderStatus(id, status);
      showToast(`Purchase order updated to ${status}.`);
      await Promise.all([loadTab(), loadReference()]);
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
      await Promise.all([loadTab(), loadReference()]);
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
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Procurement"
        description="Track product stock, suppliers, purchase orders, and low-stock alerts."
        actions={
          <>
            {canManageInventory && tab === 'products' && (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductForm({
                    sku: '', name: '', category: '', description: '', supplierId: '',
                    unitPrice: '', initialStock: '0', reorderLevel: '10', unitOfMeasure: 'UNIT',
                  });
                  setProductModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> Add Product
              </button>
            )}
            {canManageProcurement && tab === 'suppliers' && (
              <button
                type="button"
                onClick={() => {
                  setEditingSupplier(null);
                  setSupplierForm({ supplierCode: '', name: '', contactPerson: '', email: '', phone: '', address: '' });
                  setSupplierModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                <Truck className="h-4 w-4" /> Add Supplier
              </button>
            )}
            {canManageProcurement && tab === 'orders' && (
              <button
                type="button"
                onClick={() => {
                  setPoForm({
                    supplierId: suppliers[0]?.id ? String(suppliers[0].id) : '',
                    orderDate: new Date().toISOString().slice(0, 10),
                    expectedDeliveryDate: '',
                    notes: '',
                    items: [{ productId: allProducts[0]?.id ? String(allProducts[0].id) : '', quantity: '10', unitCost: '' }],
                  });
                  setPoModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> New Purchase Order
              </button>
            )}
          </>
        }
      />

      {lowStockAlerts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{lowStockAlerts.length} product(s)</strong> are at or below reorder threshold.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab('products');
              setLowStockOnly(true);
              setPage(0);
            }}
            className="text-xs font-semibold underline"
          >
            View Low-Stock Items
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'products', label: 'Products' },
          { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
          { id: 'orders', label: 'Purchase Orders' },
          { id: 'transactions', label: 'Stock Movements' },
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

      {tab === 'products' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={query}
            onSearchChange={(val) => {
              setQuery(val);
              setPage(0);
            }}
            searchPlaceholder="Search by SKU or product name..."
          >
            <label htmlFor="inventory-low-stock" className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                id="inventory-low-stock"
                name="lowStockOnly"
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  setPage(0);
                }}
              />
              Low Stock Only
            </label>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'sku', label: 'SKU' },
              { key: 'name', label: 'Product' },
              { key: 'category', label: 'Category' },
              { key: 'unitPrice', label: 'Unit Price', align: 'right', render: (r) => formatCurrency(r.unitPrice) },
              {
                key: 'stockQuantity',
                label: 'Stock',
                align: 'right',
                render: (r) => (
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {r.stockQuantity} {r.unitOfMeasure}
                    {r.lowStock && <AlertTriangle className="h-4 w-4 text-amber-500" title="Low stock" />}
                  </span>
                ),
              },
              { key: 'reorderLevel', label: 'Reorder At', align: 'right' },
              { key: 'lowStock', label: 'Health', render: (r) => <StatusBadge label={r.lowStock ? 'LOW STOCK' : 'HEALTHY'} variant={r.lowStock ? 'warning' : 'success'} /> },
              ...(canManageInventory
                ? [
                    {
                      key: 'actions',
                      label: 'Actions',
                      render: (r) => (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setStockTarget(r);
                              setStockForm({ transactionType: 'STOCK_IN', quantityDelta: '1', referenceNo: '', remarks: '' });
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                          >
                            <ArrowDownUp className="h-3.5 w-3.5" /> Stock
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit product ${r.sku}`}
                            onClick={() => {
                              setEditingProduct(r);
                              setProductForm({
                                sku: r.sku, name: r.name, category: r.category, description: r.description || '',
                                supplierId: r.supplierId ? String(r.supplierId) : '',
                                unitPrice: String(r.unitPrice), initialStock: String(r.stockQuantity),
                                reorderLevel: String(r.reorderLevel), unitOfMeasure: r.unitOfMeasure,
                              });
                              setProductModalOpen(true);
                            }}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
            rows={productsData.items}
            loading={loading}
            page={productsData.page}
            totalPages={productsData.totalPages}
            totalElements={productsData.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === 'suppliers' && (
        <DataTable
          columns={[
            { key: 'supplierCode', label: 'Code' },
            { key: 'name', label: 'Supplier Name' },
            { key: 'contactPerson', label: 'Contact' },
            { key: 'email', label: 'Email' },
            { key: 'phone', label: 'Phone' },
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
                            email: r.email,
                            phone: r.phone || '',
                            address: r.address || '',
                          });
                          setSupplierModalOpen(true);
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
          rows={suppliers}
          loading={loading}
        />
      )}

      {tab === 'orders' && (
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
                          <button type="button" onClick={() => updatePoStatus(r.id, 'RECEIVED')} className="rounded bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Receive
                          </button>
                          <button type="button" onClick={() => setConfirmCancelPo(r)} className="rounded bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300">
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

      {tab === 'transactions' && (
        <DataTable
          columns={[
            { key: 'createdAt', label: 'Timestamp', render: (r) => formatTimestamp(r.createdAt) },
            { key: 'sku', label: 'SKU' },
            { key: 'productName', label: 'Product' },
            { key: 'transactionType', label: 'Type' },
            { key: 'quantityDelta', label: 'Delta' },
            { key: 'balanceAfter', label: 'Balance' },
            { key: 'referenceNo', label: 'Ref' },
          ]}
          rows={txData.items}
          loading={loading}
          page={txData.page}
          totalPages={txData.totalPages}
          totalElements={txData.totalElements}
          onPageChange={setPage}
        />
      )}

      <Modal isOpen={productModalOpen} onClose={() => setProductModalOpen(false)} title={editingProduct ? `Edit ${editingProduct.sku}` : 'Register Product'}>
        <form onSubmit={saveProduct} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="SKU" required value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} />
          <TextField label="Product Name" required value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
          <TextField label="Category" required value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} />
          <SelectField label="Supplier" value={productForm.supplierId} onChange={(e) => setProductForm({ ...productForm, supplierId: e.target.value })}>
            <option value="">Optional supplier</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
          <TextField label="Unit Price ($)" type="number" step="0.01" min="0" required value={productForm.unitPrice} onChange={(e) => setProductForm({ ...productForm, unitPrice: e.target.value })} />
          {!editingProduct && <TextField label="Initial Stock" type="number" min="0" value={productForm.initialStock} onChange={(e) => setProductForm({ ...productForm, initialStock: e.target.value })} />}
          <TextField label="Reorder Level" type="number" min="0" required value={productForm.reorderLevel} onChange={(e) => setProductForm({ ...productForm, reorderLevel: e.target.value })} />
          <TextField label="Unit of Measure" value={productForm.unitOfMeasure} onChange={(e) => setProductForm({ ...productForm, unitOfMeasure: e.target.value })} />
          <TextareaField label="Description" className="sm:col-span-2" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setProductModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Product</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(stockTarget)} onClose={() => setStockTarget(null)} title={`Adjust Stock: ${stockTarget?.sku}`} size="sm">
        <form onSubmit={submitStockAdjustment} className="space-y-4">
          <SelectField
            label="Transaction Type"
            value={stockForm.transactionType}
            onChange={(e) => setStockForm({ ...stockForm, transactionType: e.target.value })}
            options={[
              { value: 'STOCK_IN', label: 'STOCK_IN (+)' },
              { value: 'STOCK_OUT', label: 'STOCK_OUT (-)' },
              { value: 'ADJUSTMENT', label: 'ADJUSTMENT (+/-)' },
            ]}
          />
          <TextField label="Quantity" type="number" required value={stockForm.quantityDelta} onChange={(e) => setStockForm({ ...stockForm, quantityDelta: e.target.value })} />
          <TextField label="Reference No" value={stockForm.referenceNo} onChange={(e) => setStockForm({ ...stockForm, referenceNo: e.target.value })} />
          <TextareaField label="Remarks" value={stockForm.remarks} onChange={(e) => setStockForm({ ...stockForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStockTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Apply Adjustment</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={supplierModalOpen} onClose={() => setSupplierModalOpen(false)} title={editingSupplier ? 'Edit Supplier' : 'Register Supplier'} size="md">
        <form onSubmit={saveSupplier} className="space-y-4">
          <TextField label="Supplier Code" required value={supplierForm.supplierCode} onChange={(e) => setSupplierForm({ ...supplierForm, supplierCode: e.target.value })} />
          <TextField label="Name" required value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
          <TextField label="Contact Person" value={supplierForm.contactPerson} onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })} />
          <TextField label="Email" type="email" required value={supplierForm.email} onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })} />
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
                onClick={() => setPoForm((p) => ({ ...p, items: [...p.items, { productId: '', quantity: '1', unitCost: '' }] }))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600"
              >
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
            </div>
            {poForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <select
                  required
                  value={item.productId}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx] = { ...next[idx], productId: e.target.value };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="sm:col-span-6 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select product</option>
                  {allProducts.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Qty"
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
                  min="0"
                  step="0.01"
                  required
                  placeholder="Unit Cost"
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
                  disabled={poForm.items.length === 1}
                  onClick={() => setPoForm((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))}
                  className="flex items-center justify-center rounded-lg border border-slate-200 text-rose-500 disabled:opacity-40 dark:border-slate-700"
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
