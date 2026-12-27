import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  UtensilsCrossed,
  Users,
  Plus,
  Minus,
  Edit3,
  Calculator,
  Check,
  X,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { getLocalDateStr } from '../utils/helpers';
import { formatCurrency } from '../utils/formatCurrency';
import { ui } from '../utils/styles';

const MEAL_META = [
  { key: 'breakfast', label: 'Breakfast', icon: '☕', hint: 'Morning / Tiffin' },
  { key: 'lunch', label: 'Lunch', icon: '🍱', hint: 'Afternoon meal' },
  { key: 'dinner', label: 'Dinner', icon: '🍛', hint: 'Evening / Cook count' },
];

export default function Meals() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    members,
    meals,
    mealSummary,
    hasHousehold,
    loading,
    upsertMealSlot,
    updateMealMenu,
    splitMealExpense,
  } = useHousehold();
  const toast = useToast();

  const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr(0));
  const [editingSlot, setEditingSlot] = useState(null);
  const [menuInput, setMenuInput] = useState('');
  const [cookNoteInput, setCookNoteInput] = useState('');
  const [notifyOnMenu, setNotifyOnMenu] = useState(true);
  const [savingMenu, setSavingMenu] = useState(false);

  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitTitle, setSplitTitle] = useState('Monthly Cook & Meal Bill');
  const [splitAmount, setSplitAmount] = useState('');
  const [splitPayerId, setSplitPayerId] = useState('');
  const [splitting, setSplitting] = useState(false);

  const currentUserId = (user?.id || user?._id || '').toString();
  const currentUserName = user?.name || 'You';
  const memberList = useMemo(
    () => (members?.length > 0 ? members : [{ id: currentUserId || 'self', name: currentUserName }]),
    [members, currentUserId, currentUserName]
  );

  const dateTabs = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = getLocalDateStr(i);
      const d = new Date(`${iso}T00:00:00`);
      return {
        iso,
        shortDay: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        dayNum: d.getDate(),
      };
    });
  }, []);

  const dayMealsByType = useMemo(() => {
    const map = {};
    for (const m of meals || []) {
      if (m.date === selectedDate) {
        map[m.mealType] = m;
      }
    }
    return map;
  }, [meals, selectedDate]);

  const totalDayPlates = useMemo(() => {
    return MEAL_META.reduce((acc, m) => acc + (dayMealsByType[m.key]?.counts?.totalPlates || 0), 0);
  }, [dayMealsByType]);

  async function handleStatusChange(mealType, status, guestCount = 0) {
    try {
      await upsertMealSlot({
        date: selectedDate,
        mealType,
        status,
        guestCount,
      });
    } catch (err) {
      toast.error(err.message || 'Failed to update meal attendance');
    }
  }

  function openMenuModal(mealType, existingMeal) {
    setEditingSlot(mealType);
    setMenuInput(existingMeal?.menu || '');
    setCookNoteInput(existingMeal?.cookNote || '');
    setNotifyOnMenu(true);
  }

  async function handleSaveMenu(e) {
    e.preventDefault();
    if (!editingSlot) return;
    setSavingMenu(true);
    try {
      await updateMealMenu({
        date: selectedDate,
        mealType: editingSlot,
        menu: menuInput,
        cookNote: cookNoteInput,
        notify: notifyOnMenu,
      });
      toast.success('Meal menu updated');
      setEditingSlot(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save menu');
    } finally {
      setSavingMenu(false);
    }
  }

  async function handleSplitSubmit(e) {
    e.preventDefault();
    const parsed = parseFloat(splitAmount);
    if (!parsed || parsed <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSplitting(true);
    try {
      await splitMealExpense({
        title: splitTitle.trim() || 'Monthly Cook & Meal Bill',
        amount: parsed,
        payerId: splitPayerId || currentUserId,
        from: mealSummary?.from,
        to: mealSummary?.to,
      });
      toast.success('Meal cost split proportionally and logged to Expenses!');
      setShowSplitModal(false);
      setSplitAmount('');
    } catch (err) {
      toast.error(err.message || 'Failed to split meal cost');
    } finally {
      setSplitting(false);
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon="🍽️"
          title="Join or create a household first"
          description="Daily cook attendance, menus, and meal-cost splits are scoped to your shared flat."
          action="Go to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className={ui.pageWide}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>Meals & cook</h1>
            <p className={ui.pageSub}>Daily plate headcount, menu & meal splits</p>
          </div>
          <button
            type="button"
            className={ui.btnPrimary}
            onClick={() => {
              setSplitPayerId(currentUserId || (memberList[0]?.id || memberList[0]?._id || ''));
              setShowSplitModal(true);
            }}
          >
            <Calculator size={15} /> Split meal bill
          </button>
        </div>

        {/* Date Selector (scrollable on narrow phones so touch targets stay >= 44px) */}
        <div className="flex sm:grid sm:grid-cols-7 gap-2 overflow-x-auto pb-1 mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {dateTabs.map((d) => {
            const active = selectedDate === d.iso;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`flex flex-col items-center justify-center min-w-[56px] sm:min-w-0 min-h-[60px] py-2 px-2 rounded-[14px] border transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary font-bold'
                    : 'bg-card text-foreground border-border hover:border-primary/45'
                }`}
              >
                <span className={`text-[11px] font-medium ${active ? 'opacity-85' : 'text-muted-foreground'}`}>
                  {d.shortDay}
                </span>
                <span className="font-display text-[17px] font-extrabold mt-0.5 tabular-nums leading-none">
                  {d.dayNum}
                </span>
              </button>
            );
          })}
        </div>

        {/* Cook Headcount Hero */}
        <div className="rounded-[22px] bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid border border-[var(--hero-border)] p-5 sm:p-6 mb-5 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[12.5px] font-medium text-[var(--hero-muted)]">
              Total cook headcount · {selectedDate === getLocalDateStr(0) ? 'Today' : selectedDate}
            </p>
            <p className="font-display text-[30px] sm:text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] text-white mt-0.5 tabular-nums">
              {totalDayPlates} {totalDayPlates === 1 ? 'plate' : 'plates'} marked in
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold bg-white/14 border border-white/15 px-3.5 py-2 rounded-full tabular-nums">
            <Users size={15} />
            <span>{mealSummary?.totalPlates || 0} plates this month</span>
          </div>
        </div>

        {/* Meal Slots */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {MEAL_META.map((meta) => {
            const mealDoc = dayMealsByType[meta.key];
            const attendees = mealDoc?.attendees || [];
            const myRecord = attendees.find((a) => a.userId === currentUserId);
            const myStatus = myRecord?.status || null;
            const myGuests = myRecord?.guestCount || 0;
            const totalPlates = mealDoc?.counts?.totalPlates || 0;

            return (
              <div key={meta.key} className={`${ui.card} p-4`}>
                <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-[18px] shrink-0">
                      {meta.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-[15px] font-bold text-charcoal">{meta.label}</h2>
                        <span className="px-2 py-0.5 rounded-full bg-forest/10 text-forest text-[11px] font-bold">
                          {totalPlates} {totalPlates === 1 ? 'plate' : 'plates'}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-sage-gray">
                        {mealDoc?.menu ? mealDoc.menu : meta.hint}
                      </p>
                      {mealDoc?.cookNote && (
                        <p className="text-[11px] text-terracotta font-medium mt-0.5">Note: {mealDoc.cookNote}</p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`${ui.btnSecondary} ${ui.btnSm}`}
                    onClick={() => openMenuModal(meta.key, mealDoc)}
                  >
                    <Edit3 size={12} /> Menu
                  </button>
                </div>

                {/* Attendance Action Buttons */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <button
                    type="button"
                    onClick={() => handleStatusChange(meta.key, 'in', myGuests)}
                    className={`${ui.chipBase} !px-3.5 !py-1.5 ${
                      myStatus === 'in'
                        ? '!bg-success !text-white font-semibold'
                        : 'bg-secondary text-charcoal hover:bg-border'
                    }`}
                  >
                    <Check size={13} /> I&apos;m In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(meta.key, 'out', 0)}
                    className={`${ui.chipBase} !px-3.5 !py-1.5 ${
                      myStatus === 'out'
                        ? '!bg-terracotta !text-white font-semibold'
                        : 'bg-secondary text-charcoal hover:bg-border'
                    }`}
                  >
                    <X size={13} /> Skip / Out
                  </button>

                  {myStatus === 'in' && (
                    <div className="flex items-center gap-1.5 ml-auto bg-secondary rounded-lg px-2 py-1">
                      <span className="text-[11px] font-semibold text-sage-gray">Guests</span>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(meta.key, 'in', Math.max(0, myGuests - 1))}
                        className="w-5 h-5 rounded bg-card text-charcoal flex items-center justify-center cursor-pointer"
                        aria-label="Decrease guests"
                      >
                        <Minus size={11} />
                      </button>
                      <span className="text-[12px] font-bold text-charcoal w-4 text-center">{myGuests}</span>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(meta.key, 'in', Math.min(10, myGuests + 1))}
                        className="w-5 h-5 rounded bg-card text-charcoal flex items-center justify-center cursor-pointer"
                        aria-label="Increase guests"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Member Breakdown */}
                <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-border">
                  {memberList.map((m) => {
                    const mId = (m.id || m._id || '').toString();
                    const rec = attendees.find((a) => a.userId === mId);
                    const isSelf = mId === currentUserId;
                    return (
                      <div
                        key={mId}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border ${
                          rec?.status === 'in'
                            ? 'bg-success/10 border-success/30 text-charcoal font-semibold'
                            : rec?.status === 'out'
                            ? 'bg-secondary/60 border-border text-sage-gray line-through opacity-75'
                            : 'bg-card border-dashed border-border text-sage-gray'
                        }`}
                      >
                        <Avatar name={m.name} size="xs" />
                        <span>{isSelf ? 'You' : m.name}</span>
                        {rec?.status === 'in' && rec.guestCount > 0 && (
                          <span className="text-forest font-bold">+{rec.guestCount}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* Edit Menu / Cook Note Modal */}
      <Modal
        isOpen={!!editingSlot}
        onClose={() => setEditingSlot(null)}
        title={`Update ${editingSlot || ''} menu`}
        size="sm"
      >
        <form onSubmit={handleSaveMenu} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Dish / Menu</label>
            <input
              className={ui.input}
              placeholder="e.g. Dal Makhani, Jeera Rice, Salad"
              value={menuInput}
              onChange={(e) => setMenuInput(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className={ui.label}>Note for Cook / Flatmates</label>
            <input
              className={ui.input}
              placeholder="e.g. Make 2 less rotis today"
              value={cookNoteInput}
              onChange={(e) => setCookNoteInput(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-[12.5px] text-charcoal cursor-pointer">
            <input
              type="checkbox"
              checked={notifyOnMenu}
              onChange={(e) => setNotifyOnMenu(e.target.checked)}
            />
            <span>Notify flatmates about updated menu</span>
          </label>
          <button type="submit" className={`${ui.btnPrimary} py-2.5`} disabled={savingMenu}>
            {savingMenu ? 'Saving...' : 'Save menu'}
          </button>
        </form>
      </Modal>

      {/* Split Monthly Meal Cost Modal */}
      <Modal
        isOpen={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        title="Split meal cost by plates eaten"
      >
        <form onSubmit={handleSplitSubmit} className="flex flex-col gap-3">
          <p className="text-[12.5px] text-sage-gray leading-relaxed">
            Automatically splits cook salary, tiffin, or meal groceries proportionally using each roommate&apos;s recorded
            meal plates from{' '}
            <strong>
              {mealSummary?.from} to {mealSummary?.to}
            </strong>
            .
          </p>

          <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-1.5">
            {(mealSummary?.breakdown || []).map((b) => {
              const total = mealSummary?.totalPlates || 0;
              const pct = total > 0 ? ((b.plates / total) * 100).toFixed(0) : Math.round(100 / Math.max(1, mealSummary?.breakdown?.length || 1));
              const shareAmt =
                parseFloat(splitAmount) > 0 && total > 0
                  ? (parseFloat(splitAmount) * b.plates) / total
                  : 0;
              return (
                <div key={b.userId} className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-charcoal">
                    {b.userId === currentUserId ? 'You' : b.name} ({b.plates} plates · {pct}%)
                  </span>
                  <span className="font-bold text-forest">{formatCurrency(shareAmt)}</span>
                </div>
              );
            })}
          </div>

          <div>
            <label className={ui.label}>Expense Title</label>
            <input
              className={ui.input}
              value={splitTitle}
              onChange={(e) => setSplitTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={ui.label}>Total Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              className={ui.input}
              placeholder="e.g. 6000"
              value={splitAmount}
              onChange={(e) => setSplitAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={ui.label}>Paid By</label>
            <div className="flex flex-wrap gap-1.5">
              {memberList.map((m) => {
                const mId = (m.id || m._id).toString();
                return (
                  <button
                    key={mId}
                    type="button"
                    className={`${ui.chipBase} ${splitPayerId === mId ? ui.chipActive : ui.chipInactive}`}
                    onClick={() => setSplitPayerId(mId)}
                  >
                    {mId === currentUserId ? 'You' : m.name}
                  </button>
                );
              })}
            </div>
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-3 mt-1`} disabled={splitting}>
            <UtensilsCrossed size={14} /> {splitting ? 'Logging...' : 'Create Proportional Expense'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
