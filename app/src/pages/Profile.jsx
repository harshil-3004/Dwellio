import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Home, Bell, Sun, Moon, Shield, Info, ChevronRight, LogOut, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import { usePWA } from '../context/PWAContext';
import { useNotification } from '../context/NotificationContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TestNotificationModal from '../components/ui/TestNotificationModal';

export default function Profile() {
  const { user, logout, updateProfile, changePassword, deleteAccount } = useAuth();
  const { household, members, expenses, bills, settlements, toggleSmartSettlement } = useHousehold();
  const toast = useToast();
  const navigate = useNavigate();
  const { openNotificationCenter, unreadCount } = useNotification();
  const { isStandalone, isInstallable, promptInstall } = usePWA();

  const [darkMode, setDarkMode] = useState(
    () =>
      (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) ||
      user?.theme === 'dark'
  );
  const [showLogout, setShowLogout] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  // Form states
  const [profileName, setProfileName] = useState(user?.name || '');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [deletePwd, setDeletePwd] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [saving, setSaving] = useState(false);

  const [toggles, setToggles] = useState({
    expense: user?.notificationPreferences?.expense ?? true,
    bill: user?.notificationPreferences?.bill ?? true,
    chore: user?.notificationPreferences?.chore ?? true,
    announcement: user?.notificationPreferences?.announcement ?? true,
  });

  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      if (user.theme) {
        setDarkMode(user.theme === 'dark');
      }
      if (user.notificationPreferences) {
        setToggles({
          expense: user.notificationPreferences.expense ?? true,
          bill: user.notificationPreferences.bill ?? true,
          chore: user.notificationPreferences.chore ?? true,
          announcement: user.notificationPreferences.announcement ?? true,
        });
      }
    }
  }, [user]);

  async function handleTogglePref(prefKey) {
    const nextVal = !toggles[prefKey];
    const nextToggles = { ...toggles, [prefKey]: nextVal };
    setToggles(nextToggles);
    try {
      await updateProfile({ notificationPreferences: { [prefKey]: nextVal } });
    } catch (err) {
      setToggles(toggles);
      toast.error(err.message || 'Failed to save notification preference');
    }
  }

  async function handleTheme(dark) {
    setDarkMode(dark);
    const nextTheme = dark ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('dwellio_theme', nextTheme);
    try {
      await updateProfile({ theme: nextTheme });
    } catch {
      // Theme still persisted in localStorage
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (profileName.trim().length < 2) {
      toast.error('Name must be at least 2 characters');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: profileName.trim() });
      toast.success('Profile updated');
      setShowEditProfile(false);
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (newPwd.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    if (newPwd !== confirmPwd) {
      toast.error('New passwords do not match');
      return;
    }
    setSaving(true);
    try {
      await changePassword(currentPwd, newPwd);
      toast.success('Password updated successfully');
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setShowChangePassword(false);
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    if (!deletePwd) {
      toast.error('Enter your password to confirm deletion');
      return;
    }
    setSaving(true);
    try {
      await deleteAccount(deletePwd);
      toast.info('Account deleted');
      navigate('/login');
    } catch (err) {
      toast.error(err.message || 'Failed to delete account');
    } finally {
      setSaving(false);
    }
  }

  function handleExportData() {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      user: { name: user?.name, email: user?.email, role: user?.role },
      household: household ? { name: household.name, location: household.location, members: (members || []).map((m) => m.name) } : null,
      expensesCount: expenses?.length || 0,
      expenses: expenses || [],
      settlements: settlements || [],
      bills: bills || [],
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dwellio-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Household summary exported');
  }

  function handleLogout() {
    logout();
    navigate('/login');
    toast.info('Signed out');
  }

  const sections = [
    {
      title: 'Account',
      icon: User,
      items: [
        {
          label: 'Personal info',
          sub: `${user?.name || 'Roommate'} · ${user?.email || 'No email'}`,
          action: () => setShowEditProfile(true),
        },
        {
          label: 'Change password',
          sub: 'Update your account password',
          action: () => setShowChangePassword(true),
        },
      ],
    },
    {
      title: 'Household',
      icon: Home,
      items: [
        {
          label: household?.name || 'No household',
          sub: household ? `${members?.length || 1} members · ${user?.role || 'Member'}` : 'Tap to create or join a flat',
          action: () => navigate(household ? '/people' : '/'),
        },
        {
          label: 'Invite a flatmate',
          sub: household?.inviteCode ? `Code: ${household.inviteCode}` : 'Manage household invites',
          action: () => navigate('/people'),
        },
      ],
    },
    {
      title: 'Finances & Debts',
      icon: Shield,
      items: [
        {
          label: 'Smart Settlement',
          sub: 'Automatically simplify household debts so fewer payments are needed',
          toggle: true,
          toggleState: !!household?.smartSettlementEnabled,
          customToggle: async () => {
            if (!household) {
              toast.info('Join or create a household first');
              return;
            }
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
      title: 'Notifications',
      icon: Bell,
      items: [
        {
          label: 'Notification Center',
          sub: `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`,
          action: openNotificationCenter,
        },
        {
          label: '🧪 Test Notifications',
          sub: 'Simulate flatmate activity & alerts',
          action: () => setShowTestModal(true),
        },
        {
          label: 'Expense alerts',
          sub: 'When someone adds an expense',
          toggle: true,
          prefKey: 'expense',
        },
        {
          label: 'Bill reminders',
          sub: 'When bills are added or paid',
          toggle: true,
          prefKey: 'bill',
        },
        {
          label: 'Chore reminders',
          sub: 'When chores are assigned or completed',
          toggle: true,
          prefKey: 'chore',
        },
        {
          label: 'Announcements',
          sub: 'When someone posts to house',
          toggle: true,
          prefKey: 'announcement',
        },
      ],
    },
    {
      title: 'Appearance',
      icon: Sun,
      items: [
        { label: 'Theme', sub: darkMode ? 'Dark' : 'Light', showTheme: true },
        { label: 'Currency', sub: 'Indian Rupee (₹)', noAction: true },
      ],
    },
    {
      title: 'Privacy',
      icon: Shield,
      items: [
        {
          label: 'Data & privacy',
          sub: 'Export data & household isolation policy',
          action: () => setShowPrivacyModal(true),
        },
        {
          label: 'Delete account',
          sub: 'Permanently remove your account',
          danger: true,
          action: () => setShowDeleteAccount(true),
        },
      ],
    },
    {
      title: 'About Dwellio',
      icon: Info,
      items: [
        {
          label: 'Application Mode',
          sub: isStandalone ? 'Installed PWA (Standalone App)' : 'Web Browser',
          noAction: true,
        },
        { label: 'Version', sub: '1.0.0', noAction: true },
        ...(!isStandalone && isInstallable
          ? [{ label: 'Install App', sub: 'Add Dwellio to home screen', action: promptInstall }]
          : []),
        {
          label: 'Send feedback',
          sub: 'Share suggestions or copy app diagnostics',
          action: () => setShowFeedbackModal(true),
        },
      ],
    },
  ];

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <h1 className="page-header__title" style={{ marginBottom: 20 }}>
          Profile
        </h1>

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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {sections.map((section) => {
            const SectionIcon = section.icon;
            return (
              <div key={section.title} className="card">
                <div className="card__header" style={{ padding: '10px 16px' }}>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--sage-gray)',
                      textTransform: 'uppercase',
                      letterSpacing: 0.5,
                    }}
                  >
                    <SectionIcon size={12} /> {section.title}
                  </span>
                </div>
                {section.items.map((item) => (
                  <div
                    key={item.label}
                    className="card__row"
                    style={{ cursor: item.action ? 'pointer' : 'default', padding: '12px 16px' }}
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
                        className={`toggle ${
                          (item.customToggle ? item.toggleState : toggles[item.prefKey]) ? 'toggle--on' : 'toggle--off'
                        }`}
                        onClick={() => (item.customToggle ? item.customToggle() : handleTogglePref(item.prefKey))}
                        role="switch"
                        aria-checked={item.customToggle ? item.toggleState : toggles[item.prefKey]}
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
                    ) : item.noAction ? null : (
                      <ChevronRight size={14} style={{ color: 'var(--sage-gray)' }} />
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        <button
          onClick={() => setShowLogout(true)}
          style={{
            width: '100%',
            marginTop: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '12px',
            borderRadius: 14,
            border: '1px solid var(--border)',
            fontSize: 13,
            fontWeight: 500,
            color: 'var(--danger)',
          }}
        >
          <LogOut size={14} /> Sign out
        </button>

        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--sage-gray)', marginTop: 20 }}>
          dwellio · made with care
        </p>
      </motion.div>

      <Modal isOpen={showEditProfile} onClose={() => setShowEditProfile(false)} title="Edit personal info" size="sm">
        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Display Name</label>
            <input
              className="input"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              minLength={2}
              maxLength={50}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Email</label>
            <input className="input" value={user?.email || ''} disabled style={{ opacity: 0.65 }} />
          </div>
          <button type="submit" className="btn btn--primary" style={{ padding: 11 }} disabled={saving}>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showChangePassword} onClose={() => setShowChangePassword(false)} title="Change password" size="sm">
        <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Current Password</label>
            <input
              type="password"
              className="input"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="input-label">New Password</label>
            <input
              type="password"
              className="input"
              placeholder="At least 8 characters"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 4 }}>
            <label className="input-label">Confirm New Password</label>
            <input
              type="password"
              className="input"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn--primary" style={{ padding: 11 }} disabled={saving}>
            {saving ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} title="Data & Privacy" size="sm">
        <p style={{ fontSize: 13, color: 'var(--sage-gray)', lineHeight: 1.5, marginBottom: 14 }}>
          Your expenses, bills, chores, shopping items, and announcements are strictly isolated to members of your household.
        </p>
        <button className="btn btn--primary" style={{ width: '100%', padding: 11 }} onClick={handleExportData}>
          <Download size={14} /> Export Household JSON Summary
        </button>
      </Modal>

      <Modal isOpen={showDeleteAccount} onClose={() => setShowDeleteAccount(false)} title="Delete account" size="sm">
        <form onSubmit={handleDeleteAccount} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 13, color: 'var(--danger)', lineHeight: 1.45 }}>
            This permanently deletes your Dwellio account and removes you from your household. Enter your password to confirm.
          </p>
          <input
            type="password"
            className="input"
            placeholder="Your current password"
            value={deletePwd}
            onChange={(e) => setDeletePwd(e.target.value)}
            required
          />
          <button type="submit" className="btn btn--danger" style={{ padding: 11 }} disabled={saving}>
            {saving ? 'Deleting...' : 'Permanently delete account'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showFeedbackModal} onClose={() => setShowFeedbackModal(false)} title="Send feedback" size="sm">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 12.5, color: 'var(--sage-gray)', lineHeight: 1.45 }}>
            Describe an issue or feature suggestion below to copy a clean feedback summary with app diagnostics.
          </p>
          <textarea
            rows={4}
            className="input"
            placeholder="Share your thoughts..."
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
          />
          <button
            type="button"
            className="btn btn--primary"
            disabled={!feedbackText.trim()}
            onClick={() => {
              const summary = `Dwellio v1.0.0 (${isStandalone ? 'PWA' : 'Web'})\nFeedback: ${feedbackText.trim()}`;
              navigator.clipboard?.writeText(summary);
              toast.success('Feedback summary copied to clipboard!');
              setFeedbackText('');
              setShowFeedbackModal(false);
            }}
          >
            Copy Feedback Summary
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={showLogout}
        onClose={() => setShowLogout(false)}
        onConfirm={handleLogout}
        title="Sign out?"
        message="You'll need to sign in again to access your household."
        confirmText="Sign out"
        variant="danger"
      />

      <TestNotificationModal isOpen={showTestModal} onClose={() => setShowTestModal(false)} />
    </div>
  );
}
