import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownUp, Eye, Package, Pencil, Plus, Truck } from 'lucide-react';
import { inventoryApi } from '../api/inventoryApi';
import DataTable from '../components/common/DataTable';
import ErrorAlert from '../components/common/ErrorAlert';
import { SelectField, TextareaField, TextField } from '../components/common/FormFields';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatNumber, formatTimestamp, statusToVariant } from '../utils/formatters';

export default function InventoryPage() {
  const { hasAnyRole } = useAuth();
  const { showToast } = useToast();
  const canManageInventory = hasAnyRole('ADMIN', 'MANAGER');

  const [tab, setTab] = useState('products');
  const [productsData, setProductsData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [txData, setTxData] = useState({ items: [], page: 0, totalPages: 0, totalElements: 0 });

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    sku: '',
    name: '',
    category: 'HARDWARE',
    description: '',
    supplierId: '',
    unitPrice: '0.00',
    initialStock: '0',
    reorderLevel: '10',
    unitOfMeasure: 'UNITS',
  });

  const [stockTarget, setStockTarget] = useState(null);
  const [stockForm, setStockForm] = useState({
    transactionType: 'STOCK_IN',
    quantityDelta: '1',
    referenceNo: '',
    remarks: '',
  });

  const [detailProduct, setDetailProduct] = useState(null);
  const [detailTx, setDetailTx] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const loadReference = useCallback(async () => {
    try {
      const [supRes, lowRes] = await Promise.all([
        inventoryApi.listSuppliers(),
        inventoryApi.listLowStock(),
      ]);
      setSuppliers(supRes.data || []);
      setLowStockAlerts(lowRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'products') {
        const res = await inventoryApi.searchProducts({
          query: debouncedQuery.trim() || undefined,
          lowStockOnly: lowStockOnly || undefined,
          page,
          size: 10,
        });
        setProductsData(res.data);
      } else {
        const res = await inventoryApi.listTransactions({ page, size: 12 });
        setTxData(res.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedQuery, lowStockOnly, page]);

  useEffect(() => {
    loadReference();
  }, [loadReference]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const openProductDetails = async (product) => {
    setDetailProduct(product);
    setDetailLoading(true);
    try {
      const res = await inventoryApi.listTransactions({ productId: product.id, page: 0, size: 10 });
      setDetailTx(res.data?.items || []);
    } catch {
      setDetailTx([]);
    } finally {
      setDetailLoading(false);
    }
  };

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
        initialStock: Number(productForm.initialStock),
        reorderLevel: Number(productForm.reorderLevel),
        unitOfMeasure: productForm.unitOfMeasure.trim() || 'UNITS',
      };
      if (editingProduct) {
        await inventoryApi.updateProduct(editingProduct.id, payload);
        showToast(`Updated product ${payload.sku}.`);
      } else {
        await inventoryApi.createProduct(payload);
        showToast(`Registered product ${payload.sku}.`);
      }
      setProductModalOpen(false);
      await Promise.all([loadReference(), loadTab()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const submitStockAdjust = async (e) => {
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
      showToast('Stock level adjusted.');
      window.dispatchEvent(new Event('enterpriseone-notifications-updated'));
      await Promise.all([loadReference(), loadTab()]);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Inventory Management"
        description="Monitor product stock levels, reorder thresholds, supplier sourcing, and warehouse movements."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/suppliers"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Truck className="h-3.5 w-3.5" /> Suppliers & POs
            </Link>
            {canManageInventory && (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductForm({
                    sku: '',
                    name: '',
                    category: 'HARDWARE',
                    description: '',
                    supplierId: suppliers[0]?.id ? String(suppliers[0].id) : '',
                    unitPrice: '0.00',
                    initialStock: '0',
                    reorderLevel: '10',
                    unitOfMeasure: 'UNITS',
                  });
                  setProductModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" /> Register Product
              </button>
            )}
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Catalog Products</span>
            <Package className="h-4 w-4 text-navy-900 dark:text-brand-300" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatNumber(productsData.totalElements)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Low-Stock Alerts</span>
            <AlertTriangle className={`h-4 w-4 ${lowStockAlerts.length > 0 ? 'text-amber-500' : 'text-green-600'}`} />
          </div>
          <p className={`mt-1.5 text-2xl font-bold tabular-nums ${lowStockAlerts.length > 0 ? 'text-amber-600' : 'text-slate-900 dark:text-white'}`}>
            {lowStockAlerts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Registered Suppliers</span>
            <Truck className="h-4 w-4 text-brand-600 dark:text-brand-300" />
          </div>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{suppliers.length}</p>
        </div>
      </div>

      {lowStockAlerts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{lowStockAlerts.length} product(s)</strong> at or below reorder level:{' '}
              {lowStockAlerts.slice(0, 4).map((p) => `${p.sku} (${p.stockQuantity}/${p.reorderLevel})`).join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab('products');
              setLowStockOnly(true);
              setPage(0);
            }}
            className="font-semibold underline"
          >
            Filter low stock
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'products', label: 'Product Catalog' },
          { id: 'transactions', label: 'Stock Movement Ledger' },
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

      {tab === 'products' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={query}
            onSearchChange={(val) => {
              setQuery(val);
              setPage(0);
            }}
            searchPlaceholder="Search SKU, name, or category..."
          >
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  setPage(0);
                }}
              />
              Low-stock alerts only
            </label>
          </SearchFilterBar>

          <DataTable
            columns={[
              { key: 'sku', label: 'SKU', render: (r) => <span className="font-mono text-xs font-semibold">{r.sku}</span> },
              {
                key: 'name',
                label: 'Product',
                render: (r) => (
                  <button
                    type="button"
                    onClick={() => openProductDetails(r)}
                    className="text-left font-medium text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-300"
                  >
                    {r.name}
                  </button>
                ),
              },
              { key: 'category', label: 'Category' },
              { key: 'supplierName', label: 'Supplier' },
              { key: 'unitPrice', label: 'Unit Price', align: 'right', render: (r) => formatCurrency(r.unitPrice) },
              {
                key: 'stockQuantity',
                label: 'Stock',
                align: 'right',
                render: (r) => (
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {r.stockQuantity} {r.unitOfMeasure}
                    {r.lowStock && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" title="Low stock" />}
                  </span>
                ),
              },
              { key: 'reorderLevel', label: 'Reorder At', align: 'right' },
              { key: 'lowStock', label: 'Health', render: (r) => <StatusBadge label={r.lowStock ? 'LOW STOCK' : 'HEALTHY'} variant={r.lowStock ? 'warning' : 'success'} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`View details for ${r.name}`}
                      onClick={() => openProductDetails(r)}
                      title="Product details & movements"
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    {canManageInventory && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setStockTarget(r);
                            setStockForm({ transactionType: 'STOCK_IN', quantityDelta: '1', referenceNo: '', remarks: '' });
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700"
                        >
                          <ArrowDownUp className="h-3 w-3" /> Adjust
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit product ${r.sku}`}
                          onClick={() => {
                            setEditingProduct(r);
                            setProductForm({
                              sku: r.sku,
                              name: r.name,
                              category: r.category,
                              description: r.description || '',
                              supplierId: r.supplierId ? String(r.supplierId) : '',
                              unitPrice: String(r.unitPrice),
                              initialStock: String(r.stockQuantity),
                              reorderLevel: String(r.reorderLevel),
                              unitOfMeasure: r.unitOfMeasure,
                            });
                            setProductModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                ),
              },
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

      {tab === 'transactions' && (
        <DataTable
          columns={[
            { key: 'createdAt', label: 'Timestamp', render: (r) => formatTimestamp(r.createdAt) },
            { key: 'productSku', label: 'SKU' },
            { key: 'productName', label: 'Product' },
            { key: 'transactionType', label: 'Type', render: (r) => <StatusBadge label={r.transactionType} variant="info" /> },
            { key: 'quantityChange', label: 'Delta', align: 'right', render: (r) => <strong>{r.quantityChange > 0 ? `+${r.quantityChange}` : r.quantityChange}</strong> },
            { key: 'newStock', label: 'Balance', align: 'right' },
            { key: 'referenceNo', label: 'Reference' },
          ]}
          rows={txData.items}
          loading={loading}
          page={txData.page}
          totalPages={txData.totalPages}
          totalElements={txData.totalElements}
          onPageChange={setPage}
        />
      )}

      {/* Product Details & Movement History Modal */}
      <Modal
        isOpen={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct ? `${detailProduct.name} (${detailProduct.sku})` : 'Product Details'}
        subtitle={detailProduct ? `${detailProduct.category} · Supplier: ${detailProduct.supplierName || 'None'}` : ''}
        size="lg"
      >
        {detailProduct && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-[11px] text-slate-500">Unit Price</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(detailProduct.unitPrice)}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-[11px] text-slate-500">On-Hand Stock</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{detailProduct.stockQuantity} {detailProduct.unitOfMeasure}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-[11px] text-slate-500">Reorder Point</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{detailProduct.reorderLevel}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-[11px] text-slate-500">Stock Health</p>
                <div className="mt-1">
                  <StatusBadge label={detailProduct.lowStock ? 'LOW STOCK' : 'HEALTHY'} variant={detailProduct.lowStock ? 'warning' : 'success'} />
                </div>
              </div>
            </div>

            {detailProduct.description && (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{detailProduct.description}</p>
            )}

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Recent Stock Movements</h4>
              <DataTable
                compact
                loading={detailLoading}
                emptyMessage="No stock movements logged for this SKU."
                columns={[
                  { key: 'createdAt', label: 'Time', render: (r) => formatTimestamp(r.createdAt) },
                  { key: 'transactionType', label: 'Type', render: (r) => <StatusBadge label={r.transactionType} variant="info" /> },
                  { key: 'quantityChange', label: 'Change', align: 'right', render: (r) => (r.quantityChange > 0 ? `+${r.quantityChange}` : r.quantityChange) },
                  { key: 'newStock', label: 'Result', align: 'right' },
                  { key: 'referenceNo', label: 'Ref' },
                ]}
                rows={detailTx}
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={productModalOpen} onClose={() => setProductModalOpen(false)} title={editingProduct ? `Edit ${editingProduct.sku}` : 'Register Product'}>
        <form onSubmit={saveProduct} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="SKU" required disabled={Boolean(editingProduct)} value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} placeholder="LAP-MBP-16" />
          <TextField label="Product Name" required value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
          <TextField label="Category" required value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} />
          <SelectField label="Supplier" value={productForm.supplierId} onChange={(e) => setProductForm({ ...productForm, supplierId: e.target.value })}>
            <option value="">None</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
          <TextField label="Unit Price ($)" type="number" step="0.01" min="0" required value={productForm.unitPrice} onChange={(e) => setProductForm({ ...productForm, unitPrice: e.target.value })} />
          <TextField label="Unit of Measure" required value={productForm.unitOfMeasure} onChange={(e) => setProductForm({ ...productForm, unitOfMeasure: e.target.value })} />
          {!editingProduct && (
            <TextField label="Initial Stock" type="number" min="0" required value={productForm.initialStock} onChange={(e) => setProductForm({ ...productForm, initialStock: e.target.value })} />
          )}
          <TextField label="Reorder Threshold" type="number" min="0" required value={productForm.reorderLevel} onChange={(e) => setProductForm({ ...productForm, reorderLevel: e.target.value })} />
          <TextareaField label="Description" className="sm:col-span-2" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setProductModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Save Product</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(stockTarget)} onClose={() => setStockTarget(null)} title={`Adjust Stock: ${stockTarget?.sku}`} size="sm">
        <form onSubmit={submitStockAdjust} className="space-y-4">
          <SelectField
            label="Movement Type"
            value={stockForm.transactionType}
            onChange={(e) => setStockForm({ ...stockForm, transactionType: e.target.value })}
            options={[
              { value: 'STOCK_IN', label: 'STOCK_IN (+)' },
              { value: 'STOCK_OUT', label: 'STOCK_OUT (-)' },
              { value: 'ADJUSTMENT', label: 'ADJUSTMENT (+/-)' },
            ]}
          />
          <TextField label="Quantity Delta" type="number" required value={stockForm.quantityDelta} onChange={(e) => setStockForm({ ...stockForm, quantityDelta: e.target.value })} />
          <TextField label="Reference #" value={stockForm.referenceNo} onChange={(e) => setStockForm({ ...stockForm, referenceNo: e.target.value })} />
          <TextareaField label="Remarks" value={stockForm.remarks} onChange={(e) => setStockForm({ ...stockForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStockTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Apply Adjustment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
