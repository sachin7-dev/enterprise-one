import apiClient from './client';

export function fetchSystemHealth() {
  return apiClient.get('/health');
}
