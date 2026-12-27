import apiClient from './client';

export const inventoryApi = {
  listSuppliers: () => apiClient.get('/inventory/suppliers'),
  createSupplier: (payload) => apiClient.post('/inventory/suppliers', payload),
  updateSupplier: (id, payload) => apiClient.put(`/inventory/suppliers/${id}`, payload),

  searchProducts: (params) => apiClient.get('/inventory/products', { params }),
  listLowStock: () => apiClient.get('/inventory/products/low-stock'),
  createProduct: (payload) => apiClient.post('/inventory/products', payload),
  updateProduct: (id, payload) => apiClient.put(`/inventory/products/${id}`, payload),
  adjustStock: (id, payload) => apiClient.post(`/inventory/products/${id}/stock-adjust`, payload),
  listTransactions: (params) => apiClient.get('/inventory/transactions', { params }),

  listPurchaseOrders: (params) => apiClient.get('/inventory/purchase-orders', { params }),
  createPurchaseOrder: (payload) => apiClient.post('/inventory/purchase-orders', payload),
  updatePurchaseOrderStatus: (id, status) =>
    apiClient.patch(`/inventory/purchase-orders/${id}/status`, null, { params: { status } }),
};
