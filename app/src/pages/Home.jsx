import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Home as HomeIcon,
  KeyRound,
  Plus,
  Receipt,
  ShoppingCart,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ds/Button';
import Surface from '../components/ds/Surface';
import Badge from '../components/ds/Badge';
import AmbientHouseScene from '../components/ds/AmbientHouseScene';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { SkeletonLine, SkeletonCircle } from '../components/ui/Skeleton';
import TestNotificationModal from '../components/ui/TestNotificationModal';
import { formatCurrency } from '../utils/formatCurrency';
import { getGreeting, getLocalDateStr } from '../utils/helpers';
import { ui } from '../utils/styles';

function HomeSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)] gap-4" aria-label="Loading dashboard">
      <div className="flex flex-col gap-4 min-w-0">
        <div className="rounded-[24px] bg-card border border-border p-6 h-[184px]">
          <SkeletonLine width="32%" height={12} />
          <div className="mt-3"><SkeletonLine width="52%" height={36} /></div>
          <div className="mt-4"><SkeletonLine width="70%" height={12} /></div>
        </div>
        <div className="rounded-[18px] bg-card border border-border p-5">
          <div className="flex items-center gap-3 mb-4">
            <SkeletonCircle size={28} />
            <SkeletonLine width="40%" height={14} />
          </div>
          <SkeletonLine width="90%" height={14} />
          <SkeletonLine width="72%" height={14} />
          <SkeletonLine width="82%" height={14} />
        </div>
      </div>
      <div className="flex flex-col gap-4 min-w-0">
        <div className="rounded-[18px] bg-card border border-border p-4 grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-[72px] rounded-[12px] animate-skeleton" />
          ))}
        </div>
        <div className="rounded-[18px] bg-card border border-border p-5">
          <SkeletonLine width="45%" height={14} />
          <SkeletonLine width="80%" height={12} />
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { unreadCount, toggleNotificationCenter } = useNotification();
  const toast = useToast();

  const rootRef = useRef(null);
  const balanceNumberRef = useRef(null);
  const hasAnimatedRef = useRef(false);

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
  const firstName = userName.split(' ')[0] || userName;
  const currentUserId = (user?.id || user?._id || '').toString();

  const totalOwed = balances?.youOwe ?? 0;
  const totalOwedToYou = balances?.owedToYou ?? 0;
  const todayChores = (chores || []).filter((c) => c.section === 'today' || !c.section);
  const todayChoresDone = todayChores.filter((c) => c.done).length;
  const upcomingBill =
    (bills || []).find((b) => b.status === 'due-soon') ||
    (bills || []).find((b) => b.status === 'overdue') ||
    (bills || []).find((b) => b.status !== 'paid');
  const pendingShopping = (shopping || []).filter((s) => !s.done);
  const todayIso = getLocalDateStr(0);
  const todayMeals = (meals || []).filter((m) => m.date === todayIso);
  const todayMealPlates = todayMeals.reduce((sum, m) => sum + (m.counts?.totalPlates || 0), 0);

  const heroMode = totalOwed > 0 ? 'owe' : totalOwedToYou > 0 ? 'owed' : 'clear';
  const heroAmount = heroMode === 'owe' ? Math.round(totalOwed) : Math.round(totalOwedToYou);

  // Orchestrated one-shot GSAP entrance (strictly separated from framer-motion PageTransition)
  useEffect(() => {
    if (loading || !rootRef.current || hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    const mm = gsap.matchMedia();
    mm.add(
      {
        motionOk: '(prefers-reduced-motion: no-preference)',
        reduceMotion: '(prefers-reduced-motion: reduce)',
      },
      (context) => {
        if (!context.conditions.motionOk) return;
        const targets = rootRef.current?.querySelectorAll('[data-gsap="reveal"]');
        if (targets?.length) {
          gsap.fromTo(
            targets,
            { y: 14, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.48,
              stagger: 0.055,
              ease: 'power3.out',
              clearProps: 'transform,opacity,visibility',
            }
          );
        }
      },
      rootRef
    );

    return () => mm.revert();
  }, [loading, hasHousehold]);

  // Smooth GSAP counter tween for hero balance figure
  useEffect(() => {
    const el = balanceNumberRef.current;
    if (!el || heroMode === 'clear') return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const counter = { val: 0 };
      gsap.to(counter, {
        val: heroAmount,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate: () => {
          if (el) el.textContent = formatCurrency(Math.round(counter.val));
        },
        onComplete: () => {
          if (el) el.textContent = formatCurrency(heroAmount);
        },
      });
    });
    mm.add('(prefers-reduced-motion: reduce)', () => {
      el.textContent = formatCurrency(heroAmount);
    });

    return () => mm.revert();
  }, [heroAmount, heroMode]);

  async function handleToggleChore(chore, event) {
    const checkEl = event?.currentTarget?.querySelector('[data-gsap="chore-check"]');
    if (checkEl && !chore.done && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(checkEl, { scale: 0.78 }, { scale: 1, duration: 0.32, ease: 'back.out(2.2)' });
    }
    try {
      await toggleChore(chore.id);
    } catch (err) {
      toast.error(err.message || 'Failed to update chore');
    }
  }

  function formatBillDueText(bill) {
    if (typeof bill.daysLeft !== 'number') return bill.due || 'Due soon';
    if (bill.daysLeft < 0) return `Overdue by ${Math.abs(bill.daysLeft)} day${Math.abs(bill.daysLeft) === 1 ? '' : 's'}`;
    if (bill.daysLeft === 0) return 'Due today';
    if (bill.daysLeft === 1) return 'Due tomorrow';
    return `Due in ${bill.daysLeft} days`;
  }

  function getBillBadgeTone(bill) {
    if (bill.status === 'overdue' || (typeof bill.daysLeft === 'number' && bill.daysLeft < 0)) return 'danger';
    if (bill.status === 'due-soon' || (typeof bill.daysLeft === 'number' && bill.daysLeft <= 3)) return 'accent';
    return 'neutral';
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

  const quickActions = [
    { label: 'Add expense', sub: 'Split a cost', Icon: Receipt, path: '/expenses', tone: 'bg-[var(--brand-soft)] text-primary' },
    { label: 'Pay bill', sub: 'Rent or utilities', Icon: Zap, path: '/bills', tone: 'bg-[var(--accent-soft)] text-accent' },
    { label: 'Meals', sub: 'Mark in or out', Icon: UtensilsCrossed, path: '/meals', tone: 'bg-[var(--success-soft)] text-success' },
    { label: 'Add item', sub: 'Shopping list', Icon: ShoppingCart, path: '/shopping', tone: 'bg-[var(--warning-soft)] text-warning' },
  ];

  return (
    <div ref={rootRef} className={ui.pageWide}>
      {/* Page Header */}
      <header className="flex items-start justify-between gap-3 mb-5 md:mb-6">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground mb-1">
            {getGreeting()}, {firstName}
          </p>
          <h1 className="font-display text-[25px] sm:text-[30px] font-extrabold text-foreground leading-[1.12] tracking-[-0.03em]">
            {hasHousehold ? 'Home at a glance' : 'Welcome to Dwellio'}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {import.meta.env.DEV && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowTestModal(true)}
              title="Test Notifications"
            >
              <Sparkles size={14} className="text-accent" />
              <span>Test</span>
            </Button>
          )}

          {/* Desktop header actions (mobile uses AppShell sticky top bar to avoid duplicate controls) */}
          <div className="hidden md:flex items-center gap-2">
            {hasHousehold && household && (
              <button
                type="button"
                onClick={() => navigate('/people')}
                className="inline-flex items-center gap-2 min-h-[40px] pl-2 pr-3 rounded-full bg-card border border-border hover:border-primary/45 transition-colors cursor-pointer"
                title="View household members and info"
              >
                <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
                  {household.shortName || 'FL'}
                </span>
                <span className="text-[13px] font-semibold text-foreground truncate max-w-[140px]">
                  {household.name}
                </span>
                <span className="text-[12px] text-muted-foreground tabular-nums">
                  {(members || []).length}
                </span>
              </button>
            )}
            <button
              type="button"
              className="w-10 h-10 rounded-full bg-card border border-border hover:border-primary/45 flex items-center justify-center relative text-foreground transition-colors cursor-pointer"
              onClick={toggleNotificationCenter}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-accent text-accent-foreground rounded-full text-[10px] font-extrabold flex items-center justify-center px-1 tabular-nums ring-2 ring-background">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label="Open profile"
            >
              <Avatar name={userName} size="md" className="w-10 h-10 text-[13px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Loading State */}
      {loading && <HomeSkeleton />}

      {/* Error State (no household loaded) */}
      {!loading && error && !hasHousehold && (
        <Surface tone="panel" className="px-6 py-10 text-center max-w-[480px] mx-auto">
          <div className="w-12 h-12 rounded-[14px] bg-[var(--danger-soft)] text-danger flex items-center justify-center mx-auto mb-4">
            <HomeIcon size={22} />
          </div>
          <h2 className="font-display text-[19px] font-bold text-foreground mb-1.5">
            Could not load your household
          </h2>
          <p className="text-[13.5px] text-muted-foreground mb-5 max-w-[340px] mx-auto">{error}</p>
          <Button variant="primary" onClick={refetchAll}>
            Try again
          </Button>
        </Surface>
      )}

      {/* Empty State: No Household Yet (features lazy Three.js architectural home accent) */}
      {!hasHousehold && !loading && !error && (
        <Surface
          data-gsap="reveal"
          tone="hero"
          className="blueprint-grid p-6 sm:p-8 lg:p-10 max-w-[820px]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.35fr)_minmax(180px,1fr)] gap-6 items-center relative z-10">
            <div>
              <Badge tone="inverted" className="mb-4">
                Set up your shared space
              </Badge>
              <h2 className="font-display text-[24px] sm:text-[30px] font-extrabold leading-[1.15] tracking-[-0.03em] text-white mb-3">
                Split rent, bills, and chores without the group-chat chaos.
              </h2>
              <p className="text-[14px] text-[var(--hero-muted)] max-w-[420px] leading-relaxed mb-6">
                Create a new home for your flatmates or join an existing one with an invite code.
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-[14px] bg-white text-[#0F4C45] font-semibold text-[14.5px] hover:bg-[#F2F5F4] active:scale-[0.985] transition-all cursor-pointer"
                >
                  <Plus size={17} /> Create flat
                </button>
                <button
                  type="button"
                  onClick={() => setShowJoinModal(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-[14px] bg-white/12 text-white border border-white/20 font-semibold text-[14.5px] hover:bg-white/20 active:scale-[0.985] transition-all cursor-pointer"
                >
                  <KeyRound size={16} /> Join with code
                </button>
              </div>
            </div>

            <div className="h-[190px] sm:h-[220px] w-full max-w-[260px] mx-auto">
              <AmbientHouseScene tone="hero" className="w-full h-full" />
            </div>
          </div>
        </Surface>
      )}

      {/* Active Household Dashboard */}
      {hasHousehold && household && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)] gap-4 items-start">
          {/* Primary Column */}
          <div className="flex flex-col gap-4 min-w-0">
            {/* Mobile household chip (desktop shows this in top header) */}
            <button
              data-gsap="reveal"
              type="button"
              className="flex md:hidden items-center justify-between gap-3 px-3.5 py-2.5 min-h-[54px] rounded-[16px] bg-card border border-border hover:border-primary/45 w-full text-left transition-colors cursor-pointer"
              onClick={() => navigate('/people')}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-[11px] bg-primary text-primary-foreground flex items-center justify-center text-[12px] font-bold shrink-0">
                  {household.shortName || 'FL'}
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-foreground truncate">{household.name}</p>
                  <p className="text-[12px] text-muted-foreground tabular-nums">
                    {(members || []).length} {members?.length === 1 ? 'member' : 'members'}
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="text-muted-foreground shrink-0" />
            </button>

            {/* Hero Shared Ledger Card + Lazy Three.js Isometric Accent */}
            <Surface data-gsap="reveal" tone="hero" className="blueprint-grid p-5 sm:p-6">
              {/* Decorative architectural 3D accent (non-blocking, lazy-loaded, static SVG fallback) */}
              <div className="pointer-events-none select-none absolute -right-4 -bottom-4 sm:right-2 sm:top-1/2 sm:-translate-y-1/2 w-[132px] h-[132px] sm:w-[176px] sm:h-[176px] opacity-60 sm:opacity-95">
                <AmbientHouseScene tone="hero" className="w-full h-full" />
              </div>

              <div className="relative z-10 max-w-[78%] sm:max-w-[68%]">
                {heroMode === 'owe' && (
                  <>
                    <p className="text-[13px] font-medium text-[var(--hero-muted)] mb-1.5">
                      You owe across unsettled expenses
                    </p>
                    <p
                      ref={balanceNumberRef}
                      className="font-display text-[34px] sm:text-[42px] font-extrabold leading-[1.02] tracking-[-0.04em] text-white tabular-nums"
                    >
                      {formatCurrency(heroAmount)}
                    </p>
                    <p className="text-[12.5px] text-[var(--hero-muted)] mt-2 tabular-nums">
                      {totalOwedToYou > 0
                        ? `Flatmates also owe you ${formatCurrency(Math.round(totalOwedToYou))}`
                        : `${(members || []).length} flatmates sharing this ledger`}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('/expenses')}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[12px] bg-white text-[#0F4C45] text-[13.5px] font-bold hover:bg-[#F2F5F4] active:scale-[0.985] transition-all cursor-pointer"
                      >
                        Settle up <ArrowRight size={15} />
                      </button>
                    </div>
                  </>
                )}

                {heroMode === 'owed' && (
                  <>
                    <p className="text-[13px] font-medium text-[var(--hero-muted)] mb-1.5">
                      Owed to you right now
                    </p>
                    <p
                      ref={balanceNumberRef}
                      className="font-display text-[34px] sm:text-[42px] font-extrabold leading-[1.02] tracking-[-0.04em] text-white tabular-nums"
                    >
                      {formatCurrency(heroAmount)}
                    </p>
                    <p className="text-[12.5px] text-[var(--hero-muted)] mt-2">
                      You don&apos;t owe anyone anything today.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('/expenses')}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[12px] bg-white text-[#0F4C45] text-[13.5px] font-bold hover:bg-[#F2F5F4] active:scale-[0.985] transition-all cursor-pointer"
                      >
                        View ledger <ArrowRight size={15} />
                      </button>
                    </div>
                  </>
                )}

                {heroMode === 'clear' && (
                  <>
                    <Badge tone="inverted" className="mb-3">
                      <CheckCircle2 size={12} /> All settled
                    </Badge>
                    <p className="font-display text-[26px] sm:text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-white">
                      Balances are even
                    </p>
                    <p className="text-[13px] text-[var(--hero-muted)] mt-2">
                      Everyone in {household.name} is square right now.
                    </p>
                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() => navigate('/expenses')}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[12px] bg-white text-[#0F4C45] text-[13.5px] font-bold hover:bg-[#F2F5F4] active:scale-[0.985] transition-all cursor-pointer"
                      >
                        <Plus size={15} /> Add expense
                      </button>
                    </div>
                  </>
                )}
              </div>
            </Surface>

            {/* Quick Actions (surfaces higher on mobile below hero via order) */}
            <div data-gsap="reveal" className="lg:hidden grid grid-cols-2 gap-2.5">
              {quickActions.map(({ label, sub, Icon, path, tone }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => navigate(path)}
                  className="flex items-center gap-3 p-3 min-h-[64px] rounded-[16px] bg-card border border-border hover:border-primary/45 text-left transition-colors active:scale-[0.985] cursor-pointer"
                >
                  <span className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${tone}`}>
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold text-foreground leading-tight truncate">
                      {label}
                    </span>
                    <span className="block text-[11.5px] text-muted-foreground leading-tight mt-0.5 truncate">
                      {sub}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            {/* Today's Chores */}
            <Surface data-gsap="reveal" tone="panel">
              <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-border">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckSquare size={16} className="text-primary shrink-0" />
                  <h2 className="font-display text-[15.5px] font-bold text-foreground truncate">
                    Today&apos;s chores
                  </h2>
                  {todayChores.length > 0 && (
                    <Badge tone={todayChoresDone === todayChores.length ? 'success' : 'neutral'} className="tabular-nums">
                      {todayChoresDone}/{todayChores.length}
                    </Badge>
                  )}
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] px-2 -mr-2 rounded-lg text-[12.5px] font-semibold text-muted-foreground hover:text-primary hover:bg-secondary transition-colors cursor-pointer shrink-0"
                  onClick={() => navigate('/chores')}
                >
                  See all <ChevronRight size={14} />
                </button>
              </div>

              {todayChores.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <div className="w-10 h-10 rounded-full bg-[var(--success-soft)] text-success flex items-center justify-center mx-auto mb-2.5">
                    <Check size={18} strokeWidth={2.5} />
                  </div>
                  <p className="text-[14px] font-semibold text-foreground">Nothing needs doing today</p>
                  <p className="text-[12.5px] text-muted-foreground mt-0.5">
                    All scheduled tasks for today are cleared.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {todayChores.map((chore) => {
                    const isMyChore =
                      (chore.assigneeId && currentUserId && chore.assigneeId.toString() === currentUserId) ||
                      chore.assignee === userName;
                    return (
                      <button
                        type="button"
                        key={chore.id}
                        className="flex items-center gap-3 px-4 sm:px-5 py-3 min-h-[54px] w-full text-left cursor-pointer hover:bg-secondary/60 transition-colors"
                        onClick={(e) => handleToggleChore(chore, e)}
                      >
                        <span
                          data-gsap="chore-check"
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors duration-150 ${
                            chore.done
                              ? 'bg-success border-success text-white'
                              : 'border-border bg-card hover:border-primary'
                          }`}
                          aria-hidden="true"
                        >
                          {chore.done && <Check size={13} strokeWidth={3} />}
                        </span>
                        <span
                          className={`text-[14px] flex-1 min-w-0 break-words leading-snug transition-colors ${
                            chore.done ? 'line-through text-muted-foreground' : 'text-foreground font-medium'
                          }`}
                        >
                          {chore.label}
                        </span>
                        <Badge tone={isMyChore ? 'brand' : 'neutral'} className="shrink-0">
                          {isMyChore ? 'You' : chore.assignee}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </Surface>

            {/* Shopping List */}
            {pendingShopping.length > 0 && (
              <Surface data-gsap="reveal" tone="panel">
                <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-border">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShoppingCart size={16} className="text-primary shrink-0" />
                    <h2 className="font-display text-[15.5px] font-bold text-foreground truncate">
                      Shopping list
                    </h2>
                    <Badge tone="neutral" className="tabular-nums">
                      {pendingShopping.length}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] px-2 -mr-2 rounded-lg text-[12.5px] font-semibold text-muted-foreground hover:text-primary hover:bg-secondary transition-colors cursor-pointer shrink-0"
                    onClick={() => navigate('/shopping')}
                  >
                    See all <ChevronRight size={14} />
                  </button>
                </div>
                <div className="px-4 sm:px-5 py-4 flex flex-wrap gap-2">
                  {pendingShopping.slice(0, 5).map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center text-[13px] px-3 py-1.5 rounded-[10px] bg-secondary text-foreground font-medium border border-border/60"
                    >
                      {item.label}
                      {item.quantity ? (
                        <span className="text-muted-foreground ml-1.5 text-[12px]">{item.quantity}</span>
                      ) : null}
                    </span>
                  ))}
                  {pendingShopping.length > 5 && (
                    <span className="inline-flex items-center text-[12.5px] px-3 py-1.5 rounded-[10px] bg-muted text-muted-foreground font-semibold tabular-nums">
                      +{pendingShopping.length - 5} more
                    </span>
                  )}
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-[12.5px] px-3 py-1.5 min-h-[36px] rounded-[10px] border border-dashed border-border text-primary font-semibold hover:border-primary hover:bg-[var(--brand-soft)] transition-colors cursor-pointer"
                    onClick={() => navigate('/shopping')}
                  >
                    <Plus size={13} /> Add item
                  </button>
                </div>
              </Surface>
            )}
          </div>

          {/* Secondary Column */}
          <div className="flex flex-col gap-4 min-w-0">
            {/* Desktop Quick Actions */}
            <Surface data-gsap="reveal" tone="panel" className="hidden lg:block p-4">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="font-display text-[15.5px] font-bold text-foreground">Quick actions</h2>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {quickActions.map(({ label, sub, Icon, path, tone }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => navigate(path)}
                    className="group flex flex-col items-start gap-2.5 p-3.5 rounded-[14px] bg-background border border-border hover:border-primary/50 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-full flex items-center justify-between">
                      <span className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 ${tone}`}>
                        <Icon size={17} />
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-muted-foreground group-hover:text-primary transition-colors"
                      />
                    </div>
                    <div>
                      <span className="block text-[13.5px] font-semibold text-foreground leading-tight">
                        {label}
                      </span>
                      <span className="block text-[11.5px] text-muted-foreground mt-0.5 leading-tight">
                        {sub}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </Surface>

            {/* Upcoming Bill */}
            {upcomingBill && (
              <Surface
                data-gsap="reveal"
                tone="interactive"
                as="button"
                type="button"
                onClick={() => navigate('/bills')}
                className="p-4 sm:p-5 w-full text-left flex items-start gap-3.5 cursor-pointer"
              >
                <div className="w-11 h-11 rounded-[14px] bg-[var(--accent-soft)] text-accent flex items-center justify-center shrink-0">
                  <Zap size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-[14.5px] font-bold text-foreground truncate">
                      {upcomingBill.name} bill
                    </p>
                    <ChevronRight size={16} className="text-muted-foreground shrink-0" />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-[20px] font-extrabold text-foreground tabular-nums leading-none">
                      {upcomingBill.needsAmount ? 'TBD' : formatCurrency(upcomingBill.amount)}
                    </span>
                    <Badge tone={getBillBadgeTone(upcomingBill)}>
                      {formatBillDueText(upcomingBill)}
                    </Badge>
                  </div>
                </div>
              </Surface>
            )}

            {/* Today's Meals */}
            <Surface
              data-gsap="reveal"
              tone="interactive"
              as="button"
              type="button"
              onClick={() => navigate('/meals')}
              className="p-4 sm:p-5 w-full text-left flex items-center gap-3.5 cursor-pointer"
            >
              <div className="w-11 h-11 rounded-[14px] bg-[var(--brand-soft)] text-primary flex items-center justify-center shrink-0">
                <UtensilsCrossed size={19} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] font-bold text-foreground">Today&apos;s meals & cook count</p>
                <p className="text-[12.5px] text-muted-foreground mt-0.5 tabular-nums">
                  {todayMealPlates > 0
                    ? `${todayMealPlates} plate${todayMealPlates === 1 ? '' : 's'} marked in for today`
                    : 'Tap to mark if you are in or out today'}
                </p>
              </div>
              <ChevronRight size={16} className="text-muted-foreground shrink-0" />
            </Surface>

            {/* Recent Activity */}
            {(activity || []).length > 0 && (
              <Surface data-gsap="reveal" tone="panel">
                <div className="flex items-center gap-2 px-4 sm:px-5 py-3.5 border-b border-border">
                  <Clock size={16} className="text-primary shrink-0" />
                  <h2 className="font-display text-[15.5px] font-bold text-foreground">Recent activity</h2>
                </div>
                <div className="divide-y divide-border">
                  {activity.slice(0, 5).map((item, i) => (
                    <div key={item.id || i} className="flex items-start gap-3 px-4 sm:px-5 py-3">
                      <Avatar
                        name={item.avatar || item.text?.split(' ')[0] || 'Member'}
                        size="sm"
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] text-foreground leading-snug break-words">{item.text}</p>
                        <p className="text-[11.5px] text-muted-foreground mt-0.5">{item.time || 'Recent'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Surface>
            )}
          </div>
        </div>
      )}

      {/* Create Household Modal */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create a new flat">
        <form onSubmit={handleCreateFlat} className="flex flex-col gap-3.5">
          <div>
            <label className={ui.label} htmlFor="home-create-name">Flat or house name *</label>
            <input
              id="home-create-name"
              className={ui.input}
              placeholder="e.g. The Green House"
              value={flatName}
              onChange={(e) => setFlatName(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div>
            <label className={ui.label} htmlFor="home-create-short">Short code (2–5 letters)</label>
            <input
              id="home-create-short"
              className={ui.input}
              placeholder="e.g. GH"
              maxLength={5}
              value={shortName}
              onChange={(e) => setShortName(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className={ui.label} htmlFor="home-create-loc">Location or city</label>
            <input
              id="home-create-loc"
              className={ui.input}
              placeholder="e.g. Mumbai, Maharashtra"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            size="lg"
            className="w-full mt-1"
            disabled={submittingSetup || !flatName.trim()}
          >
            {submittingSetup ? 'Creating...' : 'Create household'}
          </Button>
        </form>
      </Modal>

      {/* Join Household Modal */}
      <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join an existing flat">
        <form onSubmit={handleJoinFlat} className="flex flex-col gap-3.5">
          <p className="text-[13.5px] text-muted-foreground leading-relaxed m-0">
            Ask your flatmate for their household invite code, such as <strong className="text-foreground">GH-1234</strong>.
          </p>
          <div>
            <label className={ui.label} htmlFor="home-join-code">Invite code *</label>
            <input
              id="home-join-code"
              className={`${ui.input} tracking-[3px] font-bold text-center !text-[18px] tabular-nums`}
              placeholder="GH-1234"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              autoFocus
              required
            />
          </div>
          <Button
            type="submit"
            size="lg"
            className="w-full mt-1"
            disabled={submittingSetup || !inviteCodeInput.trim()}
          >
            {submittingSetup ? 'Joining...' : 'Join household'}
          </Button>
        </form>
      </Modal>

      {import.meta.env.DEV && (
        <TestNotificationModal isOpen={showTestModal} onClose={() => setShowTestModal(false)} />
      )}
    </div>
  );
}
