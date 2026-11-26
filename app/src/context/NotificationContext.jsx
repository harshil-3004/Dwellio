import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api, { API_BASE } from '../utils/api';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeToast, setActiveToast] = useState(null);
  const socketRef = useRef(null);

  // Native Web/OS Notification Permission state
  const [nativePermission, setNativePermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  // Re-sync permission when user focuses window
  useEffect(() => {
    const syncPermission = () => {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setNativePermission(Notification.permission);
      }
    };

    window.addEventListener('focus', syncPermission);
    return () => window.removeEventListener('focus', syncPermission);
  }, []);

  // Request native OS notification permission
  const requestNativePermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    try {
      let perm = window.Notification.permission;
      if (window.Notification.requestPermission) {
        try {
          const res = window.Notification.requestPermission((result) => {
            if (result) setNativePermission(result);
          });
          if (res && typeof res.then === 'function') {
            perm = await res;
          }
        } catch {
          perm = window.Notification.permission;
        }
      }
      const finalPerm = perm || window.Notification.permission;
      setNativePermission(finalPerm);
      return finalPerm;
    } catch (err) {
      console.warn('[Dwellio] Error requesting native notification permission:', err);
      const fallback = window.Notification?.permission || 'denied';
      setNativePermission(fallback);
      return fallback;
    }
  }, []);

  // Send an actual native system / OS notification
  const sendNativeNotification = useCallback(async ({ title, message, actionUrl = '/', tag = 'dwellio-notif' }) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (Notification.permission !== 'granted') return false;

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body: message,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            vibrate: [200, 100, 200],
            data: { url: actionUrl },
            tag: String(tag),
            renotify: true,
          });
          return true;
        }
      }

      // Desktop Notification fallback
      const notif = new window.Notification(title, {
        body: message,
        icon: '/icons/icon-192.png',
        data: { url: actionUrl },
        tag: String(tag),
      });

      notif.onclick = function (e) {
        e.preventDefault();
        window.focus();
        if (actionUrl && window.location.pathname !== actionUrl) {
          window.location.href = actionUrl;
        }
        notif.close();
      };

      return true;
    } catch (err) {
      console.warn('[Dwellio] Native notification send failed:', err);
      return false;
    }
  }, []);

  // ─── Fetch notifications from backend API ────────────
  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      return;
    }
    try {
      const data = await api.get('/notifications');
      if (Array.isArray(data)) {
        setNotifications(data);
      }
    } catch (err) {
      // User may not be in a household yet
      console.warn('[Dwellio] Failed to load notifications:', err.message);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // ─── Real-time Socket.IO Connection ──────────────────
  useEffect(() => {
    if (!isAuthenticated) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const token = localStorage.getItem('dwellio_token');
    if (!token) return;

    // Determine Socket Server URL (origin of API_BASE)
    let socketUrl = 'http://localhost:5000';
    try {
      const parsed = new URL(API_BASE);
      socketUrl = parsed.origin;
    } catch {
      // fallback
    }

    const socket = io(socketUrl, {
      auth: { token },
      query: { token },
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Socket.IO] Connected to server');
    });

    // Handle incoming real-time notifications
    socket.on('notification:new', (newNotif) => {
      console.log('[Socket.IO] New notification received:', newNotif);
      setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);

      // Display floating in-app banner
      setActiveToast(newNotif);
      setTimeout(() => {
        setActiveToast((prev) => (prev?.id === newNotif.id ? null : prev));
      }, 4500);

      // Trigger native OS notification
      sendNativeNotification({
        title: newNotif.title,
        message: newNotif.message,
        actionUrl: newNotif.actionUrl || '/',
        tag: newNotif.id,
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, sendNativeNotification]);

  // ─── Read / Delete API Actions ───────────────────────
  const markAsRead = useCallback(async (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    try {
      await api.patch(`/notifications/${notificationId}/read`);
    } catch (err) {
      console.warn('[Dwellio] Error marking notification read:', err);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await api.patch('/notifications/read-all');
    } catch (err) {
      console.warn('[Dwellio] Error marking all notifications read:', err);
    }
  }, []);

  const deleteNotification = useCallback(async (notificationId) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    try {
      await api.delete(`/notifications/${notificationId}`);
    } catch (err) {
      console.warn('[Dwellio] Error deleting notification:', err);
    }
  }, []);

  const clearAllNotifications = useCallback(async () => {
    setNotifications([]);
    try {
      await api.delete('/notifications/clear-all');
    } catch (err) {
      console.warn('[Dwellio] Error clearing notifications:', err);
    }
  }, []);

  // In-app test trigger (simulates an incoming notification)
  const notifyHousehold = useCallback(({
    actorId = 'flatmate',
    actorName = 'Flatmate',
    type = 'general',
    title,
    message,
    entityId = Date.now(),
    entityType = type,
    actionUrl = '/',
  }) => {
    const fakeNotif = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      actorId,
      actorName,
      type,
      title,
      message,
      entityId,
      entityType,
      isRead: false,
      createdAt: Date.now(),
      actionUrl,
    };

    setNotifications((prev) => [fakeNotif, ...prev]);
    setActiveToast(fakeNotif);
    setTimeout(() => {
      setActiveToast((prev) => (prev?.id === fakeNotif.id ? null : prev));
    }, 4500);

    sendNativeNotification({
      title: fakeNotif.title,
      message: fakeNotif.message,
      actionUrl: fakeNotif.actionUrl,
      tag: fakeNotif.id,
    });

    return [fakeNotif];
  }, [sendNativeNotification]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  const value = {
    notifications,
    unreadCount,
    isOpen,
    setIsOpen,
    openNotificationCenter: () => setIsOpen(true),
    closeNotificationCenter: () => setIsOpen(false),
    toggleNotificationCenter: () => setIsOpen((prev) => !prev),
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    notifyHousehold,
    activeToast,
    dismissToast: () => setActiveToast(null),
    nativePermission,
    requestNativePermission,
    sendNativeNotification,
    refetchNotifications: fetchNotifications,
    socket: socketRef.current,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within NotificationProvider');
  }
  return ctx;
}
