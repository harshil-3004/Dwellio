import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('dwellio_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // On mount: if we have a token but no user, re-fetch profile
  useEffect(() => {
    const token = localStorage.getItem('dwellio_token');
    if (token && !user) {
      api.get('/auth/me')
        .then((data) => {
          setUser(data);
          localStorage.setItem('dwellio_user', JSON.stringify(data));
        })
        .catch(() => {
          localStorage.removeItem('dwellio_token');
          localStorage.removeItem('dwellio_user');
        });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.post('/auth/login', { email, password });
      localStorage.setItem('dwellio_token', data.token);
      localStorage.setItem('dwellio_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signup = useCallback(async (name, email, password, avatar = null) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.post('/auth/register', { name, email, password, avatar });
      localStorage.setItem('dwellio_token', data.token);
      localStorage.setItem('dwellio_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('dwellio_token');
    localStorage.removeItem('dwellio_user');
    setUser(null);
    setError(null);
  }, []);

  const forgotPassword = useCallback(async (email) => {
    setLoading(true);
    setError(null);
    try {
      // Backend doesn't have this yet — stub for now
      await new Promise(r => setTimeout(r, 800));
      if (!email) throw new Error('Email is required');
      return true;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh user data from server (call after joining household, etc.)
  const refreshUser = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data);
      localStorage.setItem('dwellio_user', JSON.stringify(data));
      return data;
    } catch {
      // silently fail
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user, loading, error, login, signup, logout, forgotPassword,
      refreshUser, isAuthenticated: !!user
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
