import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bell, CheckCheck, Trash2, X, ChevronRight, 
  Receipt, CheckSquare, ShoppingCart, FileText, 
  Megaphone, Sparkles, Filter, CheckCircle2, Circle
} from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import Avatar from './Avatar';
import './NotificationCenter.css';

// Helper to format relative time
function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Recently';
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / (1000 * 60));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

// Group notifications by relative date bucket
function groupNotifications(notifs) {
  const now = Date.now();
  const ONE_DAY = 24 * 60 * 60 * 1000;

  const groups = {
    today: [],
    yesterday: [],
    earlier: [],
  };

  notifs.forEach(item => {
    const diff = now - item.createdAt;
    if (diff < ONE_DAY) {
      groups.today.push(item);
    } else if (diff < 2 * ONE_DAY) {
      groups.yesterday.push(item);
    } else {
      groups.earlier.push(item);
    }
  });

  return groups;
}

export default function NotificationCenter() {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    isOpen,
    closeNotificationCenter,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    simulateActivity,
    activeToast,
    dismissToast,
    nativePermission,
    requestNativePermission,
  } = useNotification();

  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'unread' | 'expense' | 'chore' | 'shopping' | 'bill'
  const [showSimulator, setShowSimulator] = useState(false);

  const handleEnableNative = async () => {
    await requestNativePermission();
  };

  // Filter notifications by active tab
  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      if (activeTab === 'all') return true;
      if (activeTab === 'unread') return !n.isRead;
      return n.type === activeTab;
    });
  }, [notifications, activeTab]);

  const grouped = useMemo(() => groupNotifications(filteredNotifications), [filteredNotifications]);

  const handleNotificationClick = (notif) => {
    markAsRead(notif.id);
    closeNotificationCenter();
    if (notif.actionUrl) {
      navigate(notif.actionUrl);
    }
  };

  // Icon mapping helper
  const getTypeIcon = (type) => {
    switch (type) {
      case 'expense':
        return <Receipt size={14} className="notif-badge-icon notif-badge-icon--expense" />;
      case 'chore':
        return <CheckSquare size={14} className="notif-badge-icon notif-badge-icon--chore" />;
      case 'shopping':
        return <ShoppingCart size={14} className="notif-badge-icon notif-badge-icon--shopping" />;
      case 'bill':
        return <FileText size={14} className="notif-badge-icon notif-badge-icon--bill" />;
      case 'announcement':
        return <Megaphone size={14} className="notif-badge-icon notif-badge-icon--announcement" />;
      default:
        return <Bell size={14} className="notif-badge-icon" />;
    }
  };

  return (
    <>
      {/* Floating In-App Toast Banner when active flatmate activity occurs */}
      <AnimatePresence>
        {activeToast && !isOpen && (
          <motion.div
            className="notif-floating-toast"
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={() => handleNotificationClick(activeToast)}
          >
            <div className="notif-floating-toast__content">
              <div className="notif-floating-toast__avatar-wrap">
                <Avatar name={activeToast.actorName} size="sm" />
                <span className={`notif-floating-toast__type notif-floating-toast__type--${activeToast.type}`}>
                  {getTypeIcon(activeToast.type)}
                </span>
              </div>
              <div className="notif-floating-toast__text">
                <p className="notif-floating-toast__title">{activeToast.title}</p>
                <p className="notif-floating-toast__desc">{activeToast.message}</p>
              </div>
            </div>
            <button
              className="notif-floating-toast__close"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast();
              }}
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Drawer Overlay */}
      <AnimatePresence>
        {isOpen && (
          <div className="notif-center-overlay" onClick={closeNotificationCenter}>
            <motion.aside
              className="notif-center-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="notif-header">
                <div className="notif-header__title-wrap">
                  <div className="notif-header__icon">
                    <Bell size={18} />
                  </div>
                  <div>
                    <h2 className="notif-header__title">Flat Notifications</h2>
                    <p className="notif-header__subtitle">
                      {unreadCount > 0 ? `${unreadCount} unread activity updates` : 'All caught up'}
                    </p>
                  </div>
                </div>
                <div className="notif-header__actions">
                  {unreadCount > 0 && (
                    <button
                      className="notif-header__btn notif-header__btn--read-all"
                      onClick={markAllAsRead}
                      title="Mark all as read"
                    >
                      <CheckCheck size={15} />
                      <span>Read all</span>
                    </button>
                  )}
                  <button
                    className="notif-header__btn notif-header__btn--close"
                    onClick={closeNotificationCenter}
                    aria-label="Close notifications"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Native OS Notification Permission Banner */}
              {nativePermission !== 'granted' && (
                <div style={{
                  padding: '10px 16px',
                  background: 'rgba(217, 119, 87, 0.1)',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                    <Bell size={14} style={{ color: 'var(--terracotta)', flexShrink: 0 }} />
                    <p style={{ fontSize: 11, color: 'var(--charcoal)', margin: 0, lineHeight: 1.3 }}>
                      Enable <strong>real OS banners</strong> on your device
                    </p>
                  </div>
                  <button
                    className="btn btn--primary btn--sm"
                    onClick={handleEnableNative}
                    style={{ padding: '4px 10px', fontSize: 11, fontWeight: 700, borderRadius: 6, flexShrink: 0 }}
                  >
                    Allow
                  </button>
                </div>
              )}

              {/* Simulator Bar Toggle for quick demonstration */}
              <div className="notif-sim-toggle-wrap">
                <button
                  className={`notif-sim-toggle ${showSimulator ? 'notif-sim-toggle--active' : ''}`}
                  onClick={() => setShowSimulator(prev => !prev)}
                >
                  <Sparkles size={14} className="notif-sim-icon" />
                  <span>Simulate Flatmate Activity</span>
                  <ChevronRight size={14} className={`notif-sim-chevron ${showSimulator ? 'rotated' : ''}`} />
                </button>

                <AnimatePresence>
                  {showSimulator && (
                    <motion.div
                      className="notif-sim-panel"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <p className="notif-sim-desc">
                        Trigger live actions from other flatmates to test real-time notification delivery:
                      </p>
                      <div className="notif-sim-grid">
                        <button
                          className="notif-sim-btn notif-sim-btn--expense"
                          onClick={() => simulateActivity('expense_groceries')}
                        >
                          💰 <strong>Aarav</strong> added ₹1,650 Groceries
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--expense"
                          onClick={() => simulateActivity('expense_wifi')}
                        >
                          💰 <strong>Riya</strong> added ₹999 WiFi
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--chore"
                          onClick={() => simulateActivity('chore_assign')}
                        >
                          🧹 <strong>Riya</strong> assigned chore to you
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--chore"
                          onClick={() => simulateActivity('chore_complete')}
                        >
                          🧹 <strong>Dev</strong> completed Trash chore
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--shopping"
                          onClick={() => simulateActivity('shopping_add')}
                        >
                          🛒 <strong>Aarav</strong> added Dishwashing liquid
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--shopping"
                          onClick={() => simulateActivity('shopping_bought')}
                        >
                          🛒 <strong>Dev</strong> bought Eggs & Yogurt
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--bill"
                          onClick={() => simulateActivity('bill_paid')}
                        >
                          📄 <strong>Aarav</strong> paid Gas Bill
                        </button>
                        <button
                          className="notif-sim-btn notif-sim-btn--announcement"
                          onClick={() => simulateActivity('announcement')}
                        >
                          📢 <strong>Riya</strong> posted notice
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Tabs */}
              <div className="notif-tabs">
                <button
                  className={`notif-tab ${activeTab === 'all' ? 'notif-tab--active' : ''}`}
                  onClick={() => setActiveTab('all')}
                >
                  All ({notifications.length})
                </button>
                <button
                  className={`notif-tab ${activeTab === 'unread' ? 'notif-tab--active' : ''}`}
                  onClick={() => setActiveTab('unread')}
                >
                  Unread {unreadCount > 0 && <span className="notif-tab-badge">{unreadCount}</span>}
                </button>
                <button
                  className={`notif-tab ${activeTab === 'expense' ? 'notif-tab--active' : ''}`}
                  onClick={() => setActiveTab('expense')}
                >
                  Expenses
                </button>
                <button
                  className={`notif-tab ${activeTab === 'chore' ? 'notif-tab--active' : ''}`}
                  onClick={() => setActiveTab('chore')}
                >
                  Chores
                </button>
                <button
                  className={`notif-tab ${activeTab === 'shopping' ? 'notif-tab--active' : ''}`}
                  onClick={() => setActiveTab('shopping')}
                >
                  Market
                </button>
                <button
                  className={`notif-tab ${activeTab === 'bill' ? 'notif-tab--active' : ''}`}
                  onClick={() => setActiveTab('bill')}
                >
                  Bills
                </button>
              </div>

              {/* Notification Content List */}
              <div className="notif-body">
                {filteredNotifications.length === 0 ? (
                  <div className="notif-empty">
                    <div className="notif-empty__icon">
                      <CheckCircle2 size={36} />
                    </div>
                    <h3 className="notif-empty__title">All caught up!</h3>
                    <p className="notif-empty__desc">
                      {activeTab === 'unread'
                        ? 'You have read all notifications for your flat.'
                        : 'No activity found in this category. When flatmates log expenses, complete chores or add shopping items, they will appear here.'}
                    </p>
                  </div>
                ) : (
                  <div className="notif-groups">
                    {/* Today */}
                    {grouped.today.length > 0 && (
                      <div className="notif-group">
                        <h4 className="notif-group__title">Today</h4>
                        <div className="notif-list">
                          {grouped.today.map((notif) => (
                            <NotificationItem
                              key={notif.id}
                              notif={notif}
                              getTypeIcon={getTypeIcon}
                              onItemClick={handleNotificationClick}
                              onToggleRead={markAsRead}
                              onDelete={deleteNotification}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Yesterday */}
                    {grouped.yesterday.length > 0 && (
                      <div className="notif-group">
                        <h4 className="notif-group__title">Yesterday</h4>
                        <div className="notif-list">
                          {grouped.yesterday.map((notif) => (
                            <NotificationItem
                              key={notif.id}
                              notif={notif}
                              getTypeIcon={getTypeIcon}
                              onItemClick={handleNotificationClick}
                              onToggleRead={markAsRead}
                              onDelete={deleteNotification}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Earlier */}
                    {grouped.earlier.length > 0 && (
                      <div className="notif-group">
                        <h4 className="notif-group__title">Earlier</h4>
                        <div className="notif-list">
                          {grouped.earlier.map((notif) => (
                            <NotificationItem
                              key={notif.id}
                              notif={notif}
                              getTypeIcon={getTypeIcon}
                              onItemClick={handleNotificationClick}
                              onToggleRead={markAsRead}
                              onDelete={deleteNotification}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              {notifications.length > 0 && (
                <div className="notif-footer">
                  <button className="notif-footer__clear" onClick={clearAllNotifications}>
                    <Trash2 size={13} />
                    <span>Clear notification history</span>
                  </button>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function NotificationItem({ notif, getTypeIcon, onItemClick, onToggleRead, onDelete }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={`notif-card ${!notif.isRead ? 'notif-card--unread' : ''}`}
      onClick={() => onItemClick(notif)}
    >
      <div className="notif-card__avatar-col">
        <div className="notif-card__avatar-wrap">
          <Avatar name={notif.actorName} size="md" />
          <span className={`notif-card__type-badge notif-card__type-badge--${notif.type}`}>
            {getTypeIcon(notif.type)}
          </span>
        </div>
      </div>

      <div className="notif-card__content">
        <div className="notif-card__top">
          <p className="notif-card__title">{notif.title}</p>
          <span className="notif-card__time">{formatRelativeTime(notif.createdAt)}</span>
        </div>
        <p className="notif-card__message">{notif.message}</p>
      </div>

      <div className="notif-card__actions" onClick={(e) => e.stopPropagation()}>
        {!notif.isRead && (
          <button
            className="notif-card__action-btn"
            onClick={() => onToggleRead(notif.id)}
            title="Mark as read"
            aria-label="Mark as read"
          >
            <span className="notif-card__unread-dot" />
          </button>
        )}
        <button
          className="notif-card__action-btn notif-card__action-btn--delete"
          onClick={() => onDelete(notif.id)}
          title="Delete notification"
          aria-label="Delete"
        >
          <X size={14} />
        </button>
      </div>
    </motion.div>
  );
}
