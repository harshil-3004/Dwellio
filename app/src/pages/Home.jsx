import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronRight,
  Plus,
  Bell,
  Clock,
  CheckSquare,
  ShoppingCart,
  Sparkles,
  Home as HomeIcon,
  KeyRound,
  UtensilsCrossed,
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
import { getGreeting, getLocalDateStr } from '../utils/helpers';
import { ui } from '../utils/styles';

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

  const {
    household,
    members,
    balances,
    chores,
    bills,
    shopping,
    meals,
    activity,
    loading,
    hasHousehold,
    error,
    refetchAll,
    toggleChore,
    createHousehold,
    joinHousehold,
  } = useHousehold();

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

  const totalOwed = balances?.youOwe ?? 0;
  const todayChores = (chores || []).filter((c) => c.section === 'today' || !c.section);
  const upcomingBill =
    (bills || []).find((b) => b.status === 'due-soon') ||
    (bills || []).find((b) => b.status === 'overdue') ||
    (bills || []).find((b) => b.status !== 'paid');
  const pendingShopping = (shopping || []).filter((s) => !s.done);
  const todayIso = getLocalDateStr(0);
  const todayMeals = (meals || []).filter((m) => m.date === todayIso);
  const todayMealPlates = todayMeals.reduce((sum, m) => sum + (m.counts?.totalPlates || 0), 0);

  return (
    <div className={ui.page}>
      <motion.div variants={stagger} initial="hidden" animate="show">
        <motion.div variants={fadeUp} className="flex items-start justify-between gap-3 mb-5">
          <div>
            <p className="text-[13px] text-sage-gray mb-1">
              {getGreeting()}, {userName}
            </p>
            <h1 className="text-[20px] font-extrabold text-charcoal leading-[1.3]">
              Here's what's happening
              <br />
              at home.
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {import.meta.env.DEV && (
              <button
                type="button"
                className={`${ui.btnSecondary} ${ui.btnSm} !px-2.5 !py-1.5 !text-[11px] !font-bold !rounded-[10px]`}
                onClick={() => setShowTestModal(true)}
                title="Test Notifications"
              >
                <Sparkles size={13} className="text-terracotta" />
                <span>Test</span>
              </button>
            )}
            <button
              type="button"
              className="w-9 h-9 rounded-full bg-secondary hover:bg-border flex items-center justify-center relative text-charcoal transition-colors"
              onClick={toggleNotificationCenter}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-terracotta text-white rounded-lg text-[10px] font-extrabold flex items-center justify-center px-1 border-[1.5px] border-background">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button type="button" onClick={() => navigate('/profile')} aria-label="Profile">
              <Avatar name={userName} size="sm" />
            </button>
          </div>
        </motion.div>

        {loading && (
          <div className="flex flex-col gap-2.5">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={3} />
          </div>
        )}

        {!loading && error && !hasHousehold && (
          <motion.div variants={fadeUp} className={`${ui.card} px-5 py-6 mb-5 text-center`}>
            <p className="text-[14px] font-semibold text-charcoal mb-1.5">Could not load your household</p>
            <p className="text-[12px] text-sage-gray mb-3.5">{error}</p>
            <button type="button" className={`${ui.btnPrimary} ${ui.btnSm}`} onClick={refetchAll}>
              Retry
            </button>
          </motion.div>
        )}

        {!hasHousehold && !loading && !error && (
          <motion.div variants={fadeUp} className={`${ui.card} px-5 py-6 mb-5 text-center`}>
            <div className="w-[52px] h-[52px] rounded-2xl bg-forest/10 text-forest flex items-center justify-center mx-auto mb-4">
              <HomeIcon size={26} />
            </div>
            <h2 className="text-[18px] font-bold text-charcoal mb-1.5">Welcome to Dwellio, {userName}!</h2>
            <p className="text-[13px] text-sage-gray max-w-[320px] mx-auto mb-5 leading-normal">
              To start splitting expenses, managing chores, and receiving flatmate alerts, join or create your flat.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                className={`${ui.btnPrimary} !py-3 !px-2.5 !text-[13px]`}
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={15} /> Create Flat
              </button>
              <button
                type="button"
                className={`${ui.btnSecondary} !py-3 !px-2.5 !text-[13px]`}
                onClick={() => setShowJoinModal(true)}
              >
                <KeyRound size={15} /> Join with Code
              </button>
            </div>
          </motion.div>
        )}

        {hasHousehold && household && (
          <>
            <motion.button
              variants={fadeUp}
              type="button"
              className={`${ui.card} flex items-center justify-between px-4 py-3 mb-3 w-full text-left hover:border-forest`}
              onClick={() => navigate('/people')}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-forest text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                  {household.shortName || 'FL'}
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-charcoal">{household.name}</p>
                  <p className="text-[11px] text-sage-gray mt-px">
                    {(members || []).length} {members?.length === 1 ? 'member' : 'members'}
                  </p>
                </div>
              </div>
              <ChevronRight size={16} className="text-sage-gray" />
            </motion.button>

            {totalOwed > 0 && (
              <motion.div
                variants={fadeUp}
                className="rounded-[14px] p-4 mb-2.5 flex items-start justify-between gap-3 bg-forest text-ivory"
              >
                <div>
                  <p className="text-[11px] font-medium opacity-70 mb-1">You owe</p>
                  <p className="text-[24px] font-extrabold">{formatCurrency(Math.round(totalOwed))}</p>
                  <p className="text-[11px] opacity-65 mt-1">across unsettled expenses · settle up</p>
                </div>
                <button
                  type="button"
                  className="flex items-center gap-1 px-3.5 py-[7px] rounded-lg bg-white/15 hover:bg-white/25 text-white text-[12px] font-semibold shrink-0 mt-1 transition-colors"
                  onClick={() => navigate('/expenses')}
                >
                  View <ArrowRight size={12} />
                </button>
              </motion.div>
            )}

            {upcomingBill && (
              <motion.button
                variants={fadeUp}
                type="button"
                className={`${ui.card} flex items-center gap-3 px-4 py-3 mb-2.5 w-full text-left hover:border-terracotta`}
                onClick={() => navigate('/bills')}
              >
                <div className="w-8 h-8 rounded-lg bg-terracotta/12 text-terracotta flex items-center justify-center shrink-0">
                  <svg
                    width={14}
                    height={14}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-[13px] font-semibold text-charcoal">{upcomingBill.name} bill due</p>
                  <p className="text-[11px] text-sage-gray mt-px">
                    {formatCurrency(upcomingBill.amount)} · {formatBillDueText(upcomingBill)}
                  </p>
                </div>
                <ChevronRight size={16} className="text-sage-gray" />
              </motion.button>
            )}

            <motion.div variants={fadeUp} className={`${ui.card} mb-2.5`}>
              <div className={ui.cardHeader}>
                <span className={ui.cardHeaderTitle}>
                  <CheckSquare size={14} className="text-sage-gray" />
                  Today's chores
                </span>
                <button type="button" className={ui.cardHeaderAction} onClick={() => navigate('/chores')}>
                  See all <ChevronRight size={12} />
                </button>
              </div>
              {todayChores.length === 0 ? (
                <div className="py-5 px-4 text-center">
                  <p className="text-[13px] text-sage-gray">Nothing needs doing today ✓</p>
                </div>
              ) : (
                todayChores.map((chore, i) => {
                  const isMyChore =
                    (chore.assigneeId && currentUserId && chore.assigneeId.toString() === currentUserId) ||
                    chore.assignee === userName;
                  return (
                    <button
                      type="button"
                      key={chore.id}
                      className={`flex items-center gap-3 px-4 py-3 w-full text-left cursor-pointer hover:bg-secondary transition-colors ${
                        i < todayChores.length - 1 ? 'border-b border-border' : ''
                      }`}
                      onClick={() => handleToggleChore(chore.id)}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-200 ${
                          chore.done ? 'bg-success border-success' : 'border-border'
                        }`}
                      >
                        {chore.done && (
                          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                            <path
                              d="M1 4l2.5 2.5L9 1"
                              stroke="white"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </div>
                      <span
                        className={`text-[13px] flex-1 transition-all duration-200 ${
                          chore.done ? 'line-through text-sage-gray' : 'text-charcoal'
                        }`}
                      >
                        {chore.label}
                      </span>
                      <span className="text-[11px] text-sage-gray shrink-0">
                        {isMyChore ? 'You' : chore.assignee}
                      </span>
                    </button>
                  );
                })
              )}
            </motion.div>

            {pendingShopping.length > 0 && (
              <motion.div variants={fadeUp} className={`${ui.card} mb-2.5`}>
                <div className={ui.cardHeader}>
                  <span className={ui.cardHeaderTitle}>
                    <ShoppingCart size={14} className="text-sage-gray" />
                    Shopping list
                  </span>
                  <button type="button" className={ui.cardHeaderAction} onClick={() => navigate('/shopping')}>
                    See all <ChevronRight size={12} />
                  </button>
                </div>
                <div className="px-4 py-3 flex flex-wrap gap-1.5">
                  {pendingShopping.slice(0, 5).map((item) => (
                    <span
                      key={item.id}
                      className="text-[12px] px-3 py-[5px] rounded-full bg-secondary text-charcoal font-medium"
                    >
                      {item.label}
                      {item.quantity ? ` ${item.quantity}` : ''}
                    </span>
                  ))}
                  {pendingShopping.length > 5 && (
                    <span className="text-[12px] px-3 py-[5px] rounded-full bg-secondary text-sage-gray font-medium">
                      +{pendingShopping.length - 5} more
                    </span>
                  )}
                  <button
                    type="button"
                    className="text-[12px] px-3 py-[5px] rounded-full border border-dashed border-border text-sage-gray flex items-center gap-1 font-medium hover:border-forest hover:text-forest transition-colors"
                    onClick={() => navigate('/shopping')}
                  >
                    <Plus size={10} /> Add item
                  </button>
                </div>
              </motion.div>
            )}

              <motion.button
                variants={fadeUp}
                type="button"
                className={`${ui.card} flex items-center gap-3 px-4 py-3 mb-2.5 w-full text-left hover:border-forest`}
                onClick={() => navigate('/meals')}
              >
                <div className="w-8 h-8 rounded-lg bg-forest/10 text-forest flex items-center justify-center shrink-0">
                  <UtensilsCrossed size={14} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-charcoal">Today&apos;s meals & cook count</p>
                  <p className="text-[11px] text-sage-gray mt-px truncate">
                    {todayMealPlates > 0
                      ? `${todayMealPlates} plate${todayMealPlates === 1 ? '' : 's'} marked IN across today's meals`
                      : 'Tap to mark if you are IN or OUT for today'}
                  </p>
                </div>
                <ChevronRight size={16} className="text-sage-gray" />
              </motion.button>

            <motion.div variants={fadeUp} className="mb-2.5">
              <p className="text-[11px] font-semibold text-sage-gray uppercase tracking-[0.5px] mb-2.5">
                Quick actions
              </p>
              <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-2">
                {[
                  { icon: '₹', label: 'Add expense', path: '/expenses' },
                  { icon: '⚡', label: 'Pay bill', path: '/bills' },
                  { icon: '🍽️', label: 'Meals', path: '/meals' },
                  { icon: '🛒', label: 'Add item', path: '/shopping' },
                ].map((action) => (
                  <button
                    type="button"
                    key={action.label}
                    className="flex flex-col items-center gap-2 py-3 px-2 rounded-xl bg-card border border-border hover:border-forest hover:bg-secondary transition-all duration-150"
                    onClick={() => navigate(action.path)}
                  >
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-[14px]">
                      {action.icon}
                    </div>
                    <span className="text-[11px] font-medium text-charcoal">{action.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>

            {(activity || []).length > 0 && (
              <motion.div variants={fadeUp} className={`${ui.card} mb-2.5`}>
                <div className={ui.cardHeader}>
                  <span className={ui.cardHeaderTitle}>
                    <Clock size={14} className="text-sage-gray" />
                    Recent activity
                  </span>
                </div>
                {activity.slice(0, 5).map((item, i) => (
                  <div
                    key={item.id || i}
                    className={`flex items-center gap-3 px-4 py-3 ${
                      i < Math.min(activity.length, 5) - 1 ? 'border-b border-border' : ''
                    }`}
                  >
                    <Avatar name={item.avatar || item.text?.split(' ')[0] || 'Member'} size="xs" />
                    <p className="flex-1 text-[13px] text-charcoal leading-[1.4]">{item.text}</p>
                    <span className="text-[11px] text-sage-gray shrink-0">{item.time || 'Recent'}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </>
        )}
      </motion.div>

      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create a New Flat">
        <form onSubmit={handleCreateFlat} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Flat / House Name *</label>
            <input
              className={ui.input}
              placeholder="e.g. The Green House"
              value={flatName}
              onChange={(e) => setFlatName(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div>
            <label className={ui.label}>Short Code (2–5 letters)</label>
            <input
              className={ui.input}
              placeholder="e.g. GH"
              maxLength={5}
              value={shortName}
              onChange={(e) => setShortName(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className={ui.label}>Location / City</label>
            <input
              className={ui.input}
              placeholder="e.g. Mumbai, Maharashtra"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className={`${ui.btnPrimary} py-3 mt-2`}
            disabled={submittingSetup || !flatName.trim()}
          >
            {submittingSetup ? 'Creating...' : 'Create Household'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join an Existing Flat">
        <form onSubmit={handleJoinFlat} className="flex flex-col gap-3">
          <p className="text-[13px] text-sage-gray m-0">
            Ask your flatmate for their flat invite code (e.g. <code>GH-1234</code>).
          </p>
          <div>
            <label className={ui.label}>Invite Code *</label>
            <input
              className={`${ui.input} tracking-[2px] font-bold text-center !text-[16px]`}
              placeholder="e.g. GH-1234"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              autoFocus
              required
            />
          </div>
          <button
            type="submit"
            className={`${ui.btnPrimary} py-3 mt-2`}
            disabled={submittingSetup || !inviteCodeInput.trim()}
          >
            {submittingSetup ? 'Joining...' : 'Join Household'}
          </button>
        </form>
      </Modal>

      {import.meta.env.DEV && (
        <TestNotificationModal isOpen={showTestModal} onClose={() => setShowTestModal(false)} />
      )}
    </div>
  );
}
