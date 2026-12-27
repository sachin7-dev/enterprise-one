import apiClient, { downloadFile } from './client';

export const financeApi = {
  searchInvoices: (params) => apiClient.get('/finance/invoices', { params }),
  createInvoice: (payload) => apiClient.post('/finance/invoices', payload),
  updateInvoiceStatus: (id, status) =>
    apiClient.patch(`/finance/invoices/${id}/status`, null, { params: { status } }),
  recordPayment: (id, payload) => apiClient.post(`/finance/invoices/${id}/payments`, payload),
  listPayments: (id) => apiClient.get(`/finance/invoices/${id}/payments`),

  searchTransactions: (params) => apiClient.get('/finance/transactions', { params }),
  recordTransaction: (payload) => apiClient.post('/finance/transactions', payload),
  getSummary: (params) => apiClient.get('/finance/summary', { params }),
};

export const reportApi = {
  preview: (type, params) => apiClient.get(`/reports/${type}`, { params }),
  exportReport: (type, format, params = {}) =>
    downloadFile(
      `/reports/${type}/export`,
      { ...params, format },
      `enterpriseone-${type.toLowerCase()}-report.${format.toLowerCase()}`
    ),
};

export const notificationApi = {
  list: (params) => apiClient.get('/notifications', { params }),
  unreadCount: () => apiClient.get('/notifications/unread-count'),
  markAsRead: (id) => apiClient.patch(`/notifications/${id}/read`),
  markAllRead: () => apiClient.patch('/notifications/read-all'),
};
