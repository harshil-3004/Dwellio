import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api, { API_BASE } from '../utils/api';
import { urlBase64ToUint8Array } from '../utils/constants';

const NotificationContext = createContext(null);

const SIMULATED_PRESETS = {
  expense_groceries: {
    actorName: 'Aarav',
    type: 'expense',
    title: '💰 Aarav added an expense',
    message: 'Supermarket Groceries · ₹1,650 (Your share: ₹412.50)',
    actionUrl: '/expenses',
  },
  expense_wifi: {
    actorName: 'Riya',
    type: 'expense',
    title: '💰 Riya added an expense',
    message: 'Fiber WiFi Bill · ₹999 (Your share: ₹249.75)',
    actionUrl: '/expenses',
  },
  chore_assign: {
    actorName: 'Riya',
    type: 'chore',
    title: '🧹 Riya assigned you a chore',
    message: 'Clean kitchen counter · Scheduled for today',
    actionUrl: '/chores',
  },
  chore_complete: {
    actorName: 'Dev',
    type: 'chore',
    title: '🧹 Dev completed a chore',
    message: '"Take out trash & recycling" · Marked as done',
    actionUrl: '/chores',
  },
  shopping_add: {
    actorName: 'Aarav',
    type: 'shopping',
    title: '🛒 Aarav added an item',
    message: 'Dishwashing liquid · Added to shared shopping list',
    actionUrl: '/shopping',
  },
  shopping_bought: {
    actorName: 'Dev',
    type: 'shopping',
    title: '🛒 Dev marked "Eggs & Yogurt" as purchased',
    message: 'Item checked off the shopping list.',
    actionUrl: '/shopping',
  },
  bill_paid: {
    actorName: 'Aarav',
    type: 'bill',
    title: '📄 Aarav marked a bill as paid',
    message: 'Gas Bill (₹320) has been marked as settled.',
    actionUrl: '/bills',
  },
  announcement: {
    actorName: 'Riya',
    type: 'announcement',
    title: '📢 Riya posted an announcement',
    message: 'Water maintenance today 2–4 PM. Please store water.',
    actionUrl: '/people',
  },
};

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeToast, setActiveToast] = useState(null);
  const [socket, setSocket] = useState(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const socketRef = useRef(null);

  const pushSupported =
    typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

  const [nativePermission, setNativePermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  useEffect(() => {
    const syncPermission = () => {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setNativePermission(Notification.permission);
      }
    };
    window.addEventListener('focus', syncPermission);
    return () => window.removeEventListener('focus', syncPermission);
  }, []);

  useEffect(() => {
    if (!pushSupported || !isAuthenticated) return;
    let active = true;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (active) setPushSubscribed(Boolean(sub));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pushSupported, isAuthenticated]);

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

  const subscribeToPush = useCallback(async () => {
    if (!pushSupported) {
      throw new Error('Background Web Push is not supported in this browser.');
    }
    const perm = await requestNativePermission();
    if (perm !== 'granted') {
      throw new Error('Notification permission must be granted to enable background push.');
    }

    const keyData = await api.get('/notifications/vapid-public-key');
    if (!keyData?.publicKey) {
      throw new Error('Server VAPID key is not configured.');
    }

    const reg = await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });
    }

    await api.post('/notifications/subscribe', {
      subscription: subscription.toJSON(),
    });
    setPushSubscribed(true);
    return true;
  }, [pushSupported, requestNativePermission]);

  const unsubscribeFromPush = useCallback(async () => {
    if (!pushSupported) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.getSubscription();
      if (subscription) {
        await api.delete('/notifications/subscribe', { endpoint: subscription.endpoint }).catch(() => {});
        await subscription.unsubscribe();
      }
      setPushSubscribed(false);
    } catch (err) {
      console.warn('[Dwellio] Unsubscribe push error:', err);
    }
  }, [pushSupported]);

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

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated || !user?.household) {
      setNotifications([]);
      return;
    }
    try {
      const data = await api.get('/notifications');
      if (Array.isArray(data)) {
        setNotifications(data);
      }
    } catch (err) {
      console.warn('[Dwellio] Failed to load notifications:', err.message);
    }
  }, [isAuthenticated, user?.household]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchNotifications();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchNotifications]);

  // Real-time Socket.IO Connection
  useEffect(() => {
    if (!isAuthenticated) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      const clearTimer = setTimeout(() => setSocket(null), 0);
      return () => clearTimeout(clearTimer);
    }

    const token = localStorage.getItem('dwellio_token');
    if (!token) return;

    let socketUrl = 'http://127.0.0.1:5000';
    try {
      const parsed = new URL(API_BASE);
      socketUrl = parsed.origin;
    } catch {
      // fallback
    }

    const clientSocket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socketRef.current = clientSocket;
    const setTimer = setTimeout(() => setSocket(clientSocket), 0);

    clientSocket.on('notification:new', (newNotif) => {
      setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);

      setActiveToast(newNotif);
      setTimeout(() => {
        setActiveToast((prev) => (prev?.id === newNotif.id ? null : prev));
      }, 4500);

      sendNativeNotification({
        title: newNotif.title,
        message: newNotif.message,
        actionUrl: newNotif.actionUrl || '/',
        tag: newNotif.id,
      });
    });

    return () => {
      clearTimeout(setTimer);
      clientSocket.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  }, [isAuthenticated, sendNativeNotification]);

  const syncHouseholdSocket = useCallback(() => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('household:sync');
    }
  }, []);

  const isLocalSimulatedId = (id) => String(id).startsWith('notif_');

  const markAsRead = useCallback(async (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    if (isLocalSimulatedId(notificationId)) return;
    try {
      await api.patch(`/notifications/${notificationId}/read`);
    } catch (err) {
      console.warn('[Dwellio] Error marking notification read:', err.message);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (!user?.household) return;
    try {
      await api.patch('/notifications/read-all');
    } catch (err) {
      console.warn('[Dwellio] Error marking all notifications read:', err.message);
    }
  }, [user?.household]);

  const deleteNotification = useCallback(async (notificationId) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    if (isLocalSimulatedId(notificationId)) return;
    try {
      await api.delete(`/notifications/${notificationId}`);
    } catch (err) {
      console.warn('[Dwellio] Error deleting notification:', err.message);
    }
  }, []);

  const clearAllNotifications = useCallback(async () => {
    setNotifications([]);
    if (!user?.household) return;
    try {
      await api.delete('/notifications/clear-all');
    } catch (err) {
      console.warn('[Dwellio] Error clearing notifications:', err.message);
    }
  }, [user?.household]);

  const notifyHousehold = useCallback(
    ({
      actorId = 'flatmate',
      actorName = 'Flatmate',
      type = 'general',
      title,
      message,
      entityId = Date.now(),
      entityType = type,
      actionUrl = '/',
    }) => {
      if (!import.meta.env.DEV) return [];
      const fakeNotif = {
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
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
    },
    [sendNativeNotification]
  );

  const simulateActivity = useCallback(
    (presetKey) => {
      if (!import.meta.env.DEV) return [];
      const preset = SIMULATED_PRESETS[presetKey];
      if (!preset) return [];
      return notifyHousehold(preset);
    },
    [notifyHousehold]
  );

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
    simulateActivity,
    activeToast,
    dismissToast: () => setActiveToast(null),
    nativePermission,
    requestNativePermission,
    sendNativeNotification,
    pushSupported,
    pushSubscribed,
    subscribeToPush,
    unsubscribeFromPush,
    refetchNotifications: fetchNotifications,
    syncHouseholdSocket,
    socket,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within NotificationProvider');
  }
  return ctx;
}
