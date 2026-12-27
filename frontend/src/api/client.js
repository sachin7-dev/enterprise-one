import axios from 'axios';

const AUTH_STORAGE_KEY = 'enterpriseone-auth';
const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(authData) {
  if (!authData) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return;
  }
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
}

const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise = null;

function isTokenExpiringSoon(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return typeof payload.exp === 'number' && payload.exp * 1000 - Date.now() < 30_000;
  } catch {
    return false;
  }
}

async function refreshAccessToken() {
  const auth = getStoredAuth();
  if (!auth?.refreshToken) {
    throw new Error('No refresh token available');
  }
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${baseURL}/auth/refresh`, { refreshToken: auth.refreshToken })
      .then((res) => {
        const payload = res.data?.data;
        if (payload?.accessToken) {
          setStoredAuth({
            accessToken: payload.accessToken,
            refreshToken: payload.refreshToken,
            user: payload.user,
          });
          window.dispatchEvent(new Event('enterpriseone-auth-updated'));
          return payload.accessToken;
        }
        throw new Error('Token refresh failed');
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.request.use(async (config) => {
  const auth = getStoredAuth();
  const isAuthEndpoint =
    config.url?.includes('/auth/login') ||
    config.url?.includes('/auth/register') ||
    config.url?.includes('/auth/refresh');

  if (auth?.accessToken) {
    if (!isAuthEndpoint && auth.refreshToken && isTokenExpiringSoon(auth.accessToken)) {
      try {
        const freshToken = await refreshAccessToken();
        config.headers.Authorization = `Bearer ${freshToken}`;
        return config;
      } catch {
        setStoredAuth(null);
        window.dispatchEvent(new Event('enterpriseone-auth-expired'));
        return config;
      }
    }
    config.headers.Authorization = `Bearer ${auth.accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => (response.config?.responseType === 'blob' ? response : response.data),
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      const auth = getStoredAuth();
      if (auth?.refreshToken) {
        originalRequest._retry = true;
        try {
          const newToken = await refreshAccessToken();
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        } catch {
          setStoredAuth(null);
          window.dispatchEvent(new Event('enterpriseone-auth-expired'));
        }
      }
    }

    let responseData = error.response?.data;
    if (responseData instanceof Blob && responseData.type?.includes('json')) {
      try {
        responseData = JSON.parse(await responseData.text());
      } catch {
        responseData = null;
      }
    }

    const fieldErrors = responseData?.errors;
    const detail = fieldErrors
      ? Object.entries(fieldErrors)
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ')
      : null;

    const message =
      detail ||
      responseData?.message ||
      error.message ||
      'Unable to reach EnterpriseOne backend service';

    return Promise.reject(new Error(message));
  }
);

export async function downloadFile(path, params, fallbackFilename) {
  const response = await apiClient.get(path, {
    params,
    responseType: 'blob',
  });

  const disposition = response.headers['content-disposition'];
  let filename = fallbackFilename;
  if (disposition) {
    const match = disposition.match(/filename="?([^"]+)"?/);
    if (match?.[1]) {
      filename = match[1];
    }
  }

  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export default apiClient;
