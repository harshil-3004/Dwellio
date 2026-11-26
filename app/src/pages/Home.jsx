import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowRight, ChevronRight, Plus, Bell, Clock, CheckSquare, 
  ShoppingCart, Sparkles, Home as HomeIcon, UserPlus, KeyRound 
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { SkeletonCard } from '../components/ui/Skeleton';
import TestNotificationModal from '../components/ui/TestNotificationModal';
import { formatCurrency } from '../utils/formatCurrency';
import { getGreeting } from '../utils/helpers';
import './Home.css';

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { unreadCount, toggleNotificationCenter } = useNotification();
  const toast = useToast();
  const [showTestModal, setShowTestModal] = useState(false);

  // Household Context
  const {
    household, members, balances, chores, bills, shopping, activity,
    loading, hasHousehold, error, refetchAll, toggleChore, createHousehold, joinHousehold,
  } = useHousehold();

  // Setup / Join modals for users without a household
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [flatName, setFlatName] = useState('');
  const [shortName, setShortName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [submittingSetup, setSubmittingSetup] = useState(false);

  const userName = user?.name || 'Roommate';
  const currentUserId = (user?.id || user?._id || '').toString();

  async function handleToggleChore(choreId) {
    try {
      await toggleChore(choreId);
    } catch (err) {
      toast.error(err.message || 'Failed to update chore');
    }
  }

  function formatBillDueText(bill) {
    if (typeof bill.daysLeft !== 'number') return bill.due || 'Soon';
    if (bill.daysLeft < 0) return `Overdue by ${Math.abs(bill.daysLeft)}d`;
    if (bill.daysLeft === 0) return 'Due today';
    if (bill.daysLeft === 1) return 'Due tomorrow';
    return `in ${bill.daysLeft} days`;
  }

  async function handleCreateFlat(e) {
    e.preventDefault();
    if (!flatName.trim()) {
      toast.error('Please enter your flat name');
      return;
    }
    setSubmittingSetup(true);
    try {
      await createHousehold({
        name: flatName.trim(),
        shortName: (shortName.trim() || flatName.substring(0, 2)).toUpperCase(),
        location: locationName.trim() || 'Home',
      });
      toast.success(`Created "${flatName}"!`);
      setShowCreateModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to create household');
    } finally {
      setSubmittingSetup(false);
    }
  }

  async function handleJoinFlat(e) {
    e.preventDefault();
    if (!inviteCodeInput.trim()) {
      toast.error('Please enter the invite code');
      return;
    }
    setSubmittingSetup(true);
    try {
      await joinHousehold(inviteCodeInput.trim());
      toast.success('Joined household successfully!');
      setShowJoinModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to join household');
    } finally {
      setSubmittingSetup(false);
    }
  }

  // Calculate what you owe from verified ledger balances
  const totalOwed = balances?.youOwe ?? 0;

  const todayChores = (chores || []).filter(c => c.section === 'today' || !c.section);
  const upcomingBill = (bills || []).find(b => b.status === 'due-soon') || (bills || []).find(b => b.status === 'overdue') || (bills || []).find(b => b.status !== 'paid');
  const pendingShopping = (shopping || []).filter(s => !s.done);

  return (
    <div className="page">
      <motion.div variants={stagger} initial="hidden" animate="show">

        {/* Header */}
        <motion.div variants={fadeUp} className="home-header">
          <div>
            <p className="home-header__greeting">{getGreeting()}, {userName}</p>
            <h1 className="home-header__title">Here's what's happening<br />at home.</h1>
          </div>
          <div className="home-header__actions">
            <button
              className="btn btn--secondary btn--sm"
              onClick={() => setShowTestModal(true)}
              style={{ padding: '6px 10px', fontSize: 11, fontWeight: 700, borderRadius: 10, display: 'flex', alignItems: 'center', gap: 4 }}
              title="Test Notifications"
            >
              <Sparkles size={13} style={{ color: 'var(--terracotta)' }} />
              <span>Test</span>
            </button>
            <button
              className="home-header__bell"
              onClick={toggleNotificationCenter}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="home-header__badge">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button onClick={() => navigate('/profile')} aria-label="Profile">
              <Avatar name={userName} size="sm" />
            </button>
          </div>
        </motion.div>

        {/* ─── Loading skeleton ─── */}
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <SkeletonCard lines={2} />
            <SkeletonCard lines={3} />
          </div>
        )}

        {/* ─── Error state ─── */}
        {!loading && error && !hasHousehold && (
          <motion.div variants={fadeUp} className="card" style={{ padding: '24px 20px', marginBottom: 20, textAlign: 'center' }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--charcoal)', marginBottom: 6 }}>
              Could not load your household
            </p>
            <p style={{ fontSize: 12, color: 'var(--sage-gray)', marginBottom: 14 }}>{error}</p>
            <button className="btn btn--primary btn--sm" onClick={refetchAll}>
              Retry
            </button>
          </motion.div>
        )}

        {/* ─── If User has NO household yet ─── */}
        {!hasHousehold && !loading && !error && (
          <motion.div variants={fadeUp} className="card" style={{ padding: '24px 20px', marginBottom: 20, textAlign: 'center' }}>
            <div style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: 'rgba(36, 59, 54, 0.1)',
              color: 'var(--forest)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
            }}>
              <HomeIcon size={26} />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--charcoal)', marginBottom: 6 }}>
              Welcome to Dwellio, {userName}!
            </h2>
            <p style={{ fontSize: 13, color: 'var(--sage-gray)', maxWidth: 320, margin: '0 auto 20px auto', lineHeight: 1.5 }}>
              To start splitting expenses, managing chores, and receiving flatmate alerts, join or create your flat.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                className="btn btn--primary"
                style={{ padding: '12px 10px', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={15} /> Create Flat
              </button>
              <button
                className="btn btn--secondary"
                style={{ padding: '12px 10px', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={() => setShowJoinModal(true)}
              >
                <KeyRound size={15} /> Join with Code
              </button>
            </div>
          </motion.div>
        )}

        {/* ─── If User HAS a household ─── */}
        {hasHousehold && household && (
          <>
            {/* Household switcher / banner */}
            <motion.button
              variants={fadeUp}
              className="home-household card"
              onClick={() => navigate('/people')}
            >
              <div className="home-household__left">
                <div className="home-household__icon">{household.shortName || 'FL'}</div>
                <div>
                  <p className="home-household__name">{household.name}</p>
                  <p className="home-household__meta">{(members || []).length} {members?.length === 1 ? 'member' : 'members'}</p>
                </div>
              </div>
              <ChevronRight size={16} className="home-household__chevron" />
            </motion.button>

            {/* Attention banner — money owed */}
            {totalOwed > 0 && (
              <motion.div variants={fadeUp} className="home-banner">
                <div>
                  <p className="home-banner__label">You owe</p>
                  <p className="home-banner__amount">{formatCurrency(Math.round(totalOwed))}</p>
                  <p className="home-banner__sub">across unsettled expenses · settle up</p>
                </div>
                <button className="home-banner__btn" onClick={() => navigate('/expenses')}>
                  View <ArrowRight size={12} />
                </button>
              </motion.div>
            )}

            {/* Upcoming bill */}
            {upcomingBill && (
              <motion.button variants={fadeUp} className="home-bill card" onClick={() => navigate('/bills')}>
                <div className="home-bill__icon">
                  <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
                </div>
                <div className="home-bill__text">
                  <p className="home-bill__name">{upcomingBill.name} bill due</p>
                  <p className="home-bill__meta">{formatCurrency(upcomingBill.amount)} · {formatBillDueText(upcomingBill)}</p>
                </div>
                <ChevronRight size={16} className="home-household__chevron" />
              </motion.button>
            )}

            {/* Today's chores */}
            <motion.div variants={fadeUp} className="card home-section">
              <div className="card__header">
                <span className="card__header-title">
                  <CheckSquare size={14} style={{ color: 'var(--sage-gray)' }} />
                  Today's chores
                </span>
                <button className="card__header-action" onClick={() => navigate('/chores')}>
                  See all <ChevronRight size={12} />
                </button>
              </div>
              {todayChores.length === 0 ? (
                <div style={{ padding: '20px 16px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--sage-gray)' }}>Nothing needs doing today ✓</p>
                </div>
              ) : (
                todayChores.map((chore, i) => {
                  const isMyChore =
                    (chore.assigneeId && currentUserId && chore.assigneeId.toString() === currentUserId) ||
                    chore.assignee === userName;
                  return (
                  <button
                    key={chore.id}
                    className="card__row home-chore"
                    onClick={() => handleToggleChore(chore.id)}
                    style={{ borderBottom: i < todayChores.length - 1 ? '1px solid var(--border)' : 'none' }}
                  >
                    <div className={`home-chore__check ${chore.done ? 'home-chore__check--done' : ''}`}>
                      {chore.done && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                          <path d="M1 4l2.5 2.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <span className={`home-chore__label ${chore.done ? 'home-chore__label--done' : ''}`}>
                      {chore.label}
                    </span>
                    <span className="home-chore__assignee">{isMyChore ? 'You' : chore.assignee}</span>
                  </button>
                  );
                })
              )}
            </motion.div>

            {/* Shopping preview */}
            {pendingShopping.length > 0 && (
              <motion.div variants={fadeUp} className="card home-section">
                <div className="card__header">
                  <span className="card__header-title">
                    <ShoppingCart size={14} style={{ color: 'var(--sage-gray)' }} />
                    Shopping list
                  </span>
                  <button className="card__header-action" onClick={() => navigate('/shopping')}>
                    See all <ChevronRight size={12} />
                  </button>
                </div>
                <div className="home-shopping-chips">
                  {pendingShopping.slice(0, 5).map(item => (
                    <span key={item.id} className="home-shopping-chip">
                      {item.label}{item.quantity ? ` ${item.quantity}` : ''}
                    </span>
                  ))}
                  {pendingShopping.length > 5 && (
                    <span className="home-shopping-chip home-shopping-chip--more">+{pendingShopping.length - 5} more</span>
                  )}
                  <button className="home-shopping-add" onClick={() => navigate('/shopping')}>
                    <Plus size={10} /> Add item
                  </button>
                </div>
              </motion.div>
            )}

            {/* Quick actions */}
            <motion.div variants={fadeUp} className="home-section">
              <p className="home-quick-label">Quick actions</p>
              <div className="home-quick-grid">
                {[
                  { icon: '₹', label: 'Add expense', path: '/expenses' },
                  { icon: '⚡', label: 'Pay bill', path: '/bills' },
                  { icon: '✓', label: 'Add chore', path: '/chores' },
                  { icon: '🛒', label: 'Add item', path: '/shopping' },
                ].map(action => (
                  <button key={action.label} className="home-quick-btn" onClick={() => navigate(action.path)}>
                    <div className="home-quick-icon">{action.icon}</div>
                    <span className="home-quick-text">{action.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Recent activity */}
            {(activity || []).length > 0 && (
              <motion.div variants={fadeUp} className="card home-section">
                <div className="card__header">
                  <span className="card__header-title">
                    <Clock size={14} style={{ color: 'var(--sage-gray)' }} />
                    Recent activity
                  </span>
                </div>
                {activity.slice(0, 5).map((item, i) => (
                  <div
                    key={item.id || i}
                    className="card__row"
                    style={{ borderBottom: i < Math.min(activity.length, 5) - 1 ? '1px solid var(--border)' : 'none' }}
                  >
                    <Avatar name={item.avatar || item.text?.split(' ')[0] || 'Member'} size="xs" />
                    <p style={{ flex: 1, fontSize: 13, color: 'var(--charcoal)', lineHeight: 1.4 }}>{item.text}</p>
                    <span style={{ fontSize: 11, color: 'var(--sage-gray)', flexShrink: 0 }}>{item.time || 'Recent'}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </>
        )}
      </motion.div>

      {/* Create Flat Modal */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create a New Flat">
        <form onSubmit={handleCreateFlat} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-group">
            <label className="input-label">Flat / House Name *</label>
            <input
              className="input"
              placeholder="e.g. The Green House"
              value={flatName}
              onChange={e => setFlatName(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="form-group">
            <label className="input-label">Short Code (2–5 letters)</label>
            <input
              className="input"
              placeholder="e.g. GH"
              maxLength={5}
              value={shortName}
              onChange={e => setShortName(e.target.value.toUpperCase())}
            />
          </div>
          <div className="form-group">
            <label className="input-label">Location / City</label>
            <input
              className="input"
              placeholder="e.g. Mumbai, Maharashtra"
              value={locationName}
              onChange={e => setLocationName(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn--primary"
            style={{ padding: '12px', marginTop: 8 }}
            disabled={submittingSetup || !flatName.trim()}
          >
            {submittingSetup ? 'Creating...' : 'Create Household'}
          </button>
        </form>
      </Modal>

      {/* Join Flat Modal */}
      <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join an Existing Flat">
        <form onSubmit={handleJoinFlat} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 13, color: 'var(--sage-gray)', margin: 0 }}>
            Ask your flatmate for their flat invite code (e.g. <code>GH-1234</code>).
          </p>
          <div className="form-group">
            <label className="input-label">Invite Code *</label>
            <input
              className="input"
              placeholder="e.g. GH-1234"
              value={inviteCodeInput}
              onChange={e => setInviteCodeInput(e.target.value.toUpperCase())}
              autoFocus
              required
              style={{ letterSpacing: 2, fontWeight: 700, textAlign: 'center', fontSize: 16 }}
            />
          </div>
          <button
            type="submit"
            className="btn btn--primary"
            style={{ padding: '12px', marginTop: 8 }}
            disabled={submittingSetup || !inviteCodeInput.trim()}
          >
            {submittingSetup ? 'Joining...' : 'Join Household'}
          </button>
        </form>
      </Modal>

      <TestNotificationModal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
      />
    </div>
  );
}
