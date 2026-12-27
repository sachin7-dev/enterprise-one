import apiClient from './client';

export const analyticsApi = {
  getDashboard: (months = 6) => apiClient.get('/analytics/dashboard', { params: { months } }),
};
