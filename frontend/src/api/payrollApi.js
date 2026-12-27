import apiClient, { downloadFile } from './client';

export const payrollApi = {
  listComponents: (employeeId) =>
    apiClient.get('/payroll/components', { params: employeeId ? { employeeId } : {} }),
  createComponent: (payload) => apiClient.post('/payroll/components', payload),
  deactivateComponent: (id) => apiClient.delete(`/payroll/components/${id}`),

  processPayroll: (payload) => apiClient.post('/payroll/process', payload),
  markPaid: (id) => apiClient.patch(`/payroll/${id}/mark-paid`),
  searchPayroll: (params) => apiClient.get('/payroll', { params }),
  downloadPayslip: (id) => downloadFile(`/payroll/${id}/payslip`, {}, `payslip-${id}.pdf`),
};
