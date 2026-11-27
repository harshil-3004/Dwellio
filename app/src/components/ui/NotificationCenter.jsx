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
import { ui } from '../../utils/styles';
import Avatar from './Avatar';

const TYPE_BG = {
  expense: 'bg-[#243B36]',
  chore: 'bg-[#6F8F72]',
  shopping: 'bg-[#D97757]',
  bill: 'bg-[#D5A34A]',
  announcement: 'bg-[#6B4A8B]',
  meal: 'bg-[#4A7C6A]',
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
    if (notif.actionUrl) {
      navigate(notif.actionUrl);
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'expense':
        return <Receipt size={11} />;
      case 'chore':
        return <CheckSquare size={11} />;
      case 'shopping':
        return <ShoppingCart size={11} />;
      case 'bill':
        return <FileText size={11} />;
      case 'announcement':
        return <Megaphone size={11} />;
      case 'meal':
        return <UtensilsCrossed size={11} />;
      default:
        return <Bell size={11} />;
    }
  };

  return (
    <>
      <AnimatePresence>
        {activeToast && !isOpen && (
          <motion.div
            className="fixed top-[18px] left-[18px] right-[18px] md:left-auto md:right-6 md:top-6 md:w-[380px] max-w-[400px] mx-auto z-[10000] bg-card text-foreground border border-border rounded-2xl px-3.5 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.18),0_2px_6px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3 cursor-pointer backdrop-blur-md"
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            onClick={() => handleNotificationClick(activeToast)}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative shrink-0">
                <Avatar name={activeToast.actorName} size="sm" />
                <span
                  className={`absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full text-white flex items-center justify-center border-[1.5px] border-card ${
                    TYPE_BG[activeToast.type] || 'bg-forest'
                  }`}
                >
                  {getTypeIcon(activeToast.type)}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-charcoal m-0 truncate">{activeToast.title}</p>
                <p className="text-[12px] text-sage-gray mt-0.5 truncate">{activeToast.message}</p>
              </div>
            </div>
            <button
              type="button"
              className="text-sage-gray p-1 rounded-full flex items-center justify-center hover:bg-secondary hover:text-charcoal transition-all duration-150 shrink-0"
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

      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[9999] flex justify-end"
            onClick={closeNotificationCenter}
          >
            <motion.aside
              className="w-full max-w-[440px] h-screen h-dvh bg-background flex flex-col shadow-[-10px_0_40px_rgba(0,0,0,0.25)] border-l border-border overflow-hidden"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-[18px] bg-card border-b border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-[38px] h-[38px] rounded-xl bg-secondary text-forest flex items-center justify-center shrink-0">
                    <Bell size={18} />
                  </div>
                  <div>
                    <h2 className="text-[17px] font-extrabold text-charcoal m-0 tracking-[-0.3px]">
                      Flat Notifications
                    </h2>
                    <p className="text-[12px] text-sage-gray mt-px">
                      {unreadCount > 0 ? `${unreadCount} unread activity updates` : 'All caught up'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold bg-secondary text-forest hover:bg-border transition-all duration-150"
                      onClick={markAllAsRead}
                      title="Mark all as read"
                    >
                      <CheckCheck size={15} />
                      <span>Read all</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="p-1.5 rounded-full text-sage-gray hover:bg-secondary hover:text-charcoal transition-all duration-150"
                    onClick={closeNotificationCenter}
                    aria-label="Close notifications"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {(nativePermission !== 'granted' || (pushSupported && !pushSubscribed)) && (
                <div className="px-4 py-2.5 bg-terracotta/10 border-b border-border flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Bell size={14} className="text-terracotta shrink-0" />
                    <p className="text-[11px] text-charcoal m-0 leading-[1.3]">
                      Enable <strong>background push & OS alerts</strong> on this device
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`${ui.btnPrimary} !px-2.5 !py-1 !text-[11px] !font-bold !rounded-md shrink-0`}
                    onClick={handleEnableNative}
                  >
                    Allow
                  </button>
                </div>
              )}

              {import.meta.env.DEV && (
                <div className="bg-card border-b border-border px-4 py-2">
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] bg-terracotta/10 hover:bg-terracotta/15 text-terracotta text-[12px] font-bold border border-terracotta/20 transition-all duration-150"
                    onClick={() => setShowSimulator((prev) => !prev)}
                  >
                    <Sparkles size={14} />
                    <span className="flex-1 text-left">Simulate Flatmate Activity (Dev)</span>
                    <ChevronRight
                      size={14}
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
                        <p className="text-[11px] text-sage-gray mb-2 leading-[1.35]">
                          Trigger local test notifications in development mode:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-1.5">
                          {[
                            { key: 'expense_groceries', text: <>💰 <strong>Aarav</strong> added ₹1,650 Groceries</> },
                            { key: 'expense_wifi', text: <>💰 <strong>Riya</strong> added ₹999 WiFi</> },
                            { key: 'chore_assign', text: <>🧹 <strong>Riya</strong> assigned chore to you</> },
                            { key: 'chore_complete', text: <>🧹 <strong>Dev</strong> completed Trash chore</> },
                            { key: 'shopping_add', text: <>🛒 <strong>Aarav</strong> added Dishwashing liquid</> },
                            { key: 'shopping_bought', text: <>🛒 <strong>Dev</strong> bought Eggs & Yogurt</> },
                            { key: 'bill_paid', text: <>📄 <strong>Aarav</strong> paid Gas Bill</> },
                            { key: 'announcement', text: <>📢 <strong>Riya</strong> posted notice</> },
                          ].map((sim) => (
                            <button
                              key={sim.key}
                              type="button"
                              className="text-left px-2.5 py-[7px] rounded-lg bg-secondary border border-border text-[11px] text-charcoal hover:bg-forest hover:text-white hover:border-forest transition-all duration-150 leading-[1.3]"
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
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all duration-150 shrink-0 ${
                      activeTab === t.key
                        ? 'bg-forest text-white'
                        : 'text-sage-gray hover:text-charcoal hover:bg-secondary'
                    }`}
                    onClick={() => setActiveTab(t.key)}
                  >
                    <span>{t.label}</span>
                    {t.badge > 0 && (
                      <span className="bg-terracotta text-white text-[10px] font-extrabold px-1.5 py-px rounded-full">
                        {t.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
                {filteredNotifications.length === 0 ? (
                  <div className="text-center py-[60px] px-5 flex flex-col items-center justify-center my-auto">
                    <div className="w-16 h-16 rounded-[20px] bg-success/15 text-success flex items-center justify-center mb-4">
                      <CheckCircle2 size={36} />
                    </div>
                    <h3 className="text-[17px] font-extrabold text-charcoal m-0 mb-1.5">All caught up!</h3>
                    <p className="text-[13px] text-sage-gray max-w-[280px] leading-[1.45] m-0">
                      {activeTab === 'unread'
                        ? 'You have read all notifications for your flat.'
                        : 'No activity found in this category. When flatmates log expenses, complete chores or add shopping items, they will appear here.'}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {[
                      { label: 'Today', items: grouped.today },
                      { label: 'Yesterday', items: grouped.yesterday },
                      { label: 'Earlier', items: grouped.earlier },
                    ].map(
                      (grp) =>
                        grp.items.length > 0 && (
                          <div key={grp.label}>
                            <h4 className="text-[11px] font-extrabold uppercase tracking-[0.8px] text-sage-gray mb-2.5 ml-1">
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
                    )}
                  </div>
                )}
              </div>

              {notifications.length > 0 && (
                <div className="px-5 py-3 bg-card border-t border-border flex justify-center">
                  <button
                    type="button"
                    className="flex items-center gap-1.5 text-sage-gray text-[12px] font-semibold px-3 py-1.5 rounded-lg hover:bg-secondary hover:text-danger transition-all duration-150"
                    onClick={clearAllNotifications}
                  >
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
      className={`bg-card border border-border rounded-[14px] px-3.5 py-3 flex items-start gap-3 cursor-pointer transition-all duration-150 hover:-translate-y-px hover:border-forest hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] ${
        !notif.isRead ? 'border-l-[3px] border-l-terracotta' : ''
      }`}
      onClick={() => onItemClick(notif)}
    >
      <div className="shrink-0">
        <div className="relative">
          <Avatar name={notif.actorName} size="md" />
          <span
            className={`absolute -bottom-[3px] -right-[3px] w-[18px] h-[18px] rounded-full flex items-center justify-center border-[1.5px] border-card text-white ${
              TYPE_BG[notif.type] || 'bg-forest'
            }`}
          >
            {getTypeIcon(notif.type)}
          </span>
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-[3px]">
          <p className="text-[13.5px] font-bold text-charcoal m-0 leading-[1.35]">{notif.title}</p>
          <span className="text-[11px] font-medium text-sage-gray whitespace-nowrap">
            {formatRelativeTime(notif.createdAt)}
          </span>
        </div>
        <p
          className={`text-[12.5px] m-0 leading-[1.4] break-words ${
            !notif.isRead ? 'text-charcoal' : 'text-sage-gray'
          }`}
        >
          {notif.message}
        </p>
      </div>

      <div
        className="flex flex-col items-center gap-1.5 shrink-0 mt-0.5"
        onClick={(e) => e.stopPropagation()}
      >
        {!notif.isRead && (
          <button
            type="button"
            className="p-1 rounded-md text-sage-gray flex items-center justify-center hover:bg-secondary hover:text-charcoal transition-all duration-150"
            onClick={() => onToggleRead(notif.id)}
            title="Mark as read"
            aria-label="Mark as read"
          >
            <span className="w-2 h-2 rounded-full bg-terracotta" />
          </button>
        )}
        <button
          type="button"
          className="p-1 rounded-md text-sage-gray flex items-center justify-center hover:bg-secondary hover:text-danger transition-all duration-150"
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
