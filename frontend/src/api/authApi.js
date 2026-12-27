import apiClient from './client';

export const authApi = {
  login: (payload) => apiClient.post('/auth/login', payload),
  register: (payload) => apiClient.post('/auth/register', payload),
  logout: (payload) => apiClient.post('/auth/logout', payload),
  me: () => apiClient.get('/auth/me'),
  changePassword: (payload) => apiClient.post('/auth/change-password', payload),
  forgotPassword: (payload) => apiClient.post('/auth/forgot-password', payload),
  resetPassword: (payload) => apiClient.post('/auth/reset-password', payload),
  listSessions: () => apiClient.get('/auth/sessions'),
  revokeSession: (id) => apiClient.delete(`/auth/sessions/${id}`),
};

export const userAdminApi = {
  listUsers: (params) => apiClient.get('/users', { params }),
  createUser: (payload) => apiClient.post('/users', payload),
  updateRoles: (id, roles) => apiClient.put(`/users/${id}/roles`, { roles }),
  updateStatus: (id, payload) => apiClient.patch(`/users/${id}/status`, payload),
  listAuditLogs: (params) => apiClient.get('/audit-logs', { params }),
};
