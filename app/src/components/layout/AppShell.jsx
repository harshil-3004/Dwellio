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
import LogoMark from '../ds/LogoMark';
import ThemeToggle from '../ds/ThemeToggle';
import Avatar from '../ui/Avatar';
import OfflineBanner from '../ui/OfflineBanner';
import NotificationCenter from '../ui/NotificationCenter';

const MOBILE_PRIMARY_NAV = [
  { path: '/', label: 'Home', Icon: Home },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  { path: '/bills', label: 'Bills', Icon: Zap },
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
];

const MORE_MENU_ROUTES = ['/rent', '/meals', '/shopping', '/calendar', '/people', '/profile'];

const DESKTOP_DAILY_NAV = [
  { path: '/', label: 'Home', Icon: Home },
  { path: '/expenses', label: 'Expenses', Icon: Receipt },
  { path: '/bills', label: 'Bills', Icon: Zap },
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
  { path: '/shopping', label: 'Shopping', Icon: ShoppingCart },
];

const DESKTOP_HOUSE_NAV = [
  { path: '/rent', label: 'Rent', Icon: Building2 },
  { path: '/meals', label: 'Meals', Icon: UtensilsCrossed },
  { path: '/calendar', label: 'Calendar', Icon: CalendarDays },
  { path: '/people', label: 'People', Icon: Users },
];

