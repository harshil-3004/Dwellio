import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Receipt,
  CheckSquare,
  ShoppingCart,
  Users,
  Bell,
  Zap,
  Building2,
  UtensilsCrossed,
  CalendarDays,
  MoreHorizontal,
  User,
  X,
} from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import OfflineBanner from '../ui/OfflineBanner';
import NotificationCenter from '../ui/NotificationCenter';

const MOBILE_PRIMARY_NAV = [
  { path: '/', label: 'Home', Icon: Home },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  { path: '/bills', label: 'Bills', Icon: Zap },
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
];

const MORE_MENU_ROUTES = ['/rent', '/meals', '/shopping', '/calendar', '/people', '/profile'];

const DESKTOP_NAV_ITEMS = [
  { path: '/', label: 'Home', Icon: Home },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  { path: '/bills', label: 'Bills', Icon: Zap },
  { path: '/rent', label: 'Rent', Icon: Building2 },
  { path: '/meals', label: 'Meals', Icon: UtensilsCrossed },
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
  { path: '/shopping', label: 'Shopping', Icon: ShoppingCart },
  { path: '/calendar', label: 'Calendar', Icon: CalendarDays },
  { path: '/people', label: 'People', Icon: Users },
];

export default function AppShell({ children }) {
  const { user } = useAuth();
  const { unreadCount, toggleNotificationCenter } = useNotification();
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const userName = user?.name || 'Account';
  const isMoreActive = MORE_MENU_ROUTES.includes(location.pathname);

  return (
    <div className="min-h-screen min-h-dvh flex bg-background">
      <OfflineBanner />
      <NotificationCenter />

      {/* Desktop sidebar */}
      <nav
        className="hidden md:flex flex-col w-[200px] shrink-0 h-screen sticky top-0 border-r border-border bg-cream px-3 py-6"
        aria-label="Main navigation"
      >
        <div className="px-3 mb-7">
          <span className="text-[18px] font-extrabold text-forest tracking-[-0.5px]">dwellio</span>
        </div>
        <div className="flex flex-col gap-0.5 flex-1 overflow-y-auto">
          {DESKTOP_NAV_ITEMS.map(({ path, label, Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-[9px] rounded-[10px] text-[13px] transition-all duration-150 ${
                  isActive
                    ? 'bg-forest text-ivory font-semibold hover:opacity-95'
                    : 'font-medium text-charcoal hover:bg-secondary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={16} className={isActive ? 'opacity-100' : 'opacity-60'} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <button
            type="button"
            className="w-full flex items-center gap-2.5 px-3 py-[9px] rounded-[10px] text-[13px] font-medium text-charcoal bg-transparent text-left hover:bg-secondary transition-all duration-150 cursor-pointer"
            onClick={toggleNotificationCenter}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          >
            <div className="relative flex items-center">
              <Bell size={16} className="opacity-60" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1.5 bg-terracotta text-white text-[9px] font-extrabold min-w-[14px] h-[14px] rounded-[7px] flex items-center justify-center px-[3px] leading-none">
                  {unreadCount}
                </span>
              )}
            </div>
            <span>Notifications</span>
          </button>
        </div>

        <div className="pt-3 border-t border-border">
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-[9px] rounded-[10px] text-[13px] transition-all duration-150 ${
                isActive
                  ? 'bg-forest text-ivory font-semibold hover:opacity-95'
                  : 'font-medium text-charcoal hover:bg-secondary'
              }`
            }
          >
            <div className="w-7 h-7 rounded-full bg-forest text-ivory flex items-center justify-center text-[11px] font-bold shrink-0">
              {userName[0]?.toUpperCase() || 'A'}
            </div>
            <span className="truncate">{userName}</span>
          </NavLink>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 min-w-0 pb-[72px] md:pb-0">{children}</main>

      {/* Mobile bottom nav */}
      <nav
        className="flex md:hidden fixed bottom-0 left-0 right-0 z-50 bg-cream border-t border-border px-1.5 pb-safe justify-around items-center h-[calc(60px+env(safe-area-inset-bottom,0px))]"
        aria-label="Main navigation"
      >
        {MOBILE_PRIMARY_NAV.map(({ path, label, Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            onClick={() => setShowMoreSheet(false)}
            className={({ isActive }) =>
              `flex flex-col items-center gap-[3px] px-2.5 py-1.5 rounded-[10px] transition-colors duration-150 [-webkit-tap-highlight-color:transparent] ${
                isActive ? 'text-forest' : 'text-sage-gray'
              }`
            }
          >
            <Icon size={20} />
            <span className="text-[10px] font-semibold">{label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setShowMoreSheet((prev) => !prev)}
          className={`relative flex flex-col items-center gap-[3px] px-2.5 py-1.5 rounded-[10px] transition-colors duration-150 [-webkit-tap-highlight-color:transparent] cursor-pointer ${
            isMoreActive || showMoreSheet ? 'text-forest' : 'text-sage-gray'
          }`}
          aria-label="More navigation"
          aria-expanded={showMoreSheet}
        >
          <div className="relative">
            <MoreHorizontal size={20} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-terracotta" />
            )}
          </div>
          <span className="text-[10px] font-semibold">More</span>
        </button>
      </nav>

      {/* Mobile More Drawer Sheet */}
      <AnimatePresence>
        {showMoreSheet && (
          <div
            className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-[2px] md:hidden flex items-end"
            onClick={() => setShowMoreSheet(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="w-full bg-card border-t border-border rounded-t-[20px] p-4 pb-safe shadow-[0_-10px_30px_rgba(0,0,0,0.18)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-[14px] font-extrabold text-charcoal">Household & Account</span>
                <button
                  type="button"
                  onClick={() => setShowMoreSheet(false)}
                  className="p-1.5 rounded-full text-sage-gray hover:bg-secondary cursor-pointer"
                  aria-label="Close menu"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-2">
                {[
                  { path: '/rent', label: 'Rent', Icon: Building2 },
                  { path: '/meals', label: 'Meals', Icon: UtensilsCrossed },
                  { path: '/shopping', label: 'Shopping', Icon: ShoppingCart },
                  { path: '/calendar', label: 'Calendar', Icon: CalendarDays },
                  { path: '/people', label: 'People', Icon: Users },
                  { path: '/profile', label: 'Profile', Icon: User },
                ].map(({ path, label, Icon }) => {
                  const active = location.pathname === path;
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() => {
                        setShowMoreSheet(false);
                        navigate(path);
                      }}
                      className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-forest text-ivory border-forest'
                          : 'bg-secondary/60 text-charcoal border-border hover:border-forest'
                      }`}
                    >
                      <Icon size={18} />
                      <span className="text-[11px] font-semibold">{label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    toggleNotificationCenter();
                  }}
                  className="relative flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border bg-secondary/60 text-charcoal border-border hover:border-forest transition-colors cursor-pointer"
                >
                  <div className="relative">
                    <Bell size={18} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-2 bg-terracotta text-white text-[9px] font-extrabold px-1 rounded-full">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold">Alerts</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
