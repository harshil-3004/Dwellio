import { useState, useMemo, useEffect, useCallback } from 'react';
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
  AlertCircle,
  Repeat,
  History,
  TrendingUp,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../utils/api';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { formatCurrency } from '../utils/formatCurrency';
import { ui } from '../utils/styles';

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

const BILL_FREQUENCIES = [
  { key: 'none', label: 'One-time' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'yearly', label: 'Yearly' },
];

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
  const memberList =
    members && members.length > 0
      ? members
      : [{ id: user?.id || user?._id || 'self', name: currentUserName }];

  const [name, setName] = useState(billToEdit?.name || '');
  const [billingType, setBillingType] = useState(billToEdit?.billingType || 'fixed');
  const [amount, setAmount] = useState(billToEdit?.amount ? String(billToEdit.amount) : '');
  const [dueDate, setDueDate] = useState(
    billToEdit?.dueDate
      ? new Date(billToEdit.dueDate).toISOString().split('T')[0]
      : getTomorrowDateStr()
  );
  const [icon, setIcon] = useState(billToEdit?.icon || 'Zap');
  const [recurringFrequency, setRecurringFrequency] = useState(billToEdit?.recurringFrequency || 'none');
  const [payerId, setPayerId] = useState(
    billToEdit?.payerId || billToEdit?.payer?._id || user?.id || user?._id || memberList[0]?.id
  );
  const [selectedParticipants, setSelectedParticipants] = useState(
    billToEdit?.participantIds || memberList.map((m) => m.id || m._id)
  );
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function handleSelectPreset(preset) {
    setName(preset.name);
    setIcon(preset.icon);
    setErrors((prev) => ({ ...prev, name: null }));
  }

  function toggleParticipant(id) {
    setSelectedParticipants((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id]
    );
  }

  function toggleAllParticipants() {
    if (selectedParticipants.length === memberList.length) {
      setSelectedParticipants([payerId]);
    } else {
      setSelectedParticipants(memberList.map((m) => m.id || m._id));
    }
  }

  function validate() {
    const errs = {};
    if (!name.trim()) errs.name = 'Please enter a bill name';
    if (billingType === 'fixed' && (!amount || parseFloat(amount) <= 0)) {
      errs.amount = 'Enter a valid positive amount';
    }
    if (!dueDate) errs.dueDate = 'Select a due date';
    if (selectedParticipants.length === 0) errs.participants = 'Select at least 1 person to split with';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const parsedAmount = amount ? parseFloat(amount) : 0;
      const needsAmount = billingType === 'variable' && (!parsedAmount || parsedAmount <= 0);
      const formattedDue = formatDateDisplay(dueDate);

      const payload = {
        name: name.trim(),
        billingType,
        needsAmount,
        amount: needsAmount ? 0 : parsedAmount,
        amountPaise: needsAmount ? null : Math.round(parsedAmount * 100),
        dueDate,
        due: formattedDue,
        icon,
        recurringFrequency,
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

  const perPersonSplit =
    amount && parseFloat(amount) > 0 && selectedParticipants.length > 0
      ? Math.round(parseFloat(amount) / selectedParticipants.length)
      : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={billToEdit ? 'Edit bill' : 'Add new bill'}>
      {!billToEdit && (
        <div className={ui.formGroup}>
          <label className={ui.label}>Popular categories</label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_BILLS.map((p) => {
              const PIcon = ICON_MAP[p.icon] || Zap;
              const isActive = name.toLowerCase() === p.name.toLowerCase();
              return (
                <button
                  type="button"
                  key={p.name}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-forest/10 text-forest border-forest/30'
                      : 'bg-secondary text-charcoal border-transparent hover:border-border'
                  }`}
                  onClick={() => handleSelectPreset(p)}
                >
                  <PIcon size={13} /> {p.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={ui.formGroup}>
        <label className={ui.label}>Bill name</label>
        <input
          className={`${ui.input} ${errors.name ? ui.inputErrorBorder : ''}`}
          placeholder="e.g. Electricity, Wi-Fi, Rent"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((prev) => ({ ...prev, name: null }));
          }}
          autoFocus={!billToEdit}
        />
        {errors.name && <p className={ui.errorText}>{errors.name}</p>}
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Bill Amount Type</label>
        <div className="flex gap-2">
          {[
            { key: 'fixed', label: 'Fixed amount' },
            { key: 'variable', label: 'Variable (e.g. Electricity)' },
          ].map((opt) => (
            <button
              type="button"
              key={opt.key}
              className={`${ui.chipBase} ${billingType === opt.key ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setBillingType(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className={ui.formGroup}>
          <label className={ui.label}>
            {billingType === 'variable' ? 'Amount (optional now)' : 'Amount'}
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-gray text-[13px] font-bold">₹</span>
            <input
              className={`${ui.input} !pl-[26px] ${errors.amount ? ui.inputErrorBorder : ''}`}
              type="number"
              step="any"
              placeholder={billingType === 'variable' ? 'Leave blank if unknown' : '0.00'}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((prev) => ({ ...prev, amount: null }));
              }}
            />
          </div>
          {errors.amount && <p className={ui.errorText}>{errors.amount}</p>}
        </div>

        <div className={ui.formGroup}>
          <label className={ui.label}>Due date</label>
          <input
            type="date"
            className={`${ui.input} ${errors.dueDate ? ui.inputErrorBorder : ''}`}
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              setErrors((prev) => ({ ...prev, dueDate: null }));
            }}
          />
          {errors.dueDate && <p className={ui.errorText}>{errors.dueDate}</p>}
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Recurrence Cycle</label>
        <div className="flex flex-wrap gap-1.5">
          {BILL_FREQUENCIES.map((freq) => (
            <button
              type="button"
              key={freq.key}
              className={`${ui.chipBase} ${
                recurringFrequency === freq.key ? ui.chipActive : ui.chipInactive
              }`}
              onClick={() => setRecurringFrequency(freq.key)}
            >
              {freq.label}
            </button>
          ))}
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Bill icon</label>
        <div className="flex flex-wrap gap-1.5">
          {AVAILABLE_ICONS.map((ic) => {
            const CurIcon = ic.Icon;
            const isSelected = icon === ic.key;
            return (
              <button
                type="button"
                key={ic.key}
                className={`w-9 h-9 rounded-[10px] flex items-center justify-center border border-transparent transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-sage-gray hover:text-charcoal'
                }`}
                title={ic.label}
                onClick={() => setIcon(ic.key)}
              >
                <CurIcon size={16} />
              </button>
            );
          })}
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Responsible payer</label>
        <div className="flex gap-1.5 flex-wrap">
          {memberList.map((m) => {
            const mId = m.id || m._id;
            const isSelected = payerId === mId;
            return (
              <button
                type="button"
                key={mId}
                className={`${ui.chipBase} ${isSelected ? ui.chipActive : ui.chipInactive}`}
                onClick={() => setPayerId(mId)}
              >
                {m.name === currentUserName ? 'You' : m.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className={ui.formGroup}>
        <div className="flex justify-between items-center mb-1.5">
          <label className={`${ui.label} !mb-0`}>Split between</label>
          <button
            type="button"
            className={`${ui.btnSecondary} !text-[11px] !px-2 !py-0.5 !rounded-md`}
            onClick={toggleAllParticipants}
          >
            {selectedParticipants.length === memberList.length ? 'Deselect all' : 'Select all'}
          </button>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {memberList.map((m) => {
            const mId = m.id || m._id;
            const isSelected = selectedParticipants.includes(mId);
            return (
              <button
                type="button"
                key={mId}
                className={`${ui.chipBase} ${isSelected ? ui.chipActive : ui.chipInactive}`}
                onClick={() => toggleParticipant(mId)}
              >
                {isSelected && <Check size={11} className="mr-0.5" />}
                {m.name === currentUserName ? 'You' : m.name}
              </button>
            );
          })}
        </div>
        {perPersonSplit > 0 && (
          <p className="text-[11px] text-forest font-semibold mt-1.5">
            {formatCurrency(perPersonSplit)} each across {selectedParticipants.length} people
          </p>
        )}
        {errors.participants && <p className={ui.errorText}>{errors.participants}</p>}
      </div>

      <div className="flex gap-2.5 mt-[18px]">
        <button type="button" className={`${ui.btnSecondary} flex-1`} onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={`${ui.btnPrimary} flex-1`}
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
  const { bills, hasHousehold, loading, addBill, updateBill, deleteBill, toggleBillPaid, refetchAll } = useHousehold();
  const toast = useToast();

  const [tab, setTab] = useState('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [confirmPayBill, setConfirmPayBill] = useState(null);
  const [confirmUnpayBill, setConfirmUnpayBill] = useState(null);
  const [alsoRecordExpense, setAlsoRecordExpense] = useState(false);
  const [payNote, setPayNote] = useState('');
  const [alsoRevertExpense, setAlsoRevertExpense] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Variable amount modal & history modal & monthly trend
  const [amountTargetBill, setAmountTargetBill] = useState(null);
  const [variableAmountInput, setVariableAmountInput] = useState('');
  const [historyTargetBill, setHistoryTargetBill] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [trends, setTrends] = useState([]);

  const loadTrends = useCallback(() => {
    if (!hasHousehold) return;
    api
      .get('/bills/trends')
      .then((res) => setTrends(res?.months || []))
      .catch(() => {});
  }, [hasHousehold]);

  useEffect(() => {
    loadTrends();
  }, [loadTrends, bills.length]);

  async function handleSaveVariableAmount(e) {
    e.preventDefault();
    if (!amountTargetBill) return;
    const paise = Math.round(parseFloat(variableAmountInput) * 100);
    if (!Number.isInteger(paise) || paise <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    try {
      await api.patch(`/bills/${amountTargetBill.id || amountTargetBill._id}/amount`, { amountPaise: paise });
      await refetchAll();
      toast.success('Bill amount updated');
      setAmountTargetBill(null);
      setVariableAmountInput('');
    } catch (err) {
      toast.error(err.message || 'Failed to update amount');
    }
  }

  async function openHistoryModal(bill) {
    setHistoryTargetBill(bill);
    setLoadingHistory(true);
    try {
      const items = await api.get(`/bills/${bill.id || bill._id}/history`);
      setHistoryItems(Array.isArray(items) ? items : []);
    } catch {
      setHistoryItems([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';
  const canDeleteBill = (bill) => {
    if (isAdmin) return true;
    if (currentUserId && bill.payerId?.toString() === currentUserId) return true;
    if (currentUserId && bill.createdById?.toString() === currentUserId) return true;
    return false;
  };

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (tab === 'paid' && b.status !== 'paid') return false;
      if (tab === 'upcoming' && b.status === 'paid') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = b.name?.toLowerCase().includes(q);
        const matchesPayer = (typeof b.payer === 'string' ? b.payer : b.payer?.name)?.toLowerCase().includes(q);
        if (!matchesName && !matchesPayer) return false;
      }
      return true;
    });
  }, [bills, tab, searchQuery]);

  const upcomingBills = useMemo(() => bills.filter((b) => b.status !== 'paid'), [bills]);
  const paidBills = useMemo(() => bills.filter((b) => b.status === 'paid'), [bills]);
  const totalUpcoming = useMemo(() => upcomingBills.reduce((s, b) => s + (Number(b.amount) || 0), 0), [upcomingBills]);
  const totalPaid = useMemo(() => paidBills.reduce((s, b) => s + (Number(b.amount) || 0), 0), [paidBills]);

  async function handleTogglePaid(billId, options = {}) {
    try {
      const bill = bills.find((b) => (b.id || b._id) === billId);
      const willBePaid = bill?.status !== 'paid';
      const updated = await toggleBillPaid(billId, options);
      toast.success(
        willBePaid
          ? options.recordExpense
            ? `Marked "${bill?.name}" as paid & logged to Expenses!${updated?.nextBill ? ' Next cycle created.' : ''}`
            : `Marked "${bill?.name}" as paid!${updated?.nextBill ? ' Next cycle created.' : ''}`
          : options.revertExpense
          ? `Restored "${bill?.name}" & removed linked expense.`
          : `Restored "${bill?.name}" to upcoming.`
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update bill status');
    }
  }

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

  async function handleDeleteBill() {
    if (!confirmDeleteId) return;
    try {
      const b = bills.find((item) => (item.id || item._id) === confirmDeleteId);
      await deleteBill(confirmDeleteId);
      toast.success(`Deleted "${b?.name || 'Bill'}"`);
      setConfirmDeleteId(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete bill');
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className={ui.page}>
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
    <div className={ui.pageWide}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>Bills</h1>
            <p className={ui.pageSub}>Household bills & recurring payments</p>
          </div>
          <button className={ui.btnPrimary} onClick={() => setIsAddModalOpen(true)}>
            <Plus size={16} /> Add bill
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-3.5 mb-5">
          <div className="rounded-[22px] bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid border border-[var(--hero-border)] p-5 sm:p-6 flex flex-col justify-between gap-2">
            <div>
              <p className="text-[12.5px] font-medium text-[var(--hero-muted)] mb-1">Total upcoming due</p>
              <p className="font-display text-[32px] sm:text-[38px] font-extrabold leading-[1.04] tracking-[-0.04em] text-white tabular-nums">
                {formatCurrency(totalUpcoming)}
              </p>
            </div>
            <p className="text-[12.5px] text-[var(--hero-muted)] tabular-nums">
              {upcomingBills.length} {upcomingBills.length === 1 ? 'bill' : 'bills'} awaiting payment
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
            <div className="rounded-[18px] bg-card border border-border px-4 sm:px-5 py-3.5 flex flex-col justify-center">
              <span className="text-[12px] text-muted-foreground font-medium">Settled this month</span>
              <span className="font-display text-[22px] font-extrabold text-success mt-0.5 tabular-nums">
                {formatCurrency(totalPaid)}
              </span>
            </div>
            <div className="rounded-[18px] bg-card border border-border px-4 sm:px-5 py-3.5 flex flex-col justify-center">
              <span className="text-[12px] text-muted-foreground font-medium">Active bills</span>
              <span className="font-display text-[22px] font-extrabold text-foreground mt-0.5 tabular-nums">
                {bills.length}
              </span>
            </div>
          </div>
        </div>

        {/* Monthly Bill Trend */}
        {trends.length > 0 && (() => {
          const maxTotal = Math.max(...trends.map((t) => t.totalPaise || 0), 1);
          return (
            <div className={`${ui.card} p-4 sm:p-5 mb-5`}>
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted-foreground mb-3">
                <TrendingUp size={14} className="text-primary" /> Monthly bill trend
              </div>
              <div className="flex items-end gap-2.5 h-24">
                {trends.slice(-6).map((t) => {
                  const pct = Math.max(10, Math.round(((t.totalPaise || 0) / maxTotal) * 100));
                  return (
                    <div key={t.cycleKey} className="flex-1 flex flex-col items-center gap-1.5 min-w-0 h-full">
                      <span className="text-[10.5px] font-bold text-foreground truncate tabular-nums">
                        {formatCurrency(Math.round((t.totalPaise || 0) / 100))}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-[8px] bg-primary/85 transition-all duration-300"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                        {t.cycleKey.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              className={`${ui.chipBase} ${tab === 'upcoming' ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setTab('upcoming')}
            >
              Upcoming ({upcomingBills.length})
            </button>
            <button
              className={`${ui.chipBase} ${tab === 'paid' ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setTab('paid')}
            >
              Paid ({paidBills.length})
            </button>
            <button
              className={`${ui.chipBase} ${tab === 'all' ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setTab('all')}
            >
              All ({bills.length})
            </button>
          </div>

          <div className="relative w-full sm:w-[240px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              className={`${ui.input} !pl-10 !min-h-[40px] !text-[13px]`}
              placeholder="Search bills or payer..."
              aria-label="Search bills"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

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
                className={`${ui.btnPrimary} ${ui.btnSm} mt-3`}
                onClick={() => setIsAddModalOpen(true)}
              >
                <Plus size={13} /> Add your first bill
              </button>
            )}
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-2.5">
            <AnimatePresence>
              {filteredBills.map((bill) => {
                const bId = bill.id || bill._id;
                const IconComponent = ICON_MAP[bill.icon] || ICON_MAP[bill.name] || Zap;
                const isPaid = bill.status === 'paid';
                const isOverdue =
                  !isPaid && (bill.status === 'overdue' || (typeof bill.daysLeft === 'number' && bill.daysLeft < 0));
                const isDueSoon =
                  !isPaid && !isOverdue && (bill.status === 'due-soon' || (typeof bill.daysLeft === 'number' && bill.daysLeft <= 3));

                const payerName = typeof bill.payer === 'object' ? bill.payer?.name : bill.payer || 'Someone';
                const isUserPayer =
                  payerName === user?.name || bill.payerId === user?.id || bill.payerId === user?._id;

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
                    className={`${ui.card} p-3.5 sm:px-4 transition-all duration-150 ${
                      isPaid ? 'opacity-75' : ''
                    } ${
                      isOverdue
                        ? '!border-l-[3px] !border-l-[#dc2626]'
                        : isDueSoon
                        ? '!border-l-[3px] !border-l-terracotta'
                        : ''
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isPaid
                            ? 'bg-success/10 text-success'
                            : isOverdue
                            ? 'bg-danger/12 text-[#dc2626]'
                            : isDueSoon
                            ? 'bg-terracotta/12 text-terracotta'
                            : 'bg-secondary text-forest'
                        }`}
                      >
                        <IconComponent size={18} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <p className="text-[14px] font-bold text-charcoal truncate">{bill.name}</p>

                          {isPaid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-success/15 text-success">
                              <Check size={10} /> Paid
                            </span>
                          ) : isOverdue ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-danger/15 text-[#dc2626]">
                              <AlertCircle size={10} />
                              {bill.daysLeft < 0 ? `Overdue by ${Math.abs(bill.daysLeft)}d` : 'Overdue'}
                            </span>
                          ) : isDueSoon ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-terracotta/15 text-terracotta">
                              Due in {bill.daysLeft}d
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-secondary text-sage-gray">
                              {typeof bill.daysLeft === 'number' && bill.daysLeft > 0
                                ? `Due in ${bill.daysLeft}d`
                                : `Due ${bill.due || 'Soon'}`}
                            </span>
                          )}

                          {bill.recurringFrequency && bill.recurringFrequency !== 'none' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-forest/10 text-forest capitalize">
                              <Repeat size={9} /> {bill.recurringFrequency}
                            </span>
                          )}

                          {bill.billingType === 'variable' && bill.needsAmount && !isPaid && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning/15 text-warning">
                              Amount needed
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-[11.5px] text-sage-gray flex-wrap">
                          <Avatar name={payerName} size="xs" />
                          <span className="truncate">
                            {isUserPayer ? 'You are responsible' : `${payerName} pays`} · due {bill.due || 'Soon'}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-display text-[17px] font-extrabold text-foreground tabular-nums">
                          {bill.needsAmount && !isPaid ? 'TBD' : formatCurrency(bill.amount)}
                        </p>
                        {!bill.needsAmount && (
                          <p className="text-[11.5px] text-muted-foreground mt-0.5 tabular-nums">
                            {formatCurrency(splitAmount)} each ({splitCount})
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-border flex-wrap">
                      <div className={ui.avatarStack}>
                        {participantNames.map((p, idx) => (
                          <Avatar key={idx} name={typeof p === 'object' ? p.name : p} size="xs" />
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5 ml-auto">
                        {isPaid ? (
                          <button
                            className={`${ui.btnSecondary} ${ui.btnSm}`}
                            onClick={() => {
                              if (bill.linkedExpense) {
                                setAlsoRevertExpense(true);
                                setConfirmUnpayBill(bill);
                              } else {
                                handleTogglePaid(bId);
                              }
                            }}
                          >
                            <RotateCcw size={11} /> Mark unpaid
                          </button>
                        ) : bill.needsAmount && bill.billingType === 'variable' ? (
                          <button
                            className={`${ui.btnSecondary} ${ui.btnSm} !text-warning !border-warning/40`}
                            onClick={() => {
                              setAmountTargetBill(bill);
                              setVariableAmountInput('');
                            }}
                          >
                            Enter amount
                          </button>
                        ) : (
                          <button
                            className={`${ui.btnPrimary} ${ui.btnSm}`}
                            onClick={() => {
                              setAlsoRecordExpense(false);
                              setPayNote('');
                              setConfirmPayBill(bill);
                            }}
                          >
                            <Check size={12} /> Mark paid
                          </button>
                        )}

                        <button
                          className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-[10px] bg-secondary text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                          title="Payment history"
                          aria-label="Payment history"
                          onClick={() => openHistoryModal(bill)}
                        >
                          <History size={15} />
                        </button>

                        <button
                          className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-[10px] bg-secondary text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                          title="Edit bill"
                          aria-label="Edit bill"
                          onClick={() => setEditingBill(bill)}
                        >
                          <Edit3 size={15} />
                        </button>

                        {canDeleteBill(bill) && (
                          <button
                            className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-[10px] bg-secondary text-muted-foreground hover:bg-[var(--danger-soft)] hover:text-danger flex items-center justify-center transition-colors cursor-pointer"
                            title="Delete bill"
                            aria-label="Delete bill"
                            onClick={() => setConfirmDeleteId(bId)}
                          >
                            <Trash2 size={15} />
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

      {isAddModalOpen && (
        <BillModal
          key="new-bill"
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSave={handleSaveBill}
        />
      )}

      {editingBill && (
        <BillModal
          key={editingBill.id || editingBill._id}
          isOpen={!!editingBill}
          billToEdit={editingBill}
          onClose={() => setEditingBill(null)}
          onSave={handleSaveBill}
        />
      )}

      <Modal
        isOpen={!!confirmPayBill}
        onClose={() => setConfirmPayBill(null)}
        title="Mark bill as paid?"
        size="sm"
      >
        <p className="text-[13px] text-sage-gray leading-relaxed mb-3.5">
          This will mark <strong>{confirmPayBill?.name}</strong> ({formatCurrency(confirmPayBill?.amount || 0)}) as paid
          and notify everyone in your household.
        </p>
        {!confirmPayBill?.linkedExpense && (
          <label className="flex items-center gap-2 px-3 py-2.5 rounded-[10px] bg-secondary text-[12.5px] text-charcoal cursor-pointer mb-3">
            <input
              type="checkbox"
              checked={alsoRecordExpense}
              onChange={(e) => setAlsoRecordExpense(e.target.checked)}
            />
            <span>Also split {formatCurrency(confirmPayBill?.amount || 0)} in shared Expenses</span>
          </label>
        )}
        <input
          className={`${ui.input} mb-4`}
          placeholder="Optional payment note (e.g. Receipt #1234)"
          value={payNote}
          onChange={(e) => setPayNote(e.target.value)}
          maxLength={200}
        />
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            className={`${ui.btnSecondary} ${ui.btnSm}`}
            onClick={() => setConfirmPayBill(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`${ui.btnPrimary} ${ui.btnSm}`}
            onClick={() => {
              if (confirmPayBill) {
                const id = confirmPayBill.id || confirmPayBill._id;
                handleTogglePaid(id, { recordExpense: alsoRecordExpense, note: payNote.trim() });
                setConfirmPayBill(null);
              }
            }}
          >
            Confirm paid
          </button>
        </div>
      </Modal>

      <Modal
        isOpen={!!confirmUnpayBill}
        onClose={() => setConfirmUnpayBill(null)}
        title="Restore bill to unpaid?"
        size="sm"
      >
        <p className="text-[13px] text-sage-gray leading-relaxed mb-3.5">
          <strong>{confirmUnpayBill?.name}</strong> previously recorded an expense entry when marked paid.
        </p>
        <label className="flex items-center gap-2 px-3 py-2.5 rounded-[10px] bg-secondary text-[12.5px] text-charcoal cursor-pointer mb-4">
          <input
            type="checkbox"
            checked={alsoRevertExpense}
            onChange={(e) => setAlsoRevertExpense(e.target.checked)}
          />
          <span>Also remove the linked expense from shared Expenses</span>
        </label>
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            className={`${ui.btnSecondary} ${ui.btnSm}`}
            onClick={() => setConfirmUnpayBill(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`${ui.btnPrimary} ${ui.btnSm}`}
            onClick={() => {
              if (confirmUnpayBill) {
                const id = confirmUnpayBill.id || confirmUnpayBill._id;
                handleTogglePaid(id, { revertExpense: alsoRevertExpense });
                setConfirmUnpayBill(null);
              }
            }}
          >
            Mark unpaid
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={handleDeleteBill}
        title="Delete bill?"
        message="Are you sure you want to remove this bill? This action cannot be undone."
        confirmText="Delete"
        variant="danger"
      />

      {/* Enter Variable Amount Modal */}
      <Modal
        isOpen={!!amountTargetBill}
        onClose={() => setAmountTargetBill(null)}
        title={`Enter amount · ${amountTargetBill?.name || ''}`}
        size="sm"
      >
        <form onSubmit={handleSaveVariableAmount} className="flex flex-col gap-3">
          <p className="text-[12.5px] text-sage-gray">
            Enter this cycle&apos;s bill amount before marking it paid.
          </p>
          <input
            type="number"
            step="0.01"
            className={ui.input}
            placeholder="₹ Amount"
            value={variableAmountInput}
            onChange={(e) => setVariableAmountInput(e.target.value)}
            autoFocus
            required
          />
          <button type="submit" className={`${ui.btnPrimary} py-2.5`}>
            Save Amount
          </button>
        </form>
      </Modal>

      {/* Bill Payment History Modal */}
      <Modal
        isOpen={!!historyTargetBill}
        onClose={() => setHistoryTargetBill(null)}
        title={`Payment history · ${historyTargetBill?.name || ''}`}
        size="md"
      >
        {loadingHistory ? (
          <p className="text-[12.5px] text-sage-gray text-center py-6">Loading history...</p>
        ) : historyItems.length === 0 ? (
          <p className="text-[12.5px] text-sage-gray text-center py-6">No payments recorded yet.</p>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
            {historyItems.map((h) => (
              <div key={h.id} className="p-3 bg-card flex items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold text-charcoal">
                    {h.cycleKey} · Paid by {h.paidByName}
                  </p>
                  <p className="text-[11px] text-sage-gray">
                    {new Date(h.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {h.note ? ` · "${h.note}"` : ''}
                    {h.linkedExpenseId ? ' · Linked to Expenses' : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[13px] font-bold text-charcoal">{formatCurrency(h.amount)}</p>
                  <span
                    className={`text-[10px] font-bold uppercase ${
                      h.status === 'paid' ? 'text-success' : 'text-sage-gray line-through'
                    }`}
                  >
                    {h.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
