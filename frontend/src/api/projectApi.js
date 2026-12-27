import apiClient from './client';

export const projectApi = {
  searchProjects: (params) => apiClient.get('/projects', { params }),
  getProject: (id) => apiClient.get(`/projects/${id}`),
  createProject: (payload) => apiClient.post('/projects', payload),
  updateProject: (id, payload) => apiClient.put(`/projects/${id}`, payload),
  deleteProject: (id) => apiClient.delete(`/projects/${id}`),

  listMembers: (id) => apiClient.get(`/projects/${id}/members`),
  assignMember: (id, payload) => apiClient.post(`/projects/${id}/members`, payload),
  removeMember: (id, employeeId) => apiClient.delete(`/projects/${id}/members/${employeeId}`),

  listTasks: (id) => apiClient.get(`/projects/${id}/tasks`),
  createTask: (id, payload) => apiClient.post(`/projects/${id}/tasks`, payload),
  updateTaskStatus: (projectId, taskId, status) =>
    apiClient.patch(`/projects/${projectId}/tasks/${taskId}/status`, null, { params: { status } }),

  triggerDeadlineReminders: (daysAhead = 3) =>
    apiClient.post('/projects/reminders/check', null, { params: { daysAhead } }),
};
