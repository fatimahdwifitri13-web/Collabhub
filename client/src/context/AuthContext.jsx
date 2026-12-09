import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setUnreadCount(0);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiFetch('/auth/me');
      setUser(data.user);
      setUnreadCount(data.unreadNotifications || 0);
      return data.user;
    } catch {
      setStoredToken(null);
      setUser(null);
      setUnreadCount(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setStoredToken(data.token);
    await refreshUser();
    return data;
  };

  const register = async (payload) => {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body: payload,
    });
    setStoredToken(data.token);
    await refreshUser();
    return data;
  };

  const updateUser = useCallback((patchOrUser) => {
    setUser((prev) => {
      if (!patchOrUser) return prev;
      if (typeof patchOrUser === 'function') return patchOrUser(prev);
      return prev ? { ...prev, ...patchOrUser } : patchOrUser;
    });
  }, []);

  const markNotificationRead = useCallback((id, { wasUnread = true } = {}) => {
    if (!id) return;
    if (wasUnread) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    const token = getStoredToken();
    if (!token) return;
    // Non-blocking keepalive PUT so navigation never aborts persisting read status
    fetch(`/api/notifications/${id}/read`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      keepalive: true,
    }).catch(() => {
      // ignore transient network errors
    });
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setUnreadCount(0);
    return apiFetch('/notifications/read-all', { method: 'PUT' });
  }, []);

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        unreadCount,
        setUnreadCount,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateUser,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
