import { NavLink } from 'react-router-dom';
import { Home, Receipt, CheckSquare, ShoppingCart, Users, Bell } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import OfflineBanner from '../ui/OfflineBanner';
import NotificationCenter from '../ui/NotificationCenter';

const NAV_ITEMS = [
  { path: '/', label: 'Home', Icon: Home },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
  { path: '/shopping', label: 'Shopping', Icon: ShoppingCart },
  { path: '/people', label: 'People', Icon: Users },
];

const DESKTOP_NAV_ITEMS = [
  { path: '/', label: 'Home', Icon: Home },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  {
    path: '/bills',
    label: 'Bills',
    Icon: ({ size, className }) => (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
      >
        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
  { path: '/shopping', label: 'Shopping', Icon: ShoppingCart },
  { path: '/people', label: 'People', Icon: Users },
];

export default function AppShell({ children }) {
  const { user } = useAuth();
  const { unreadCount, toggleNotificationCenter } = useNotification();
  const userName = user?.name || 'Account';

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
        <div className="flex flex-col gap-0.5 flex-1">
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
            className="w-full flex items-center gap-2.5 px-3 py-[9px] rounded-[10px] text-[13px] font-medium text-charcoal bg-transparent text-left hover:bg-secondary transition-all duration-150"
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
        className="flex md:hidden fixed bottom-0 left-0 right-0 z-50 bg-cream border-t border-border px-2 pb-safe justify-around items-center h-[calc(60px+env(safe-area-inset-bottom,0px))]"
        aria-label="Main navigation"
      >
        {NAV_ITEMS.map(({ path, label, Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-[3px] px-3 py-2 rounded-[10px] transition-colors duration-150 [-webkit-tap-highlight-color:transparent] ${
                isActive ? 'text-forest' : 'text-sage-gray'
              }`
            }
          >
            <Icon size={20} />
            <span className="text-[10px] font-semibold">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
