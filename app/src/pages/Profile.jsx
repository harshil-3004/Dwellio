import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Home, Bell, Sun, Moon, Shield, Info, ChevronRight, LogOut, Download, FileSpreadsheet } from 'lucide-react';
import pkg from '../../package.json';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import { usePWA } from '../context/PWAContext';
import { useNotification } from '../context/NotificationContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TestNotificationModal from '../components/ui/TestNotificationModal';
import { exportRowsToCsv } from '../utils/helpers';
import { ui } from '../utils/styles';

export default function Profile() {
  const { user, logout, updateProfile, changePassword, deleteAccount } = useAuth();
  const { household, members, expenses, bills, settlements, toggleSmartSettlement } = useHousehold();
  const toast = useToast();
  const navigate = useNavigate();
  const {
    openNotificationCenter,
    unreadCount,
    pushSupported,
    pushSubscribed,
    subscribeToPush,
    unsubscribeFromPush,
  } = useNotification();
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

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileUpi, setProfileUpi] = useState(user?.upiId || '');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [deletePwd, setDeletePwd] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [saving, setSaving] = useState(false);

  const toggles = {
    expense: user?.notificationPreferences?.expense ?? true,
    bill: user?.notificationPreferences?.bill ?? true,
    chore: user?.notificationPreferences?.chore ?? true,
    shopping: user?.notificationPreferences?.shopping ?? true,
    meal: user?.notificationPreferences?.meal ?? true,
    announcement: user?.notificationPreferences?.announcement ?? true,
  };

  function openEditModal() {
    setProfileName(user?.name || '');
    setProfileUpi(user?.upiId || '');
    setShowEditProfile(true);
  }

  async function handleTogglePref(prefKey) {
    const nextVal = !toggles[prefKey];
    try {
      await updateProfile({ notificationPreferences: { [prefKey]: nextVal } });
    } catch (err) {
      toast.error(err.message || 'Failed to save notification preference');
    }
  }

  async function handleTogglePush() {
    try {
      if (pushSubscribed) {
        await unsubscribeFromPush();
        toast.info('Background Web Push disabled for this device');
      } else {
        await subscribeToPush();
        toast.success('Background Web Push enabled!');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update Web Push subscription');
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
      await updateProfile({ name: profileName.trim(), upiId: profileUpi.trim() });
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
      user: { name: user?.name, email: user?.email, role: user?.role, upiId: user?.upiId || '' },
      household: household
        ? { name: household.name, location: household.location, members: (members || []).map((m) => m.name) }
        : null,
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
    toast.success('Household JSON exported');
  }

  function handleExportCsv() {
    const rows = (expenses || []).map((e) => [
      e.date || '',
      e.title || '',
      e.category || 'Other',
      e.amount || 0,
      e.payer || '',
      e.splitType || 'equal',
      (e.participants || []).join('; '),
      e.settled ? 'Settled' : 'Active',
    ]);
    exportRowsToCsv(
      `dwellio-expenses-${new Date().toISOString().split('T')[0]}.csv`,
      ['Date', 'Title', 'Category', 'Amount (INR)', 'Paid By', 'Split Type', 'Participants', 'Status'],
      rows
    );
    toast.success('Expenses CSV exported');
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
          label: 'Personal info & UPI',
          sub: `${user?.name || 'Roommate'}${user?.upiId ? ` · UPI: ${user.upiId}` : ' · Add UPI ID for instant pay links'}`,
          action: openEditModal,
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
        ...(pushSupported
          ? [
              {
                label: 'Background Web Push',
                sub: pushSubscribed
                  ? 'Subscribed on this device (alerts even when closed)'
                  : 'Subscribe for OS alerts when Dwellio is closed',
                toggle: true,
                toggleState: pushSubscribed,
                customToggle: handleTogglePush,
              },
            ]
          : []),
        ...(import.meta.env.DEV
          ? [
              {
                label: '🧪 Test Notifications (Dev)',
                sub: 'Simulate flatmate activity & OS alerts',
                action: () => setShowTestModal(true),
              },
            ]
          : []),
        {
          label: 'Expense alerts',
          sub: 'When someone adds an expense or settlement',
          toggle: true,
          prefKey: 'expense',
        },
        {
          label: 'Bill reminders',
          sub: 'When bills are added, paid, or due today',
          toggle: true,
          prefKey: 'bill',
        },
        {
          label: 'Chore reminders',
          sub: 'When chores are assigned, rotated, or completed',
          toggle: true,
          prefKey: 'chore',
        },
        {
          label: 'Shopping list alerts',
          sub: 'When items are added or checked off',
          toggle: true,
          prefKey: 'shopping',
        },
        {
          label: 'Meals & cook updates',
          sub: 'When meal menus or cook notes are updated',
          toggle: true,
          prefKey: 'meal',
        },
        {
          label: 'Announcements & Polls',
          sub: 'When someone posts notices or polls',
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
          sub: 'Export CSV/JSON statements & isolation policy',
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
        { label: 'Version', sub: pkg.version, noAction: true },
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
    <div className={ui.pageWide}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>Profile</h1>
            <p className={ui.pageSub}>Account, notifications, appearance & privacy</p>
          </div>
        </div>

        <div className="rounded-[22px] bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid border border-[var(--hero-border)] p-5 sm:p-6 flex items-center gap-4 mb-5 flex-wrap sm:flex-nowrap">
          <Avatar name={user?.name || 'Roommate'} size="xl" className="ring-2 ring-white/25" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[22px] sm:text-[24px] font-extrabold text-white truncate leading-tight">
              {user?.name || 'Roommate'}
            </p>
            <p className="text-[13.5px] text-[var(--hero-muted)] truncate mt-0.5">{user?.email || ''}</p>
            <p className="text-[12px] text-[var(--hero-muted)] mt-1 truncate">
              {household ? `${household.name} · ${user?.role || 'Member'}` : 'No household connected'}
            </p>
          </div>
          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center justify-center min-h-[42px] px-4 rounded-[12px] bg-white text-[#0F4C45] hover:bg-[#F2F5F4] text-[13px] font-bold cursor-pointer transition-colors shrink-0"
          >
            Edit profile
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
          {sections.map((section) => {
            const SectionIcon = section.icon;
            return (
              <div key={section.title} className={ui.card}>
                <div className={`${ui.cardHeader} !py-3 !px-4`}>
                  <span className="flex items-center gap-2 text-[12.5px] font-semibold text-muted-foreground">
                    <SectionIcon size={14} className="text-primary" /> {section.title}
                  </span>
                </div>
                {section.items.map((item) => (
                  <div
                    key={item.label}
                    className={`${ui.cardRow} ${item.action ? 'cursor-pointer hover:bg-secondary/40' : 'cursor-default'} transition-colors`}
                    onClick={() => {
                      if (item.action) item.action();
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <p className={`text-[13px] font-medium ${item.danger ? 'text-danger' : 'text-charcoal'}`}>
                        {item.label}
                      </p>
                      {item.sub && <p className="text-[11px] text-sage-gray mt-0.5 break-words">{item.sub}</p>}
                    </div>
                    {item.toggle ? (() => {
                      const isOn = !!(item.customToggle ? item.toggleState : toggles[item.prefKey]);
                      return (
                        <button
                          className={`${ui.toggleBase} ${isOn ? 'bg-forest' : 'bg-border'}`}
                          onClick={() => (item.customToggle ? item.customToggle() : handleTogglePref(item.prefKey))}
                          role="switch"
                          aria-checked={isOn}
                          aria-label={item.label}
                        >
                          <div className={`${ui.toggleKnobBase} ${isOn ? 'left-[19px]' : 'left-[3px]'}`} />
                        </button>
                      );
                    })() : item.showTheme ? (
                      <div className="flex gap-1 shrink-0">
                        <button
                          className={`${ui.chipBase} !text-[11px] !px-2.5 !py-1 ${
                            !darkMode ? ui.chipActive : ui.chipInactive
                          }`}
                          onClick={() => handleTheme(false)}
                        >
                          <Sun size={11} /> Light
                        </button>
                        <button
                          className={`${ui.chipBase} !text-[11px] !px-2.5 !py-1 ${
                            darkMode ? ui.chipActive : ui.chipInactive
                          }`}
                          onClick={() => handleTheme(true)}
                        >
                          <Moon size={11} /> Dark
                        </button>
                      </div>
                    ) : item.noAction ? null : (
                      <ChevronRight size={14} className="text-sage-gray shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        <button
          onClick={() => setShowLogout(true)}
          className="w-full mt-5 min-h-[48px] flex items-center justify-center gap-2 p-3 rounded-[16px] border border-border bg-card hover:bg-[var(--danger-soft)] hover:border-danger/40 text-[14px] font-semibold text-danger transition-colors cursor-pointer"
        >
          <LogOut size={16} /> Sign out
        </button>

        <p className="text-center text-[12px] text-muted-foreground mt-5">
          dwellio · v{pkg.version}
        </p>
      </motion.div>

      <Modal isOpen={showEditProfile} onClose={() => setShowEditProfile(false)} title="Edit personal info" size="sm">
        <form onSubmit={handleSaveProfile} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Display Name</label>
            <input
              className={ui.input}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              minLength={2}
              maxLength={50}
              required
            />
          </div>
          <div>
            <label className={ui.label}>UPI ID (optional, for instant settle links)</label>
            <input
              className={ui.input}
              placeholder="e.g. yourname@okicici"
              value={profileUpi}
              onChange={(e) => setProfileUpi(e.target.value)}
            />
          </div>
          <div>
            <label className={ui.label}>Email</label>
            <input className={`${ui.input} opacity-65`} value={user?.email || ''} disabled />
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-[11px]`} disabled={saving}>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showChangePassword} onClose={() => setShowChangePassword(false)} title="Change password" size="sm">
        <form onSubmit={handleChangePassword} className="flex flex-col gap-2.5">
          <div>
            <label className={ui.label}>Current Password</label>
            <input
              type="password"
              className={ui.input}
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={ui.label}>New Password</label>
            <input
              type="password"
              className={ui.input}
              placeholder="At least 8 characters"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              required
            />
          </div>
          <div className="mb-1">
            <label className={ui.label}>Confirm New Password</label>
            <input
              type="password"
              className={ui.input}
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              required
            />
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-[11px]`} disabled={saving}>
            {saving ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} title="Data & Privacy" size="sm">
        <p className="text-[13px] text-sage-gray leading-relaxed mb-3.5">
          Your expenses, bills, chores, shopping items, meals, and announcements are strictly isolated to members of your household.
        </p>
        <div className="flex flex-col gap-2">
          <button className={`${ui.btnPrimary} w-full py-[11px]`} onClick={handleExportCsv}>
            <FileSpreadsheet size={14} /> Export Expenses CSV Statement
          </button>
          <button className={`${ui.btnSecondary} w-full py-[11px]`} onClick={handleExportData}>
            <Download size={14} /> Export Full Household JSON
          </button>
        </div>
      </Modal>

      <Modal isOpen={showDeleteAccount} onClose={() => setShowDeleteAccount(false)} title="Delete account" size="sm">
        <form onSubmit={handleDeleteAccount} className="flex flex-col gap-3">
          <p className="text-[13px] text-danger leading-snug">
            This permanently deletes your Dwellio account and removes you from your household. Enter your password to confirm.
          </p>
          <input
            type="password"
            className={ui.input}
            placeholder="Your current password"
            value={deletePwd}
            onChange={(e) => setDeletePwd(e.target.value)}
            required
          />
          <button type="submit" className={`${ui.btnDanger} py-[11px]`} disabled={saving}>
            {saving ? 'Deleting...' : 'Permanently delete account'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showFeedbackModal} onClose={() => setShowFeedbackModal(false)} title="Send feedback" size="sm">
        <div className="flex flex-col gap-3">
          <p className="text-[12.5px] text-sage-gray leading-snug">
            Describe an issue or feature suggestion below to copy a clean feedback summary with app diagnostics.
          </p>
          <textarea
            rows={4}
            className={ui.input}
            placeholder="Share your thoughts..."
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
          />
          <button
            type="button"
            className={ui.btnPrimary}
            disabled={!feedbackText.trim()}
            onClick={() => {
              const summary = `Dwellio v${pkg.version} (${isStandalone ? 'PWA' : 'Web'})\nFeedback: ${feedbackText.trim()}`;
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
        message="You will need to sign in again to access your household."
        confirmText="Sign out"
        variant="danger"
      />

      {import.meta.env.DEV && (
        <TestNotificationModal isOpen={showTestModal} onClose={() => setShowTestModal(false)} />
      )}
    </div>
  );
}
