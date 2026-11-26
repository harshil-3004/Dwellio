import { NavLink, useLocation } from 'react-router-dom';
import { Home, Receipt, CheckSquare, ShoppingCart, Users, Bell } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import OfflineBanner from '../ui/OfflineBanner';
import NotificationCenter from '../ui/NotificationCenter';
import './AppShell.css';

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
  { path: '/bills', label: 'Bills', Icon: ({ size, className }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
    </svg>
  )},
  { path: '/chores', label: 'Chores', Icon: CheckSquare },
  { path: '/shopping', label: 'Shopping', Icon: ShoppingCart },
  { path: '/people', label: 'People', Icon: Users },
];

export default function AppShell({ children }) {
  const location = useLocation();
  const { user } = useAuth();
  const { unreadCount, toggleNotificationCenter } = useNotification();
  const userName = user?.name || 'Account';

  return (
    <div className="app-shell">
      <OfflineBanner />
      <NotificationCenter />

      {/* Desktop sidebar */}
      <nav className="sidebar" aria-label="Main navigation">
        <div className="sidebar__logo">
          <span className="sidebar__logo-text">dwellio</span>
        </div>
        <div className="sidebar__nav">
          {DESKTOP_NAV_ITEMS.map(({ path, label, Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
            >
              <Icon size={16} className={`sidebar__icon`} />
              <span>{label}</span>
            </NavLink>
          ))}

          {/* Desktop Notifications trigger */}
          <button
            className="sidebar__link sidebar__notif-btn"
            onClick={toggleNotificationCenter}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Bell size={16} className="sidebar__icon" />
              {unreadCount > 0 && <span className="sidebar__notif-badge">{unreadCount}</span>}
            </div>
            <span>Notifications</span>
          </button>
        </div>
        <div className="sidebar__footer">
          <NavLink
            to="/profile"
            className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
          >
            <div className="sidebar__avatar">{userName[0]?.toUpperCase() || 'H'}</div>
            <span>{userName}</span>
          </NavLink>
        </div>
      </nav>

      {/* Main content */}
      <main className="main-content">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="bottom-nav" aria-label="Main navigation">
        {NAV_ITEMS.map(({ path, label, Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) => `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}
          >
            <Icon size={20} />
            <span className="bottom-nav__label">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