function SidebarNavItem({ path, label, Icon }) {
  return (
    <NavLink
      to={path}
      end={path === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 min-h-[42px] rounded-[12px] text-[13.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
          isActive
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'font-medium text-muted-foreground hover:text-foreground hover:bg-secondary'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={17} strokeWidth={isActive ? 2.2 : 1.9} className="shrink-0" />
          <span className="truncate">{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function AppShell({ children }) {
  const { user } = useAuth();
  const { unreadCount, toggleNotificationCenter } = useNotification();
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const userName = user?.name || 'Account';
  const userRole = user?.role || 'Member';
  const isMoreActive = MORE_MENU_ROUTES.includes(location.pathname);

  return (
    <div className="min-h-screen min-h-dvh flex flex-col md:flex-row bg-background text-foreground overflow-x-clip">
      <OfflineBanner />
      <NotificationCenter />

      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex flex-col w-[232px] lg:w-[248px] shrink-0 h-screen h-dvh sticky top-0 border-r border-border bg-[var(--chrome-bg)] px-3.5 py-5"
        aria-label="Primary sidebar"
      >
        <div className="px-2 mb-7">
          <NavLink
            to="/"
            className="inline-flex items-center rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            aria-label="Dwellio home"
          >
            <LogoMark size={32} />
          </NavLink>
        </div>

        <nav className="flex flex-col gap-5 flex-1 overflow-y-auto pr-0.5" aria-label="Main navigation">
          <div>
            <p className="px-3 mb-1.5 text-[11.5px] font-semibold text-muted-foreground">Daily</p>
            <div className="flex flex-col gap-0.5">
              {DESKTOP_DAILY_NAV.map((item) => (
                <SidebarNavItem key={item.path} {...item} />
              ))}
            </div>
          </div>

          <div>
            <p className="px-3 mb-1.5 text-[11.5px] font-semibold text-muted-foreground">Household</p>
            <div className="flex flex-col gap-0.5">
              {DESKTOP_HOUSE_NAV.map((item) => (
                <SidebarNavItem key={item.path} {...item} />
              ))}
            </div>
          </div>
        </nav>

        <div className="pt-3 mt-3 border-t border-border flex flex-col gap-1">
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2.5 px-3 min-h-[42px] rounded-[12px] text-[13.5px] font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={toggleNotificationCenter}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          >
            <span className="flex items-center gap-3">
              <Bell size={17} strokeWidth={1.9} />
              <span>Notifications</span>
            </span>
            {unreadCount > 0 && (
              <span className="bg-accent text-accent-foreground text-[11px] font-bold min-w-[20px] h-5 rounded-full flex items-center justify-center px-1.5 tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <ThemeToggle />

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `mt-1 flex items-center gap-2.5 px-2.5 py-2 min-h-[48px] rounded-[14px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                isActive
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card border-border hover:border-primary/40 text-foreground'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Avatar name={userName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold leading-tight truncate">{userName}</p>
                  <p
                    className={`text-[11.5px] leading-tight truncate mt-0.5 ${
                      isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'
                    }`}
                  >
                    {userRole}
                  </p>
                </div>
              </>
            )}
          </NavLink>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="flex md:hidden sticky top-0 z-40 items-center justify-between gap-2 px-4 pt-safe h-[calc(58px+env(safe-area-inset-top,0px))] bg-background/90 backdrop-blur-md border-b border-border/80">
        <NavLink
          to="/"
          className="inline-flex items-center min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg"
          aria-label="Dwellio home"
        >
          <LogoMark size={28} />
        </NavLink>

        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={toggleNotificationCenter}
            className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[12px] text-foreground hover:bg-secondary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-accent text-accent-foreground text-[10px] font-extrabold flex items-center justify-center tabular-nums ring-2 ring-background">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            aria-label="Open profile"
          >
            <Avatar name={userName} size="sm" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-[calc(76px+env(safe-area-inset-bottom,0px))] md:pb-0">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="grid grid-cols-5 md:hidden fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-md border-t border-border px-1 pb-safe h-[calc(64px+env(safe-area-inset-bottom,0px))]"
        aria-label="Main navigation"
      >
        {MOBILE_PRIMARY_NAV.map(({ path, label, Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            onClick={() => setShowMoreSheet(false)}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-1 min-h-[48px] px-1 py-1.5 transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring rounded-[10px] ${
                isActive ? 'text-primary' : 'text-muted-foreground'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-primary"
                    aria-hidden="true"
                  />
                )}
                <Icon size={20} strokeWidth={isActive ? 2.3 : 1.85} />
                <span className={`text-[11px] leading-none truncate max-w-full ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setShowMoreSheet((prev) => !prev)}
          className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] px-1 py-1.5 transition-colors duration-150 [-webkit-tap-highlight-color:transparent] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring rounded-[10px] ${
            isMoreActive || showMoreSheet ? 'text-primary' : 'text-muted-foreground'
          }`}
          aria-label="More navigation"
          aria-expanded={showMoreSheet}
        >
          {(isMoreActive || showMoreSheet) && (
            <span
              className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-primary"
              aria-hidden="true"
            />
          )}
          <div className="relative">
            <MoreHorizontal size={20} strokeWidth={isMoreActive || showMoreSheet ? 2.3 : 1.85} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-accent ring-2 ring-card" />
            )}
          </div>
          <span className={`text-[11px] leading-none ${isMoreActive || showMoreSheet ? 'font-bold' : 'font-medium'}`}>
            More
          </span>
        </button>
      </nav>

      {/* Mobile More Drawer Sheet */}
      <AnimatePresence>
        {showMoreSheet && (
          <div
            className="fixed inset-0 z-[55] bg-black/45 backdrop-blur-[2px] md:hidden flex items-end"
            onClick={() => setShowMoreSheet(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 340 }}
              className="w-full bg-card border-t border-border rounded-t-[24px] px-4 pt-3 pb-[calc(20px+env(safe-area-inset-bottom,0px))] shadow-[0_-12px_36px_rgba(0,0,0,0.2)]"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Household and account navigation"
            >
              <div className="w-10 h-1 rounded-full bg-border mx-auto mb-3" aria-hidden="true" />
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="font-display text-[17px] font-bold text-foreground">Household & account</h2>
                <button
                  type="button"
                  onClick={() => setShowMoreSheet(false)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-muted-foreground hover:bg-secondary cursor-pointer"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-3">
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
                      className={`flex flex-col items-center justify-center gap-1.5 min-h-[68px] py-3 px-2 rounded-[14px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-secondary/65 text-foreground border-border hover:border-primary/40'
                      }`}
                    >
                      <Icon size={20} />
                      <span className="text-[12px] font-semibold">{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-1.5 pt-2.5 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    toggleNotificationCenter();
                  }}
                  className="w-full flex items-center justify-between px-3.5 min-h-[46px] rounded-[12px] bg-secondary/65 border border-border text-foreground text-[13.5px] font-semibold cursor-pointer hover:border-primary/40 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell size={17} />
                    <span>Alerts & activity</span>
                  </span>
                  {unreadCount > 0 ? (
                    <span className="bg-accent text-accent-foreground text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums">
                      {unreadCount} unread
                    </span>
                  ) : (
                    <span className="text-[12px] font-medium text-muted-foreground">All caught up</span>
                  )}
                </button>
                <ThemeToggle />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
