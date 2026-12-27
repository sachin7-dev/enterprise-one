import apiClient from './client';

export const employeeApi = {
  listDepartments: () => apiClient.get('/departments'),
  createDepartment: (payload) => apiClient.post('/departments', payload),
  updateDepartment: (id, payload) => apiClient.put(`/departments/${id}`, payload),
  deleteDepartment: (id) => apiClient.delete(`/departments/${id}`),

  listDesignations: () => apiClient.get('/designations'),
  createDesignation: (payload) => apiClient.post('/designations', payload),
  updateDesignation: (id, payload) => apiClient.put(`/designations/${id}`, payload),
  deleteDesignation: (id) => apiClient.delete(`/designations/${id}`),

  searchEmployees: (params) => apiClient.get('/employees', { params }),
  getEmployee: (id) => apiClient.get(`/employees/${id}`),
  getMyProfile: () => apiClient.get('/employees/me'),
  createEmployee: (payload) => apiClient.post('/employees', payload),
  updateEmployee: (id, payload) => apiClient.put(`/employees/${id}`, payload),
  resignEmployee: (id, resignationDate) => apiClient.post(`/employees/${id}/resign`, { resignationDate }),
  deleteEmployee: (id) => apiClient.delete(`/employees/${id}`),
};
