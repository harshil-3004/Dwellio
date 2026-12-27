import { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Receipt, Check, Edit3, ShoppingBag, Sparkles } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../utils/constants';
import { formatCurrency } from '../utils/formatCurrency';
import { ui } from '../utils/styles';

const SHOPPING_CATEGORIES = Object.keys(CATEGORY_COLORS);

export default function Shopping() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    members,
    shopping,
    hasHousehold,
    loading,
    toggleShopping,
    addShopping,
    updateShopping,
    claimShopping,
    releaseShopping,
    fetchFrequentShopping,
    removeShopping,
    addExpense,
  } = useHousehold();
  const toast = useToast();
  const [newItem, setNewItem] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newCategory, setNewCategory] = useState('Other');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showInput, setShowInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  const [frequentItems, setFrequentItems] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editCat, setEditCat] = useState('Other');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadFrequent = useCallback(() => {
    if (!hasHousehold) return;
    fetchFrequentShopping()
      .then((res) => setFrequentItems(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, [hasHousehold, fetchFrequentShopping]);

  useEffect(() => {
    loadFrequent();
  }, [loadFrequent, shopping.length]);

  async function handleQuickAddFrequent(freq) {
    try {
      await addShopping({ label: freq.label, quantity: freq.quantity || '', category: freq.category || 'Other' });
      toast.success(`"${freq.label}" added!`);
    } catch (err) {
      toast.error(err.message || 'Already on list');
    }
  }

  function openEditItem(item) {
    setEditingItem(item);
    setEditLabel(item.label || '');
    setEditQty(item.quantity || '');
    setEditCat(item.category || 'Other');
  }

  async function handleSaveEditItem(e) {
    e.preventDefault();
    if (!editingItem || !editLabel.trim()) return;
    setSavingEdit(true);
    try {
      await updateShopping(editingItem.id, {
        label: editLabel.trim(),
        quantity: editQty.trim(),
        category: editCat,
      });
      toast.success('Item updated');
      setEditingItem(null);
    } catch (err) {
      toast.error(err.message || 'Failed to update item');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleClaimToggle(item) {
    try {
      if (item.claimedById === currentUserId) {
        await releaseShopping(item.id);
        toast.info(`Released "${item.label}"`);
      } else {
        await claimShopping(item.id);
        toast.success(`You're buying "${item.label}" (24h hold)`);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to update claim');
    }
  }

  // Split Cart Checkout modal
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutTitle, setCheckoutTitle] = useState('');
  const [checkoutAmount, setCheckoutAmount] = useState('');
  const [checkoutCategory, setCheckoutCategory] = useState('Groceries');
  const [checkoutPayerId, setCheckoutPayerId] = useState('');
  const [checkoutParticipants, setCheckoutParticipants] = useState([]);
  const [clearDoneAfterCheckout, setClearDoneAfterCheckout] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);

  const currentUserId = (user?.id || user?._id || '').toString();
  const currentUserName = user?.name || 'You';
  const memberList = useMemo(
    () => (members?.length > 0 ? members : [{ id: currentUserId || 'self', name: currentUserName }]),
    [members, currentUserId, currentUserName]
  );

  async function handleAdd() {
    if (!newItem.trim() || submitting) return;
    setSubmitting(true);
    try {
      const label = newItem.trim();
      await addShopping({
        label,
        quantity: newQty.trim() ? `× ${newQty.trim()}` : '',
        category: newCategory,
      });
      toast.success(`"${label}" added to list`);
      setNewItem('');
      setNewQty('');
      setNewCategory('Other');
      setShowInput(false);
    } catch (err) {
      toast.error(err.message || 'Failed to add shopping item');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(item) {
    try {
      await toggleShopping(item.id);
      if (!item.done) {
        toast.info(`"${item.label}" checked off`);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update item');
    }
  }

  async function handleRemove(id) {
    try {
      await removeShopping(id);
      toast.info('Item removed');
    } catch (err) {
      toast.error(err.message || 'Failed to remove item');
    }
  }

  function openCheckoutModal(doneItems) {
    const names = doneItems.slice(0, 4).map((i) => i.label);
    const suffix = doneItems.length > 4 ? ` +${doneItems.length - 4} more` : '';
    setCheckoutTitle(`Groceries: ${names.join(', ')}${suffix}`);
    setCheckoutAmount('');
    setCheckoutCategory('Groceries');
    const allIds = memberList.map((m) => (m.id || m._id).toString());
    setCheckoutPayerId(allIds.includes(currentUserId) ? currentUserId : allIds[0] || '');
    setCheckoutParticipants(allIds);
    setClearDoneAfterCheckout(true);
    setShowCheckoutModal(true);
  }

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    const parsed = parseFloat(checkoutAmount);
    if (!checkoutTitle.trim() || !parsed || parsed <= 0 || checkoutParticipants.length === 0) {
      toast.error('Enter a valid title, amount, and at least 1 participant');
      return;
    }
    setCheckingOut(true);
    try {
      await addExpense({
        title: checkoutTitle.trim(),
        category: checkoutCategory,
        description: `Checked out ${done.length} item(s) from Shopping List`,
        amount: parsed,
        payerId: checkoutPayerId || currentUserId,
        splitType: 'equal',
        participantIds: checkoutParticipants,
      });
      if (clearDoneAfterCheckout) {
        await Promise.allSettled(done.map((item) => removeShopping(item.id)));
      }
      toast.success('Shopping run logged to shared Expenses!');
      setShowCheckoutModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to log shopping expense');
    } finally {
      setCheckingOut(false);
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon="🏠"
          title="Join or create a household first"
          description="Shared grocery and household shopping lists are scoped to your household."
          action="Go to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  const pending = shopping.filter((i) => !i.done);
  const filteredPending =
    categoryFilter === 'All'
      ? pending
      : pending.filter((i) => (i.category || 'Other') === categoryFilter);
  const done = shopping.filter((i) => i.done);

  const grouped = filteredPending.reduce((acc, item) => {
    const cat = item.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  return (
    <div className={ui.pageWide}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>Shopping</h1>
            <p className={ui.pageSub}>
              <span className="tabular-nums">{pending.length}</span> {pending.length === 1 ? 'item' : 'items'} remaining
            </p>
          </div>
          <button
            className={ui.btnPrimary}
            onClick={() => {
              setShowInput(true);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
          >
            <Plus size={16} /> Add item
          </button>
        </div>

        <AnimatePresence>
          {showInput && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={`${ui.card} mb-3 px-4 py-3 !border-forest`}
            >
              <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center mb-2.5">
                <input
                  ref={inputRef}
                  className={`${ui.input} flex-1 min-w-[140px]`}
                  placeholder="Item name"
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <input
                  className={`${ui.input} !w-20 shrink-0`}
                  placeholder="Qty"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <button
                  className={`${ui.btnPrimary} ${ui.btnSm}`}
                  onClick={handleAdd}
                  disabled={submitting || !newItem.trim()}
                >
                  {submitting ? '...' : 'Add'}
                </button>
                <button
                  className={`${ui.btnSecondary} ${ui.btnSm}`}
                  onClick={() => setShowInput(false)}
                  aria-label="Cancel"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {SHOPPING_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`${ui.chipBase} !text-[11px] !px-2.5 !py-[3px] ${
                      newCategory === cat ? ui.chipActive : ui.chipInactive
                    }`}
                    onClick={() => setNewCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Category filter chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {['All', ...SHOPPING_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`${ui.chipBase} !text-[11px] shrink-0 ${
                categoryFilter === cat ? ui.chipActive : ui.chipInactive
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Frequent items one-tap bar */}
        {frequentItems.length > 0 && (
          <div className="mb-4 p-3.5 rounded-[16px] bg-card border border-border">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground mb-2">
              <Sparkles size={13} className="text-primary" /> Frequently bought · tap to add
            </div>
            <div className="flex flex-wrap gap-1.5">
              {frequentItems.map((freq) => (
                <button
                  key={freq.label}
                  type="button"
                  onClick={() => handleQuickAddFrequent(freq)}
                  className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-full bg-secondary border border-border hover:border-primary/50 text-[12px] font-semibold text-foreground cursor-pointer transition-colors"
                >
                  <Plus size={12} className="text-primary" />
                  <span>{freq.label}</span>
                  {freq.count > 1 && <span className="text-[11px] text-muted-foreground tabular-nums">({freq.count})</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredPending.length === 0 ? (
          <EmptyState
            title="Your shopping list is empty."
            description="Add items to get started."
            action="Add item"
            onAction={() => {
              setShowInput(true);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
          />
        ) : (
          Object.entries(grouped).map(([category, items]) => (
            <div key={category} className={`${ui.card} mb-2`}>
              <div className={`${ui.cardHeader} !py-2 !px-4`}>
                <div className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: CATEGORY_COLORS[category] || 'var(--sage-gray)' }}
                  />
                  <span className="text-[11px] font-semibold text-sage-gray">{category}</span>
                </div>
              </div>
              <AnimatePresence mode="popLayout">
                {items.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    exit={{ opacity: 0, x: -20, height: 0 }}
                    className="group flex items-center gap-2.5 px-4 py-2.5 border-b border-border last:border-b-0 flex-wrap sm:flex-nowrap"
                  >
                    <button
                      className="w-5 h-5 rounded-full border-2 border-border hover:border-forest flex items-center justify-center shrink-0 cursor-pointer transition-all duration-150"
                      onClick={() => handleToggle(item)}
                      aria-label={`Mark ${item.label} as done`}
                    />
                    <div className="flex-1 min-w-0">
                      <span className="block break-words text-[13px] text-charcoal">{item.label}</span>
                      {item.claimedBy && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-forest mt-0.5">
                          <ShoppingBag size={10} />
                          {item.claimedById === currentUserId
                            ? "You're buying"
                            : `${item.claimedBy} is buying`}
                        </span>
                      )}
                    </div>
                    {item.quantity && (
                      <span className="text-[11px] text-sage-gray font-medium shrink-0">{item.quantity}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleClaimToggle(item)}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border cursor-pointer shrink-0 transition-colors ${
                        item.claimedById === currentUserId
                          ? 'bg-primary text-primary-foreground border-primary'
                          : item.claimedBy
                          ? 'bg-secondary text-sage-gray border-border opacity-70'
                          : 'bg-card text-forest border-forest/30 hover:bg-forest/10'
                      }`}
                      title={
                        item.claimedById === currentUserId
                          ? 'Release claim'
                          : item.claimedBy
                          ? `Claimed by ${item.claimedBy}`
                          : "Claim: I'm buying this"
                      }
                    >
                      {item.claimedById === currentUserId ? 'Release' : item.claimedBy ? 'Claimed' : "I'm buying"}
                    </button>
                    <Avatar name={item.addedBy} size="xs" />
                    <button
                      type="button"
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-sage-gray hover:bg-secondary hover:text-charcoal transition-all duration-150 cursor-pointer"
                      onClick={() => openEditItem(item)}
                      aria-label={`Edit ${item.label}`}
                    >
                      <Edit3 size={11} />
                    </button>
                    <button
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 opacity-60 md:opacity-0 md:group-hover:opacity-100 text-sage-gray hover:bg-secondary hover:text-danger transition-all duration-150 cursor-pointer"
                      onClick={() => handleRemove(item.id)}
                      aria-label={`Remove ${item.label}`}
                    >
                      <X size={11} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ))
        )}

        {done.length > 0 && (
          <div className={`${ui.card} mt-2`}>
            <div className={`${ui.cardHeader} !py-2 !px-4`}>
              <span className="text-[11px] font-semibold text-sage-gray">In cart ({done.length})</span>
              <button
                type="button"
                className={`${ui.btnPrimary} ${ui.btnSm} !text-[11px] !py-1`}
                onClick={() => openCheckoutModal(done)}
              >
                <Receipt size={12} /> Split as Expense
              </button>
            </div>
            {done.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 px-4 py-2.5 border-b border-border last:border-b-0 opacity-60"
              >
                <div className="w-5 h-5 rounded-full bg-success flex items-center justify-center shrink-0">
                  <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                    <path d="M1 3.5l2 2L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <span className="flex-1 min-w-0 break-words text-[13px] text-sage-gray line-through">{item.label}</span>
                {item.quantity && <span className="text-[11px] text-sage-gray shrink-0">{item.quantity}</span>}
                <button
                  className="text-[11px] text-sage-gray hover:text-charcoal cursor-pointer"
                  onClick={() => handleToggle(item)}
                >
                  Undo
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <Modal isOpen={showCheckoutModal} onClose={() => setShowCheckoutModal(false)} title="Checkout cart to Expenses">
        <form onSubmit={handleCheckoutSubmit} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Expense Title</label>
            <input
              className={ui.input}
              value={checkoutTitle}
              onChange={(e) => setCheckoutTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className={ui.label}>Total Receipt Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                className={ui.input}
                placeholder="0.00"
                value={checkoutAmount}
                onChange={(e) => setCheckoutAmount(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div>
              <label className={ui.label}>Category</label>
              <select
                className={ui.input}
                value={checkoutCategory}
                onChange={(e) => setCheckoutCategory(e.target.value)}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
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
                    className={`${ui.chipBase} ${checkoutPayerId === mId ? ui.chipActive : ui.chipInactive}`}
                    onClick={() => setCheckoutPayerId(mId)}
                  >
                    {mId === currentUserId ? 'You' : m.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={ui.label}>Split Between</label>
            <div className="flex flex-wrap gap-1.5">
              {memberList.map((m) => {
                const mId = (m.id || m._id).toString();
                const selected = checkoutParticipants.includes(mId);
                return (
                  <button
                    key={mId}
                    type="button"
                    className={`${ui.chipBase} ${selected ? ui.chipActive : ui.chipInactive}`}
                    onClick={() =>
                      setCheckoutParticipants((prev) =>
                        prev.includes(mId)
                          ? prev.length > 1
                            ? prev.filter((id) => id !== mId)
                            : prev
                          : [...prev, mId]
                      )
                    }
                  >
                    {selected && <Check size={11} />}
                    {mId === currentUserId ? 'You' : m.name}
                  </button>
                );
              })}
            </div>
            {parseFloat(checkoutAmount) > 0 && checkoutParticipants.length > 0 && (
              <p className="text-[11px] text-forest font-semibold mt-1.5">
                {formatCurrency(parseFloat(checkoutAmount) / checkoutParticipants.length)} each
              </p>
            )}
          </div>
          <label className="flex items-center gap-2 text-[12.5px] text-charcoal cursor-pointer">
            <input
              type="checkbox"
              checked={clearDoneAfterCheckout}
              onChange={(e) => setClearDoneAfterCheckout(e.target.checked)}
            />
            <span>Remove {done.length} purchased item(s) from In cart after logging</span>
          </label>
          <button type="submit" className={`${ui.btnPrimary} py-3`} disabled={checkingOut}>
            {checkingOut ? 'Logging...' : 'Log Expense & Split'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={!!editingItem} onClose={() => setEditingItem(null)} title="Edit shopping item" size="sm">
        <form onSubmit={handleSaveEditItem} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Item name</label>
            <input className={ui.input} value={editLabel} onChange={(e) => setEditLabel(e.target.value)} required />
          </div>
          <div>
            <label className={ui.label}>Quantity</label>
            <input className={ui.input} placeholder="e.g. × 2" value={editQty} onChange={(e) => setEditQty(e.target.value)} />
          </div>
          <div>
            <label className={ui.label}>Category</label>
            <select className={ui.input} value={editCat} onChange={(e) => setEditCat(e.target.value)}>
              {SHOPPING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-2.5`} disabled={savingEdit}>
            {savingEdit ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
