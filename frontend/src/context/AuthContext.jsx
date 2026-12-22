import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setCsrfToken, setAuthToken } from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
      setClient(res.data.data.client || null);
      if (res.data.data.csrfToken) {
        setCsrfToken(res.data.data.csrfToken);
      }
    } catch {
      setUser(null);
      setClient(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.data.user);
    setClient(res.data.data.client || null);
    if (res.data.data.csrfToken) {
      setCsrfToken(res.data.data.csrfToken);
    }
    if (res.data.data.token) {
      setAuthToken(res.data.data.token);
    }
    return res.data.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setClient(null);
      setCsrfToken(null);
      setAuthToken(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, client, loading, login, logout, refreshUser: fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
