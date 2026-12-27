import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/authApi';
import { getStoredAuth, setStoredAuth } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [initializing, setInitializing] = useState(() => Boolean(getStoredAuth()?.accessToken));

  const syncFromStorage = useCallback(() => {
    setAuth(getStoredAuth());
  }, []);

  const clearSession = useCallback(() => {
    setStoredAuth(null);
    setAuth(null);
  }, []);

  useEffect(() => {
    window.addEventListener('enterpriseone-auth-updated', syncFromStorage);
    window.addEventListener('enterpriseone-auth-expired', clearSession);
    return () => {
      window.removeEventListener('enterpriseone-auth-updated', syncFromStorage);
      window.removeEventListener('enterpriseone-auth-expired', clearSession);
    };
  }, [syncFromStorage, clearSession]);

  useEffect(() => {
    let active = true;
    async function verifyStoredToken() {
      if (!auth?.accessToken) {
        setInitializing(false);
        return;
      }
      try {
        const res = await authApi.me();
        const current = getStoredAuth();
        if (active && res?.data && current?.accessToken) {
          const updated = { ...current, user: res.data };
          setStoredAuth(updated);
          setAuth(updated);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    }
    verifyStoredToken();
    return () => {
      active = false;
    };
  }, []);

  const persistAuthPayload = (payload) => {
    const next = {
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      user: payload.user,
    };
    setStoredAuth(next);
    setAuth(next);
    return next;
  };

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    return persistAuthPayload(res.data);
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    return persistAuthPayload(res.data);
  };

  const logout = async (logoutAll = false) => {
    try {
      if (auth?.accessToken) {
        await authApi.logout({ refreshToken: auth.refreshToken, logoutAll });
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      clearSession();
    }
  };

  const refreshProfile = async () => {
    const res = await authApi.me();
    const current = getStoredAuth();
    if (!current?.accessToken) {
      return res.data;
    }
    const updated = { ...current, user: res.data };
    setStoredAuth(updated);
    setAuth(updated);
    return res.data;
  };

  const hasAnyRole = (...roles) => {
    const userRoles = auth?.user?.roles || [];
    if (roles.length === 0) {
      return true;
    }
    return roles.some((r) => {
      const normalized = r.startsWith('ROLE_') ? r : `ROLE_${r}`;
      return userRoles.includes(normalized);
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user: auth?.user || null,
        accessToken: auth?.accessToken || null,
        isAuthenticated: Boolean(auth?.accessToken && auth?.user),
        initializing,
        login,
        register,
        logout,
        refreshProfile,
        hasAnyRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
