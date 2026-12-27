import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  ChevronRight,
  Receipt,
  CheckSquare,
  ShoppingCart,
  FileText,
  Megaphone,
  Sparkles,
  CheckCircle2,
  UtensilsCrossed,
} from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import Button from '../ds/Button';
import Avatar from './Avatar';

const TYPE_BG = {
  expense: 'bg-[#0F4C45]',
  chore: 'bg-[#15734E]',
  shopping: 'bg-[#B84E21]',
  bill: 'bg-[#8F5B00]',
  announcement: 'bg-[#5B4B8A]',
  meal: 'bg-[#28666E]',
};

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

function groupNotifications(notifs) {
  const now = Date.now();
  const ONE_DAY = 24 * 60 * 60 * 1000;
  const groups = { today: [], yesterday: [], earlier: [] };
  notifs.forEach((item) => {
    const diff = now - item.createdAt;
    if (diff < ONE_DAY) groups.today.push(item);
    else if (diff < 2 * ONE_DAY) groups.yesterday.push(item);
    else groups.earlier.push(item);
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
    pushSupported,
    pushSubscribed,
    subscribeToPush,
  } = useNotification();

  const [activeTab, setActiveTab] = useState('all');
  const [showSimulator, setShowSimulator] = useState(false);

  const handleEnableNative = async () => {
    if (pushSupported && !pushSubscribed) {
      try {
        await subscribeToPush();
        return;
      } catch {
        // fallback to native permission prompt
      }
    }
    await requestNativePermission();
  };

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (activeTab === 'all') return true;
      if (activeTab === 'unread') return !n.isRead;
      return n.type === activeTab;
    });
  }, [notifications, activeTab]);

  const grouped = useMemo(() => groupNotifications(filteredNotifications), [filteredNotifications]);

  const handleNotificationClick = (notif) => {
    markAsRead(notif.id);
    closeNotificationCenter();
    if (notif.actionUrl) navigate(notif.actionUrl);
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'expense': return <Receipt size={11} />;
      case 'chore': return <CheckSquare size={11} />;
      case 'shopping': return <ShoppingCart size={11} />;
      case 'bill': return <FileText size={11} />;
      case 'announcement': return <Megaphone size={11} />;
      case 'meal': return <UtensilsCrossed size={11} />;
      default: return <Bell size={11} />;
    }
  };

  return (
    <>
      {/* Live activity toast banner */}
      <AnimatePresence>
        {activeToast && !isOpen && (
          <motion.div
            className="fixed top-[calc(14px+env(safe-area-inset-top,0px))] left-3 right-3 md:left-auto md:right-6 md:top-5 md:w-[390px] z-[10000] bg-card text-card-foreground border border-border rounded-[16px] px-3.5 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.2)] flex items-center justify-between gap-3 cursor-pointer"
            initial={{ opacity: 0, y: -32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', damping: 24, stiffness: 280 }}
            onClick={() => handleNotificationClick(activeToast)}
            role="status"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative shrink-0">
                <Avatar name={activeToast.actorName} size="sm" />
                <span
                  className={`absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full text-white flex items-center justify-center ring-2 ring-card ${
                    TYPE_BG[activeToast.type] || 'bg-primary'
                  }`}
                >
                  {getTypeIcon(activeToast.type)}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-foreground m-0 truncate">{activeToast.title}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5 truncate">{activeToast.message}</p>
              </div>
            </div>
            <button
              type="button"
              className="min-w-[36px] min-h-[36px] -mr-1 text-muted-foreground rounded-full flex items-center justify-center hover:bg-secondary hover:text-foreground transition-colors shrink-0 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast();
              }}
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-over drawer */}
      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px] z-[9999] flex justify-end"
            onClick={closeNotificationCenter}
          >
            <motion.aside
              className="w-full max-w-[440px] h-screen h-dvh bg-background flex flex-col shadow-[-14px_0_44px_rgba(0,0,0,0.22)] border-l border-border overflow-hidden"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Flat Notifications"
            >
              <div className="px-5 pt-[calc(16px+env(safe-area-inset-top,0px))] pb-4 bg-card border-b border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-[12px] bg-[var(--brand-soft)] text-primary flex items-center justify-center shrink-0">
                    <Bell size={18} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-[18px] font-bold text-foreground m-0 tracking-[-0.02em] truncate">
                      Flat notifications
                    </h2>
                    <p className="text-[12.5px] text-muted-foreground mt-0.5 tabular-nums">
                      {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {unreadCount > 0 && (
                    <Button variant="soft" size="sm" onClick={markAllAsRead} title="Mark all as read">
                      <CheckCheck size={15} />
                      <span className="hidden min-[380px]:inline">Read all</span>
                    </Button>
                  )}
                  <button
                    type="button"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] -mr-2 rounded-full flex items-center justify-center text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
                    onClick={closeNotificationCenter}
                    aria-label="Close notifications"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {(nativePermission !== 'granted' || (pushSupported && !pushSubscribed)) && (
                <div className="px-4 py-3 bg-[var(--accent-soft)] border-b border-border flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Bell size={15} className="text-accent shrink-0" />
                    <p className="text-[12px] text-foreground m-0 leading-snug">
                      Enable <strong>background push & OS alerts</strong> on this device
                    </p>
                  </div>
                  <Button variant="primary" size="sm" onClick={handleEnableNative}>
                    Allow
                  </Button>
                </div>
              )}

              {import.meta.env.DEV && (
                <div className="bg-card border-b border-border px-4 py-2.5">
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-3 min-h-[40px] rounded-[12px] bg-[var(--accent-soft)] text-accent text-[12.5px] font-semibold border border-accent/20 hover:brightness-95 transition-all cursor-pointer"
                    onClick={() => setShowSimulator((prev) => !prev)}
                  >
                    <Sparkles size={14} />
                    <span className="flex-1 text-left">Simulate flatmate activity (dev)</span>
                    <ChevronRight
                      size={15}
                      className={`transition-transform duration-200 ${showSimulator ? 'rotate-90' : ''}`}
                    />
                  </button>

                  <AnimatePresence>
                    {showSimulator && (
                      <motion.div
                        className="overflow-hidden pt-2.5"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <p className="text-[11.5px] text-muted-foreground mb-2">
                          Trigger local test notifications in development mode:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-1">
                          {[
                            { key: 'expense_groceries', text: <><strong>Aarav</strong> added ₹1,650 Groceries</> },
                            { key: 'expense_wifi', text: <><strong>Riya</strong> added ₹999 WiFi</> },
                            { key: 'chore_assign', text: <><strong>Riya</strong> assigned chore to you</> },
                            { key: 'chore_complete', text: <><strong>Dev</strong> completed Trash chore</> },
                            { key: 'shopping_add', text: <><strong>Aarav</strong> added Dishwashing liquid</> },
                            { key: 'shopping_bought', text: <><strong>Dev</strong> bought Eggs & Yogurt</> },
                            { key: 'bill_paid', text: <><strong>Aarav</strong> paid Gas Bill</> },
                            { key: 'announcement', text: <><strong>Riya</strong> posted notice</> },
                          ].map((sim) => (
                            <button
                              key={sim.key}
                              type="button"
                              className="text-left px-3 py-2 rounded-[10px] bg-secondary border border-border text-[11.5px] text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer"
                              onClick={() => simulateActivity(sim.key)}
                            >
                              {sim.text}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Filter tabs */}
              <div className="flex items-center gap-1.5 px-4 py-2.5 bg-card border-b border-border overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {[
                  { key: 'all', label: `All (${notifications.length})` },
                  { key: 'unread', label: 'Unread', badge: unreadCount },
                  { key: 'expense', label: 'Expenses' },
                  { key: 'bill', label: 'Bills' },
                  { key: 'meal', label: 'Meals' },
                  { key: 'chore', label: 'Chores' },
                  { key: 'shopping', label: 'Market' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`min-h-[36px] px-3 py-1 rounded-full text-[12.5px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
                      activeTab === t.key
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                    }`}
                    onClick={() => setActiveTab(t.key)}
                  >
                    <span>{t.label}</span>
                    {t.badge > 0 && (
                      <span className="bg-accent text-accent-foreground text-[10px] font-extrabold px-1.5 py-0.5 rounded-full tabular-nums">
                        {t.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
                {filteredNotifications.length === 0 ? (
                  <div className="text-center py-14 px-5 flex flex-col items-center justify-center my-auto">
                    <div className="w-14 h-14 rounded-[18px] bg-[var(--success-soft)] text-success flex items-center justify-center mb-4">
                      <CheckCircle2 size={30} />
                    </div>
                    <h3 className="font-display text-[18px] font-bold text-foreground mb-1.5">
                      All caught up
                    </h3>
                    <p className="text-[13px] text-muted-foreground max-w-[280px] leading-relaxed">
                      {activeTab === 'unread'
                        ? 'You have read all notifications for your flat.'
                        : 'No activity found in this category yet. Updates from your flatmates will show up here.'}
                    </p>
                  </div>
                ) : (
                  [
                    { label: 'Today', items: grouped.today },
                    { label: 'Yesterday', items: grouped.yesterday },
                    { label: 'Earlier', items: grouped.earlier },
                  ].map(
                    (grp) =>
                      grp.items.length > 0 && (
                        <div key={grp.label}>
                          <h4 className="text-[12px] font-semibold text-muted-foreground mb-2 ml-1">
                            {grp.label}
                          </h4>
                          <div className="flex flex-col gap-2">
                            {grp.items.map((notif) => (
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
                      )
                  )
                )}
              </div>

              {notifications.length > 0 && (
                <div className="px-5 py-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] bg-card border-t border-border flex justify-center">
                  <Button variant="ghost" size="sm" onClick={clearAllNotifications} className="hover:text-danger">
                    <Trash2 size={14} />
                    <span>Clear notification history</span>
                  </Button>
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
      exit={{ opacity: 0, x: 18 }}
      className={`bg-card border border-border rounded-[16px] px-3.5 py-3 flex items-start gap-3 cursor-pointer transition-colors hover:border-primary/45 ${
        !notif.isRead ? 'border-l-[3px] border-l-accent' : ''
      }`}
      onClick={() => onItemClick(notif)}
    >
      <div className="relative shrink-0 mt-0.5">
        <Avatar name={notif.actorName} size="md" />
        <span
          className={`absolute -bottom-[3px] -right-[3px] w-[18px] h-[18px] rounded-full flex items-center justify-center ring-2 ring-card text-white ${
            TYPE_BG[notif.type] || 'bg-primary'
          }`}
        >
          {getTypeIcon(notif.type)}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-0.5">
          <p className="text-[13.5px] font-bold text-foreground m-0 leading-snug">{notif.title}</p>
          <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap shrink-0 tabular-nums">
            {formatRelativeTime(notif.createdAt)}
          </span>
        </div>
        <p
          className={`text-[12.5px] m-0 leading-snug break-words ${
            !notif.isRead ? 'text-foreground' : 'text-muted-foreground'
          }`}
        >
          {notif.message}
        </p>
      </div>

      <div
        className="flex flex-col items-center gap-1 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {!notif.isRead && (
          <button
            type="button"
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-secondary cursor-pointer"
            onClick={() => onToggleRead(notif.id)}
            title="Mark as read"
            aria-label="Mark as read"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-accent" />
          </button>
        )}
        <button
          type="button"
          className="w-8 h-8 rounded-lg text-muted-foreground flex items-center justify-center hover:bg-secondary hover:text-danger transition-colors cursor-pointer"
          onClick={() => onDelete(notif.id)}
          title="Delete notification"
          aria-label="Delete"
        >
          <X size={15} />
        </button>
      </div>
    </motion.div>
  );
}
