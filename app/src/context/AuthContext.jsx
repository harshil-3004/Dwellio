import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '../utils/api';

const AuthContext = createContext(null);

function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  localStorage.setItem('dwellio_theme', isDark ? 'dark' : 'light');
}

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

  const logout = useCallback(() => {
    localStorage.removeItem('dwellio_token');
    localStorage.removeItem('dwellio_user');
    setUser(null);
    setError(null);
  }, []);

  // Apply persisted theme immediately on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('dwellio_theme') || user?.theme || 'light';
    applyTheme(savedTheme);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Always verify token and refresh user profile on mount when a token is present
  useEffect(() => {
    const token = localStorage.getItem('dwellio_token');
    if (token) {
      api
        .get('/auth/me')
        .then((data) => {
          setUser(data);
          localStorage.setItem('dwellio_user', JSON.stringify(data));
          if (data?.theme) {
            applyTheme(data.theme);
          }
        })
        .catch(() => {
          // 401 handler clears token if invalid/expired; keep state safe on offline
        });
    }
  }, []);

  // Listen for 401 unauthorized events from central API client
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('dwellio:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('dwellio:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.post('/auth/login', { email, password });
      localStorage.setItem('dwellio_token', data.token);
      localStorage.setItem('dwellio_user', JSON.stringify(data.user));
      setUser(data.user);
      if (data.user?.theme) {
        applyTheme(data.user.theme);
      }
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

  const forgotPassword = useCallback(async (email) => {
    setLoading(true);
    setError(null);
    try {
      if (!email?.trim()) throw new Error('Email is required');
      return await api.post('/auth/forgot-password', { email: email.trim().toLowerCase() });
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const resetPassword = useCallback(async (token, newPassword) => {
    setLoading(true);
    setError(null);
    try {
      return await api.post('/auth/reset-password', { token, newPassword });
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateProfile = useCallback(async (updates) => {
    const updatedUser = await api.put('/auth/profile', updates);
    setUser(updatedUser);
    localStorage.setItem('dwellio_user', JSON.stringify(updatedUser));
    if (updates.theme) {
      applyTheme(updates.theme);
    }
    return updatedUser;
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const res = await api.put('/auth/password', { currentPassword, newPassword });
    if (res?.token) {
      localStorage.setItem('dwellio_token', res.token);
    }
    return res;
  }, []);

  const deleteAccount = useCallback(
    async (password) => {
      await api.delete('/auth/account', { password });
      logout();
    },
    [logout]
  );

  // Refresh user data from server (call after joining household, etc.)
  const refreshUser = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data);
      localStorage.setItem('dwellio_user', JSON.stringify(data));
      return data;
    } catch {
      return null;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        signup,
        logout,
        forgotPassword,
        resetPassword,
        updateProfile,
        changePassword,
        deleteAccount,
        refreshUser,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
