import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Home, Bell, Sun, Moon, Shield, Info, ChevronRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import { usePWA } from '../context/PWAContext';
import { useNotification } from '../context/NotificationContext';
import Avatar from '../components/ui/Avatar';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TestNotificationModal from '../components/ui/TestNotificationModal';

export default function Profile() {
  const { user, logout } = useAuth();
  const { household, members, toggleSmartSettlement } = useHousehold();
  const toast = useToast();
  const navigate = useNavigate();
  const { openNotificationCenter, unreadCount } = useNotification();
  const [darkMode, setDarkMode] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [toggles, setToggles] = useState({
    'Expense alerts': true,
    'Bill reminders': true,
    'Chore reminders': false,
    'Announcements': true,
  });

  function handleToggle(label) {
    setToggles(prev => ({ ...prev, [label]: !prev[label] }));
  }

  function handleTheme(dark) {
    setDarkMode(dark);
    document.documentElement.classList.toggle('dark', dark);
  }

  function handleLogout() {
    logout();
    navigate('/login');
    toast.info('Signed out');
  }

  const { isStandalone, isInstallable, promptInstall } = usePWA();

  const sections = [
    {
      title: 'Account', icon: User,
      items: [
        { label: 'Personal info', sub: `${user?.name || 'Roommate'} · ${user?.email || 'No email'}` },
        { label: 'Change password', sub: '' },
      ],
    },
    {
      title: 'Household', icon: Home,
      items: [
        { 
          label: household?.name || 'No household', 
          sub: household ? `${members?.length || 1} members · ${user?.role || 'Member'}` : 'Not connected' 
        },
        { label: 'Invite a flatmate', sub: household?.inviteCode ? `Code: ${household.inviteCode}` : '', action: () => navigate('/people') },
      ],
    },
    {
      title: 'Finances & Debts', icon: Shield,
      items: [
        {
          label: 'Smart Settlement',
          sub: 'Automatically simplify household debts so fewer payments are needed',
          toggle: true,
          toggleKey: 'smartSettlement',
          toggleState: !!household?.smartSettlementEnabled,
          customToggle: async () => {
            try {
              await toggleSmartSettlement(!household?.smartSettlementEnabled);
              toast.success(`Smart Settlement ${!household?.smartSettlementEnabled ? 'enabled' : 'disabled'}`);
            } catch (err) {
              toast.error(err.message || 'Failed to update setting');
            }
          },
        },
      ],
    },
    {
      title: 'Notifications', icon: Bell,
      items: [
        { label: 'Notification Center', sub: `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`, action: openNotificationCenter },
        { label: '🧪 Test Notifications', sub: 'Simulate flatmate activity & alerts', action: () => setShowTestModal(true) },
        { label: 'Expense alerts', sub: 'When someone adds an expense', toggle: true },
        { label: 'Bill reminders', sub: '3 days before due date', toggle: true },
        { label: 'Chore reminders', sub: 'Morning of assigned chores', toggle: true },
        { label: 'Announcements', sub: 'When someone posts to house', toggle: true },
      ],
    },
    {
      title: 'Appearance', icon: Sun,
      items: [
        { label: 'Theme', sub: darkMode ? 'Dark' : 'Light', showTheme: true },
        { label: 'Currency', sub: 'Indian Rupee (₹)' },
      ],
    },
    {
      title: 'Privacy', icon: Shield,
      items: [
        { label: 'Data & privacy', sub: '' },
        { label: 'Delete account', sub: '', danger: true },
      ],
    },
    {
      title: 'About Dwellio', icon: Info,
      items: [
        { label: 'Application Mode', sub: isStandalone ? 'Installed PWA (Standalone App)' : 'Web Browser' },
        { label: 'Version', sub: '1.0.0' },
        ...(!isStandalone && isInstallable ? [{ label: 'Install App', sub: 'Add Dwellio to home screen', action: promptInstall }] : []),
        { label: 'Send feedback', sub: '' },
      ],
    },
  ];

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <h1 className="page-header__title" style={{ marginBottom: 20 }}>Profile</h1>

        {/* Profile header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
          <Avatar name={user?.name || 'Roommate'} size="xl" />
          <div>
            <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--charcoal)' }}>{user?.name || 'Roommate'}</p>
            <p style={{ fontSize: 13, color: 'var(--sage-gray)' }}>{user?.email || ''}</p>
            <p style={{ fontSize: 11, color: 'var(--sage-gray)', marginTop: 2 }}>
              {household ? `${household.name} · ${user?.role || 'Member'}` : 'No Household Connected'}
            </p>
          </div>
        </div>

        {/* Settings sections */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {sections.map(section => {
            const SectionIcon = section.icon;
            return (
              <div key={section.title} className="card">
                <div className="card__header" style={{ padding: '10px 16px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    <SectionIcon size={12} /> {section.title}
                  </span>
                </div>
                {section.items.map(item => (
                  <div
                    key={item.label}
                    className="card__row"
                    style={{ cursor: item.action || (!item.toggle && !item.showTheme) ? 'pointer' : 'default', padding: '12px 16px' }}
                    onClick={() => {
                      if (item.action) item.action();
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 13, fontWeight: 500, color: item.danger ? 'var(--danger)' : 'var(--charcoal)' }}>
                        {item.label}
                      </p>
                      {item.sub && <p style={{ fontSize: 11, color: 'var(--sage-gray)', marginTop: 2 }}>{item.sub}</p>}
                    </div>
                    {item.toggle ? (
                      <button
                        className={`toggle ${(item.customToggle ? item.toggleState : toggles[item.label]) ? 'toggle--on' : 'toggle--off'}`}
                        onClick={() => (item.customToggle ? item.customToggle() : handleToggle(item.label))}
                        role="switch"
                        aria-checked={item.customToggle ? item.toggleState : toggles[item.label]}
                        aria-label={item.label}
                      >
                        <div className="toggle__knob" />
                      </button>
                    ) : item.showTheme ? (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className={`chip ${!darkMode ? 'chip--active' : 'chip--inactive'}`}
                          onClick={() => handleTheme(false)}
                          style={{ fontSize: 11, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
                        >
                          <Sun size={11} /> Light
                        </button>
                        <button
                          className={`chip ${darkMode ? 'chip--active' : 'chip--inactive'}`}
                          onClick={() => handleTheme(true)}
                          style={{ fontSize: 11, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
                        >
                          <Moon size={11} /> Dark
                        </button>
                      </div>
                    ) : (
                      <ChevronRight size={14} style={{ color: 'var(--sage-gray)' }} />
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        {/* Sign out */}
        <button
          onClick={() => setShowLogout(true)}
          style={{
            width: '100%', marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            padding: '12px', borderRadius: 14, border: '1px solid var(--border)', fontSize: 13, fontWeight: 500, color: 'var(--danger)',
          }}
        >
          <LogOut size={14} /> Sign out
        </button>

        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--sage-gray)', marginTop: 20 }}>dwellio · made with care</p>
      </motion.div>

      <ConfirmDialog
        isOpen={showLogout}
        onClose={() => setShowLogout(false)}
        onConfirm={handleLogout}
        title="Sign out?"
        message="You'll need to sign in again to access your household."
        confirmText="Sign out"
        variant="danger"
      />

      <TestNotificationModal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
      />
    </div>
  );
}
