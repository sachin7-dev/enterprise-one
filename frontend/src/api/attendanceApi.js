import apiClient from './client';

export const attendanceApi = {
  checkIn: (payload = {}) => apiClient.post('/attendance/check-in', payload),
  checkOut: (payload = {}) => apiClient.post('/attendance/check-out', payload),
  recordManual: (payload) => apiClient.post('/attendance/record', payload),
  searchAttendance: (params) => apiClient.get('/attendance', { params }),
  monthlySummary: (params) => apiClient.get('/attendance/monthly-summary', { params }),

  applyLeave: (payload) => apiClient.post('/leaves', payload),
  searchLeaves: (params) => apiClient.get('/leaves', { params }),
  reviewLeave: (id, payload) => apiClient.patch(`/leaves/${id}/review`, payload),
  cancelLeave: (id) => apiClient.patch(`/leaves/${id}/cancel`),
};
