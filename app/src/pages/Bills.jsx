import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Check,
  RotateCcw,
  Zap,
  Wifi,
  Home,
  Droplets,
  Flame,
  Sparkles,
  Wrench,
  Tv,
  Receipt,
  Trash2,
  Edit3,
  Search,
  Calendar,
  Users,
  AlertCircle,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { formatCurrency } from '../utils/formatCurrency';
import './Bills.css';

const ICON_MAP = {
  Zap,
  Wifi,
  Home,
  Droplets,
  Flame,
  Sparkles,
  Wrench,
  Tv,
  Receipt,
  Electricity: Zap,
  Internet: Wifi,
  Rent: Home,
  Water: Droplets,
  Gas: Flame,
};

const PRESET_BILLS = [
  { name: 'Electricity', icon: 'Zap' },
  { name: 'Wi-Fi / Internet', icon: 'Wifi' },
  { name: 'Rent', icon: 'Home' },
  { name: 'Water', icon: 'Droplets' },
  { name: 'Gas / Cylinder', icon: 'Flame' },
  { name: 'Maid / Cook', icon: 'Sparkles' },
  { name: 'Maintenance', icon: 'Wrench' },
  { name: 'Subscriptions / TV', icon: 'Tv' },
];

const AVAILABLE_ICONS = [
  { key: 'Zap', label: 'Electricity', Icon: Zap },
  { key: 'Wifi', label: 'Internet', Icon: Wifi },
  { key: 'Home', label: 'Rent', Icon: Home },
  { key: 'Droplets', label: 'Water', Icon: Droplets },
  { key: 'Flame', label: 'Gas', Icon: Flame },
  { key: 'Sparkles', label: 'Maid/Cleaning', Icon: Sparkles },
  { key: 'Wrench', label: 'Maintenance', Icon: Wrench },
  { key: 'Tv', label: 'Subscriptions', Icon: Tv },
  { key: 'Receipt', label: 'General', Icon: Receipt },
];

// Helper to format ISO date YYYY-MM-DD
function getTomorrowDateStr() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().split('T')[0];
}

function formatDateDisplay(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function BillModal({ isOpen, onClose, billToEdit, onSave }) {
  const { members } = useHousehold();
  const { user } = useAuth();

  const currentUserName = user?.name || 'You';
  const memberList = members && members.length > 0
    ? members
    : [{ id: user?.id || user?._id || 'self', name: currentUserName }];

  const [name, setName] = useState(billToEdit?.name || '');
  const [amount, setAmount] = useState(billToEdit?.amount ? String(billToEdit.amount) : '');
  const [dueDate, setDueDate] = useState(
    billToEdit?.dueDate
      ? new Date(billToEdit.dueDate).toISOString().split('T')[0]
      : getTomorrowDateStr()
  );
  const [icon, setIcon] = useState(billToEdit?.icon || 'Zap');
  const [payerId, setPayerId] = useState(
    billToEdit?.payerId || billToEdit?.payer?._id || user?.id || user?._id || memberList[0]?.id
  );
  const [selectedParticipants, setSelectedParticipants] = useState(
    billToEdit?.participantIds || memberList.map(m => m.id || m._id)
  );
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function handleSelectPreset(preset) {
    setName(preset.name);
    setIcon(preset.icon);
    setErrors(prev => ({ ...prev, name: null }));
  }

  function toggleParticipant(id) {
    setSelectedParticipants(prev =>
      prev.includes(id)
        ? (prev.length > 1 ? prev.filter(p => p !== id) : prev) // keep at least 1
        : [...prev, id]
    );
  }

  function toggleAllParticipants() {
    if (selectedParticipants.length === memberList.length) {
      // keep only the current payer
      setSelectedParticipants([payerId]);
    } else {
      setSelectedParticipants(memberList.map(m => m.id || m._id));
    }
  }

  function validate() {
    const errs = {};
    if (!name.trim()) errs.name = 'Please enter a bill name';
    if (!amount || parseFloat(amount) <= 0) errs.amount = 'Enter a valid positive amount';
    if (!dueDate) errs.dueDate = 'Select a due date';
    if (selectedParticipants.length === 0) errs.participants = 'Select at least 1 person to split with';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const parsedAmount = parseFloat(amount);
      const formattedDue = formatDateDisplay(dueDate);

      const payload = {
        name: name.trim(),
        amount: parsedAmount,
        dueDate,
        due: formattedDue,
        icon,
        payerId,
        participantIds: selectedParticipants,
      };

      if (billToEdit) {
        payload.id = billToEdit.id || billToEdit._id;
      }

      await onSave(payload);
      onClose();
    } catch {
      // Handled by parent
    } finally {
      setSubmitting(false);
    }
  }

  const perPersonSplit = amount && parseFloat(amount) > 0 && selectedParticipants.length > 0
    ? Math.round(parseFloat(amount) / selectedParticipants.length)
    : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={billToEdit ? 'Edit bill' : 'Add new bill'}>
      {/* Quick Presets */}
      {!billToEdit && (
        <div className="form-group">
          <label className="input-label" style={{ marginBottom: 6 }}>Popular categories</label>
          <div className="bill-presets">
            {PRESET_BILLS.map(p => {
              const PIcon = ICON_MAP[p.icon] || Zap;
              const isActive = name.toLowerCase() === p.name.toLowerCase();
              return (
                <button
                  type="button"
                  key={p.name}
                  className={`bill-preset-chip ${isActive ? 'bill-preset-chip--active' : ''}`}
                  onClick={() => handleSelectPreset(p)}
                >
                  <PIcon size={13} /> {p.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bill Name */}
      <div className="form-group">
        <label className="input-label">Bill name</label>
        <input
          className={`input ${errors.name ? 'input--error' : ''}`}
          placeholder="e.g. Electricity, Wi-Fi, Rent"
          value={name}
          onChange={e => { setName(e.target.value); setErrors(prev => ({ ...prev, name: null })); }}
          autoFocus={!billToEdit}
        />
        {errors.name && <p className="input-error">{errors.name}</p>}
      </div>

      {/* Amount & Due Date row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className="form-group">
          <label className="input-label">Amount</label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--sage-gray)', fontSize: 13, fontWeight: 700 }}>₹</span>
            <input
              className={`input ${errors.amount ? 'input--error' : ''}`}
              style={{ paddingLeft: 26 }}
              type="number"
              step="any"
              placeholder="0.00"
              value={amount}
              onChange={e => { setAmount(e.target.value); setErrors(prev => ({ ...prev, amount: null })); }}
            />
          </div>
          {errors.amount && <p className="input-error">{errors.amount}</p>}
        </div>

        <div className="form-group">
          <label className="input-label">Due date</label>
          <input
            type="date"
            className={`input ${errors.dueDate ? 'input--error' : ''}`}
            value={dueDate}
            onChange={e => { setDueDate(e.target.value); setErrors(prev => ({ ...prev, dueDate: null })); }}
          />
          {errors.dueDate && <p className="input-error">{errors.dueDate}</p>}
        </div>
      </div>

      {/* Category Icon Picker */}
      <div className="form-group">
        <label className="input-label">Bill icon</label>
        <div className="bill-icon-picker">
          {AVAILABLE_ICONS.map(ic => {
            const CurIcon = ic.Icon;
            const isSelected = icon === ic.key;
            return (
              <button
                type="button"
                key={ic.key}
                className={`bill-icon-btn ${isSelected ? 'bill-icon-btn--active' : ''}`}
                title={ic.label}
                onClick={() => setIcon(ic.key)}
              >
                <CurIcon size={16} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Paid By */}
      <div className="form-group">
        <label className="input-label">Responsible payer</label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {memberList.map(m => {
            const mId = m.id || m._id;
            const isSelected = payerId === mId;
            return (
              <button
                type="button"
                key={mId}
                className={`chip ${isSelected ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => setPayerId(mId)}
              >
                {m.name === currentUserName ? 'You' : m.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Among */}
      <div className="form-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <label className="input-label" style={{ margin: 0 }}>Split between</label>
          <button
            type="button"
            className="btn btn--sm"
            style={{ fontSize: 11, padding: '2px 8px', height: 'auto', background: 'var(--secondary)' }}
            onClick={toggleAllParticipants}
          >
            {selectedParticipants.length === memberList.length ? 'Deselect all' : 'Select all'}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {memberList.map(m => {
            const mId = m.id || m._id;
            const isSelected = selectedParticipants.includes(mId);
            return (
              <button
                type="button"
                key={mId}
                className={`chip ${isSelected ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => toggleParticipant(mId)}
              >
                {isSelected && <Check size={11} style={{ marginRight: 4 }} />}
                {m.name === currentUserName ? 'You' : m.name}
              </button>
            );
          })}
        </div>
        {perPersonSplit > 0 && (
          <p style={{ fontSize: 11, color: 'var(--forest)', fontWeight: 600, marginTop: 6 }}>
            {formatCurrency(perPersonSplit)} each across {selectedParticipants.length} people
          </p>
        )}
        {errors.participants && <p className="input-error">{errors.participants}</p>}
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
        <button type="button" className="btn btn--secondary" style={{ flex: 1 }} onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn--primary"
          style={{ flex: 1 }}
          onClick={handleSubmit}
          disabled={submitting}
        >
          {submitting ? 'Saving...' : billToEdit ? 'Save changes' : 'Add bill'}
        </button>
      </div>
    </Modal>
  );
}

export default function Bills() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { bills, hasHousehold, loading, addBill, updateBill, deleteBill, toggleBillPaid } = useHousehold();
  const toast = useToast();

  const [tab, setTab] = useState('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [confirmPayBill, setConfirmPayBill] = useState(null);
  const [alsoRecordExpense, setAlsoRecordExpense] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';
  const canDeleteBill = (bill) => {
    if (isAdmin) return true;
    if (currentUserId && bill.payerId?.toString() === currentUserId) return true;
    if (currentUserId && bill.createdById?.toString() === currentUserId) return true;
    return false;
  };

  // Filter & Search bills
  const filteredBills = useMemo(() => {
    return bills.filter(b => {
      // Tab matching
      if (tab === 'paid' && b.status !== 'paid') return false;
      if (tab === 'upcoming' && b.status === 'paid') return false;

      // Search matching
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = b.name?.toLowerCase().includes(q);
        const matchesPayer = (typeof b.payer === 'string' ? b.payer : b.payer?.name)?.toLowerCase().includes(q);
        if (!matchesName && !matchesPayer) return false;
      }
      return true;
    });
  }, [bills, tab, searchQuery]);

  // Statistics
  const upcomingBills = useMemo(() => bills.filter(b => b.status !== 'paid'), [bills]);
  const paidBills = useMemo(() => bills.filter(b => b.status === 'paid'), [bills]);
  const totalUpcoming = useMemo(() => upcomingBills.reduce((s, b) => s + (Number(b.amount) || 0), 0), [upcomingBills]);
  const totalPaid = useMemo(() => paidBills.reduce((s, b) => s + (Number(b.amount) || 0), 0), [paidBills]);

  // Handle Mark Paid / Unpaid
  async function handleTogglePaid(billId, recordExpense = false) {
    try {
      const bill = bills.find(b => (b.id || b._id) === billId);
      const willBePaid = bill?.status !== 'paid';
      await toggleBillPaid(billId, { recordExpense });
      toast.success(
        willBePaid
          ? recordExpense
            ? `Marked "${bill?.name}" as paid & logged to Expenses!`
            : `Marked "${bill?.name}" as paid!`
          : `Restored "${bill?.name}" to upcoming.`
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update bill status');
    }
  }

  // Handle Save (Add or Update)
  async function handleSaveBill(payload) {
    try {
      if (payload.id) {
        await updateBill(payload);
        toast.success(`Updated "${payload.name}" bill`);
      } else {
        await addBill(payload);
        toast.success(`Added "${payload.name}" bill`);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save bill');
      throw err;
    }
  }

  // Handle Delete
  async function handleDeleteBill() {
    if (!confirmDeleteId) return;
    try {
      const b = bills.find(item => (item.id || item._id) === confirmDeleteId);
      await deleteBill(confirmDeleteId);
      toast.success(`Deleted "${b?.name || 'Bill'}"`);
      setConfirmDeleteId(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete bill');
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className="page">
        <EmptyState
          icon="🏠"
          title="Join or create a household first"
          description="Bills and rent tracking are scoped to your shared household."
          action="Go to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        {/* Page Header */}
        <div className="page-header" style={{ marginBottom: 14 }}>
          <div>
            <h1 className="page-header__title">Bills</h1>
            <p className="page-header__sub">Household bills & recurring payments</p>
          </div>
          <button className="btn btn--primary" onClick={() => setIsAddModalOpen(true)}>
            <Plus size={15} /> Add bill
          </button>
        </div>

        {/* Summary Dashboard */}
        <div className="bills-summary">
          <div className="bills-summary__hero">
            <div>
              <p className="bills-summary__label">Total upcoming due</p>
              <p className="bills-summary__amount">{formatCurrency(totalUpcoming)}</p>
            </div>
            <p className="bills-summary__sub">
              {upcomingBills.length} {upcomingBills.length === 1 ? 'bill' : 'bills'} awaiting payment
            </p>
          </div>

          <div className="bills-summary__side">
            <div className="bills-summary__side-card">
              <span className="bills-summary__side-label">Settled this month</span>
              <span className="bills-summary__side-val" style={{ color: 'var(--success)' }}>
                {formatCurrency(totalPaid)}
              </span>
            </div>
            <div className="bills-summary__side-card">
              <span className="bills-summary__side-label">Active Bills</span>
              <span className="bills-summary__side-val">{bills.length}</span>
            </div>
          </div>
        </div>

        {/* Toolbar: Tabs & Search */}
        <div className="bills-toolbar">
          <div className="bills-tabs">
            <button
              className={`chip ${tab === 'upcoming' ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setTab('upcoming')}
            >
              Upcoming ({upcomingBills.length})
            </button>
            <button
              className={`chip ${tab === 'paid' ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setTab('paid')}
            >
              Paid ({paidBills.length})
            </button>
            <button
              className={`chip ${tab === 'all' ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setTab('all')}
            >
              All ({bills.length})
            </button>
          </div>

          <div className="bills-search">
            <Search size={13} className="bills-search__icon" />
            <input
              type="text"
              className="bills-search__input"
              placeholder="Search bills or payer..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Bill List */}
        {filteredBills.length === 0 ? (
          <EmptyState
            icon={tab === 'paid' ? '🎉' : '📄'}
            title={
              searchQuery
                ? 'No matching bills'
                : tab === 'paid'
                ? 'No paid bills yet'
                : 'No upcoming bills!'
            }
            description={
              searchQuery
                ? 'Try a different search query.'
                : tab === 'paid'
                ? 'Mark bills as paid once settled to track your history.'
                : 'All household bills are clear for now.'
            }
          >
            {tab !== 'paid' && !searchQuery && (
              <button
                className="btn btn--primary btn--sm"
                style={{ marginTop: 12 }}
                onClick={() => setIsAddModalOpen(true)}
              >
                <Plus size={13} /> Add your first bill
              </button>
            )}
          </EmptyState>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <AnimatePresence>
              {filteredBills.map(bill => {
                const bId = bill.id || bill._id;
                const IconComponent = ICON_MAP[bill.icon] || ICON_MAP[bill.name] || Zap;
                const isPaid = bill.status === 'paid';
                const isOverdue = !isPaid && (bill.status === 'overdue' || (typeof bill.daysLeft === 'number' && bill.daysLeft < 0));
                const isDueSoon = !isPaid && !isOverdue && (bill.status === 'due-soon' || (typeof bill.daysLeft === 'number' && bill.daysLeft <= 3));

                const payerName = typeof bill.payer === 'object' ? bill.payer?.name : (bill.payer || 'Someone');
                const isUserPayer = payerName === user?.name || bill.payerId === user?.id || bill.payerId === user?._id;

                const participantNames = bill.participants || [];
                const splitCount = Math.max(1, participantNames.length || bill.participantIds?.length || 1);
                const splitAmount = Math.round((Number(bill.amount) || 0) / splitCount);

                return (
                  <motion.div
                    key={bId}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`card bill-card ${isPaid ? 'bill-card--paid' : ''} ${isOverdue ? 'bill-card--overdue' : isDueSoon ? 'bill-card--due-soon' : ''}`}
                  >
                    <div className="bill-card__main">
                      {/* Category Icon */}
                      <div
                        className="bill-card__icon"
                        style={{
                          background: isPaid
                            ? 'rgba(34, 197, 94, 0.1)'
                            : isOverdue
                            ? 'rgba(239, 68, 68, 0.12)'
                            : isDueSoon
                            ? 'rgba(217, 119, 87, 0.12)'
                            : 'var(--secondary)',
                          color: isPaid
                            ? 'var(--success)'
                            : isOverdue
                            ? '#dc2626'
                            : isDueSoon
                            ? 'var(--terracotta)'
                            : 'var(--forest)',
                        }}
                      >
                        <IconComponent size={18} />
                      </div>

                      {/* Details */}
                      <div className="bill-card__details">
                        <div className="bill-card__title-row">
                          <p className="bill-card__name">{bill.name}</p>

                          {/* Status Badge */}
                          {isPaid ? (
                            <span className="bill-card__badge bill-card__badge--paid">
                              <Check size={10} /> Paid
                            </span>
                          ) : isOverdue ? (
                            <span className="bill-card__badge bill-card__badge--overdue">
                              <AlertCircle size={10} />
                              {bill.daysLeft < 0 ? `Overdue by ${Math.abs(bill.daysLeft)}d` : 'Overdue'}
                            </span>
                          ) : isDueSoon ? (
                            <span className="bill-card__badge bill-card__badge--due-soon">
                              Due in {bill.daysLeft}d
                            </span>
                          ) : (
                            <span className="bill-card__badge bill-card__badge--upcoming">
                              {typeof bill.daysLeft === 'number' && bill.daysLeft > 0
                                ? `Due in ${bill.daysLeft}d`
                                : `Due ${bill.due || 'Soon'}`}
                            </span>
                          )}
                        </div>

                        {/* Payer & Due meta */}
                        <div className="bill-card__meta">
                          <Avatar name={payerName} size="xs" />
                          <span>
                            {isUserPayer ? 'You are responsible' : `${payerName} pays`} · due {bill.due || 'Soon'}
                          </span>
                        </div>
                      </div>

                      {/* Amounts */}
                      <div className="bill-card__amounts">
                        <p className="bill-card__total">{formatCurrency(bill.amount)}</p>
                        <p className="bill-card__split">
                          {formatCurrency(splitAmount)} each ({splitCount})
                        </p>
                      </div>
                    </div>

                    {/* Footer with avatars & action buttons */}
                    <div className="bill-card__footer">
                      <div className="avatar-stack">
                        {participantNames.map((p, idx) => (
                          <Avatar key={idx} name={typeof p === 'object' ? p.name : p} size="xs" />
                        ))}
                      </div>

                      <div className="bill-card__actions">
                        {/* Mark Paid / Unpaid */}
                        {isPaid ? (
                          <button
                            className="btn btn--sm"
                            style={{
                              background: 'var(--secondary)',
                              color: 'var(--charcoal)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                            onClick={() => handleTogglePaid(bId)}
                          >
                            <RotateCcw size={11} /> Mark unpaid
                          </button>
                        ) : (
                          <button
                            className="btn btn--sm"
                            style={{
                              background: 'var(--forest)',
                              color: 'var(--ivory)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                            onClick={() => {
                              setAlsoRecordExpense(false);
                              setConfirmPayBill(bill);
                            }}
                          >
                            <Check size={12} /> Mark paid
                          </button>
                        )}

                        {/* Edit Button */}
                        <button
                          className="btn-icon-soft"
                          title="Edit bill"
                          onClick={() => setEditingBill(bill)}
                        >
                          <Edit3 size={12} />
                        </button>

                        {/* Delete Button */}
                        {canDeleteBill(bill) && (
                          <button
                            className="btn-icon-soft btn-icon-soft--danger"
                            title="Delete bill"
                            onClick={() => setConfirmDeleteId(bId)}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      {/* Add Bill Modal */}
      {isAddModalOpen && (
        <BillModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSave={handleSaveBill}
        />
      )}

      {/* Edit Bill Modal */}
      {editingBill && (
        <BillModal
          isOpen={!!editingBill}
          billToEdit={editingBill}
          onClose={() => setEditingBill(null)}
          onSave={handleSaveBill}
        />
      )}

      {/* Confirm Pay Modal */}
      <Modal
        isOpen={!!confirmPayBill}
        onClose={() => setConfirmPayBill(null)}
        title="Mark bill as paid?"
        size="sm"
      >
        <p style={{ fontSize: 13, color: 'var(--sage-gray)', lineHeight: 1.5, marginBottom: 14 }}>
          This will mark <strong>{confirmPayBill?.name}</strong> ({formatCurrency(confirmPayBill?.amount || 0)}) as paid and notify everyone in your household.
        </p>
        {!confirmPayBill?.linkedExpense && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--secondary)',
              fontSize: 12.5,
              color: 'var(--charcoal)',
              cursor: 'pointer',
              marginBottom: 16,
            }}
          >
            <input
              type="checkbox"
              checked={alsoRecordExpense}
              onChange={(e) => setAlsoRecordExpense(e.target.checked)}
            />
            <span>Also split {formatCurrency(confirmPayBill?.amount || 0)} in shared Expenses</span>
          </label>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setConfirmPayBill(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => {
              if (confirmPayBill) {
                const id = confirmPayBill.id || confirmPayBill._id;
                handleTogglePaid(id, alsoRecordExpense);
                setConfirmPayBill(null);
              }
            }}
          >
            Confirm paid
          </button>
        </div>
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={handleDeleteBill}
        title="Delete bill?"
        message="Are you sure you want to remove this bill? This action cannot be undone."
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
