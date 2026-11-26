import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Trash2,
  Edit3,
  Users,
  Search,
  ChevronRight,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  Repeat,
  Play,
  Pause,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { formatCurrency } from '../utils/formatCurrency';
import './Expenses.css';

const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer', 'Other'];

// ─── ADD / EDIT EXPENSE MODAL ───────────────────────────────
function ExpenseFormModal({ isOpen, onClose, onSave, expenseToEdit = null }) {
  const { members } = useHousehold();
  const { user } = useAuth();

  const currentUserName = user?.name || 'You';
  const currentUserId = (user?.id || user?._id || '').toString();
  const memberList = useMemo(
    () =>
      members && members.length > 0
        ? members
        : [{ id: currentUserId || 'self', name: currentUserName }],
    [members, currentUserId, currentUserName]
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidById, setPaidById] = useState('');
  const [splitType, setSplitType] = useState('equal');
  const [participantIds, setParticipantIds] = useState([]);
  const [customShares, setCustomShares] = useState({});
  const [percentageShares, setPercentageShares] = useState({});
  const [ratioShares, setRatioShares] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const getMemberId = (m) => (m.id || m._id || m.name).toString();

  // Sync modal state when opening or switching between Add/Edit
  useEffect(() => {
    if (!isOpen) return;

    const allMemberIds = memberList.map(getMemberId);
    if (expenseToEdit) {
      setTitle(expenseToEdit.title || '');
      setDescription(expenseToEdit.description || '');
      setAmount(expenseToEdit.amount ? String(expenseToEdit.amount) : '');
      const editPayerId = (expenseToEdit.payerId || currentUserId || allMemberIds[0] || '').toString();
      setPaidById(editPayerId);

      const editSplit = expenseToEdit.splitType === 'custom' ? 'exact' : expenseToEdit.splitType || 'equal';
      setSplitType(editSplit);

      const editShares = expenseToEdit.shares || [];
      const pIds =
        editShares.length > 0
          ? editShares.map((s) => (s.userId || s.user).toString())
          : (expenseToEdit.participantIds || allMemberIds).map((id) => id.toString());
      setParticipantIds(pIds.length > 0 ? pIds : allMemberIds);

      const exactMap = {};
      const pctMap = {};
      const totalAmt = Number(expenseToEdit.amount) || 0;
      editShares.forEach((s) => {
        const uid = (s.userId || s.user).toString();
        exactMap[uid] = String(s.amount ?? (s.amountPaise || 0) / 100);
        if (totalAmt > 0) {
          pctMap[uid] = +((((s.amount ?? (s.amountPaise || 0) / 100) / totalAmt) * 100).toFixed(2));
        }
      });
      setCustomShares(exactMap);
      setPercentageShares(pctMap);
      setRatioShares({});
    } else {
      setTitle('');
      setDescription('');
      setAmount('');
      const defaultPayer =
        allMemberIds.includes(currentUserId) ? currentUserId : allMemberIds[0] || '';
      setPaidById(defaultPayer);
      setSplitType('equal');
      setParticipantIds(allMemberIds);
      setCustomShares({});
      setPercentageShares({});
      setRatioShares({});
    }
    setErrors({});
  }, [isOpen, expenseToEdit, memberList, currentUserId]);

  function toggleParticipant(id) {
    setParticipantIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
    setErrors((prev) => ({ ...prev, participants: null, split: null }));
  }

  function handleCustomShareChange(id, val) {
    setCustomShares((prev) => ({ ...prev, [id]: val }));
    setErrors((prev) => ({ ...prev, split: null }));
  }

  function handlePercentageChange(id, val) {
    setPercentageShares((prev) => ({ ...prev, [id]: val }));
    setErrors((prev) => ({ ...prev, split: null }));
  }

  function handleRatioChange(id, val) {
    const num = Math.max(1, parseInt(val, 10) || 1);
    setRatioShares((prev) => ({ ...prev, [id]: num }));
    setErrors((prev) => ({ ...prev, split: null }));
  }

  function handleRatioStep(id, delta) {
    setRatioShares((prev) => {
      const current = prev[id] !== undefined ? prev[id] : 1;
      return { ...prev, [id]: Math.max(1, current + delta) };
    });
    setErrors((prev) => ({ ...prev, split: null }));
  }

  const parsedAmount = parseFloat(amount) || 0;

  const customTotal = useMemo(() => {
    return participantIds.reduce((acc, id) => acc + (parseFloat(customShares[id]) || 0), 0);
  }, [participantIds, customShares]);

  const percentageTotal = useMemo(() => {
    return participantIds.reduce((acc, id) => acc + (parseFloat(percentageShares[id]) || 0), 0);
  }, [participantIds, percentageShares]);

  const ratioTotal = useMemo(() => {
    return participantIds.reduce((acc, id) => acc + (parseFloat(ratioShares[id] ?? 1) || 1), 0);
  }, [participantIds, ratioShares]);

  function splitPercentageEvenly() {
    if (participantIds.length === 0) return;
    const n = participantIds.length;
    const base = +(100 / n).toFixed(2);
    const newPcts = {};
    let running = 0;
    participantIds.forEach((id, idx) => {
      if (idx === n - 1) {
        newPcts[id] = +(100 - running).toFixed(2);
      } else {
        newPcts[id] = base;
        running += base;
      }
    });
    setPercentageShares(newPcts);
    setErrors((prev) => ({ ...prev, split: null }));
  }

  function resetSharesEvenly() {
    const newShares = {};
    participantIds.forEach((id) => {
      newShares[id] = 1;
    });
    setRatioShares(newShares);
    setErrors((prev) => ({ ...prev, split: null }));
  }

  function validate() {
    const errs = {};
    if (!title.trim()) errs.title = 'Enter a description';
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      errs.amount = 'Enter a valid amount';
    }
    if (participantIds.length === 0) {
      errs.participants = 'Select at least 1 participant';
    }

    if (splitType === 'exact' || splitType === 'custom') {
      const hasNegative = participantIds.some((id) => (parseFloat(customShares[id]) || 0) < 0);
      if (hasNegative) {
        errs.split = 'Individual shares cannot be negative';
      } else {
        const roundedTotal = Math.round(customTotal * 100);
        const targetPaise = Math.round(parsedAmount * 100);
        if (roundedTotal !== targetPaise) {
          errs.split = `Exact shares sum to ₹${customTotal.toFixed(2)}, which must equal total ₹${parsedAmount.toFixed(2)}`;
        }
      }
    } else if (splitType === 'percentage') {
      const hasNegative = participantIds.some((id) => (parseFloat(percentageShares[id]) || 0) < 0);
      if (hasNegative) {
        errs.split = 'Percentages cannot be negative';
      } else if (Math.abs(percentageTotal - 100) > 0.05) {
        errs.split = `Percentages sum to ${percentageTotal.toFixed(2)}%, which must equal 100%`;
      }
    } else if (splitType === 'shares') {
      if (ratioTotal <= 0) {
        errs.split = 'Total shares must be at least 1';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const selectedMembers = memberList.filter((m) => participantIds.includes(getMemberId(m)));
      let activeParticipantIds = selectedMembers.map(getMemberId);
      let sharesPayload = null;

      if (splitType === 'exact' || splitType === 'custom') {
        const nonZero = selectedMembers
          .map((m) => ({
            userId: getMemberId(m),
            amountPaise: Math.round((parseFloat(customShares[getMemberId(m)]) || 0) * 100),
          }))
          .filter((s) => s.amountPaise > 0);
        sharesPayload = nonZero;
        activeParticipantIds = nonZero.map((s) => s.userId);
      } else if (splitType === 'percentage') {
        const nonZero = selectedMembers
          .map((m) => ({
            userId: getMemberId(m),
            percentage: parseFloat(percentageShares[getMemberId(m)]) || 0,
          }))
          .filter((s) => s.percentage > 0);
        sharesPayload = nonZero;
        activeParticipantIds = nonZero.map((s) => s.userId);
      } else if (splitType === 'shares') {
        sharesPayload = selectedMembers.map((m) => ({
          userId: getMemberId(m),
          shares: parseFloat(ratioShares[getMemberId(m)] ?? 1) || 1,
        }));
      }

      const payload = {
        title: title.trim(),
        description: description.trim(),
        amount: parsedAmount,
        payerId: paidById || getMemberId(memberList[0]),
        splitType,
        participantIds: activeParticipantIds,
        shares: sharesPayload,
      };
      if (expenseToEdit?.id) {
        payload.id = expenseToEdit.id;
      }

      await onSave(payload);
      onClose();
    } catch {
      // Error toast handled by caller
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={expenseToEdit ? 'Edit expense' : 'Add shared expense'}>
      <div className="form-group">
        <label className="input-label">Description</label>
        <input
          className={`input ${errors.title ? 'input--error' : ''}`}
          placeholder="e.g. Groceries, Wi-Fi, Swiggy..."
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((prev) => ({ ...prev, title: null }));
          }}
          autoFocus
        />
        {errors.title && <p className="input-error">{errors.title}</p>}
      </div>

      <div className="form-group">
        <label className="input-label">Notes (optional)</label>
        <input
          className="input"
          placeholder="Optional details..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="form-group">
        <label className="input-label">Amount</label>
        <div style={{ position: 'relative' }}>
          <span
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--sage-gray)',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            ₹
          </span>
          <input
            className={`input ${errors.amount ? 'input--error' : ''}`}
            style={{ paddingLeft: 30 }}
            type="number"
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setErrors((prev) => ({ ...prev, amount: null }));
            }}
          />
        </div>
        {errors.amount && <p className="input-error">{errors.amount}</p>}
      </div>

      <div className="form-group">
        <label className="input-label">Paid by</label>
        <div className="expense-member-chips">
          {memberList.map((m) => {
            const mId = getMemberId(m);
            const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
            return (
              <button
                key={mId}
                type="button"
                className={`chip ${paidById === mId ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => setPaidById(mId)}
              >
                {isSelf ? 'You' : m.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="form-group">
        <label className="input-label">Split Method</label>
        <div className="expense-member-chips" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={`chip ${splitType === 'equal' ? 'chip--active' : 'chip--inactive'}`}
            onClick={() => {
              setSplitType('equal');
              setErrors((prev) => ({ ...prev, split: null }));
            }}
          >
            = Equally
          </button>
          <button
            type="button"
            className={`chip ${splitType === 'exact' || splitType === 'custom' ? 'chip--active' : 'chip--inactive'}`}
            onClick={() => {
              setSplitType('exact');
              setErrors((prev) => ({ ...prev, split: null }));
            }}
          >
            ₹ Exact Amounts
          </button>
          <button
            type="button"
            className={`chip ${splitType === 'percentage' ? 'chip--active' : 'chip--inactive'}`}
            onClick={() => {
              setSplitType('percentage');
              setErrors((prev) => ({ ...prev, split: null }));
              if (Object.keys(percentageShares).length === 0) splitPercentageEvenly();
            }}
          >
            % By Percentage
          </button>
          <button
            type="button"
            className={`chip ${splitType === 'shares' ? 'chip--active' : 'chip--inactive'}`}
            onClick={() => {
              setSplitType('shares');
              setErrors((prev) => ({ ...prev, split: null }));
            }}
          >
            ⚖ By Shares / Parts
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <Users size={12} style={{ color: 'var(--sage-gray)' }} />
          <span style={{ fontSize: 11, color: 'var(--sage-gray)' }}>Participants:</span>
          {memberList.map((m) => {
            const mId = getMemberId(m);
            const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
            return (
              <button
                key={mId}
                type="button"
                className={`chip ${participantIds.includes(mId) ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => toggleParticipant(mId)}
                style={{ fontSize: 11, padding: '3px 10px' }}
              >
                {isSelf ? 'You' : m.name}
              </button>
            );
          })}
        </div>

        {splitType === 'equal' && (
          <div style={{ padding: '8px 12px', background: 'var(--secondary)', borderRadius: 8, fontSize: 12, color: 'var(--sage-gray)', marginTop: 8 }}>
            Each participant pays <strong>{formatCurrency(parsedAmount / (participantIds.length || 1))}</strong> ({participantIds.length} {participantIds.length === 1 ? 'person' : 'people'})
          </div>
        )}

        {(splitType === 'exact' || splitType === 'custom') && (
          <div className="custom-split-table">
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>
              Enter exact amount for each flatmate:
            </span>
            {memberList
              .filter((m) => participantIds.includes(getMemberId(m)))
              .map((m) => {
                const mId = getMemberId(m);
                const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
                return (
                  <div key={mId} className="custom-split-row">
                    <Avatar name={m.name} size="xs" />
                    <span style={{ flex: 1, fontSize: 12, fontWeight: 500, color: 'var(--charcoal)' }}>
                      {isSelf ? 'You' : m.name}
                    </span>
                    <div style={{ position: 'relative', width: 110 }}>
                      <span
                        style={{
                          position: 'absolute',
                          left: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: 'var(--sage-gray)',
                          fontSize: 12,
                        }}
                      >
                        ₹
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="input"
                        style={{ paddingLeft: 24, paddingRight: 8, height: 32, fontSize: 12 }}
                        placeholder="0.00"
                        value={customShares[mId] || ''}
                        onChange={(e) => handleCustomShareChange(mId, e.target.value)}
                      />
                    </div>
                  </div>
                );
              })}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginTop: 4 }}>
              <span style={{ color: 'var(--sage-gray)' }}>Total allocated:</span>
              <span
                style={{
                  fontWeight: 700,
                  color:
                    Math.round(customTotal * 100) === Math.round(parsedAmount * 100)
                      ? 'var(--success)'
                      : 'var(--terracotta)',
                }}
              >
                ₹{customTotal.toFixed(2)} / ₹{parsedAmount.toFixed(2)}
              </span>
            </div>
          </div>
        )}

        {splitType === 'percentage' && (
          <div className="custom-split-table">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>
                Enter percentage share (%):
              </span>
              <button type="button" className="split-helper-btn" onClick={splitPercentageEvenly}>
                Split % evenly
              </button>
            </div>
            {memberList
              .filter((m) => participantIds.includes(getMemberId(m)))
              .map((m) => {
                const mId = getMemberId(m);
                const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
                const pct = parseFloat(percentageShares[mId]) || 0;
                const convertedRupees = (pct * parsedAmount) / 100;
                return (
                  <div key={mId} className="custom-split-row">
                    <Avatar name={m.name} size="xs" />
                    <span style={{ flex: 1, fontSize: 12, fontWeight: 500, color: 'var(--charcoal)' }}>
                      {isSelf ? 'You' : m.name}
                    </span>
                    <span className="split-preview-badge">{formatCurrency(convertedRupees)}</span>
                    <div style={{ position: 'relative', width: 85 }}>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        className="input"
                        style={{ paddingLeft: 10, paddingRight: 22, height: 32, fontSize: 12, textAlign: 'right' }}
                        placeholder="0"
                        value={percentageShares[mId] ?? ''}
                        onChange={(e) => handlePercentageChange(mId, e.target.value)}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          right: 8,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: 'var(--sage-gray)',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        %
                      </span>
                    </div>
                  </div>
                );
              })}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginTop: 4 }}>
              <span style={{ color: 'var(--sage-gray)' }}>Total percentage:</span>
              <span
                style={{
                  fontWeight: 700,
                  color: Math.abs(percentageTotal - 100) < 0.05 ? 'var(--success)' : 'var(--terracotta)',
                }}
              >
                {percentageTotal.toFixed(1)}% / 100%
              </span>
            </div>
          </div>
        )}

        {splitType === 'shares' && (
          <div className="custom-split-table">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>
                Enter share parts (e.g. 2 for double share):
              </span>
              <button type="button" className="split-helper-btn" onClick={resetSharesEvenly}>
                1 part each
              </button>
            </div>
            {memberList
              .filter((m) => participantIds.includes(getMemberId(m)))
              .map((m) => {
                const mId = getMemberId(m);
                const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
                const currentShares = ratioShares[mId] !== undefined ? ratioShares[mId] : 1;
                const convertedRupees = ratioTotal > 0 ? (currentShares * parsedAmount) / ratioTotal : 0;
                const pctOfTotal = ratioTotal > 0 ? ((currentShares / ratioTotal) * 100).toFixed(1) : 0;
                return (
                  <div key={mId} className="custom-split-row">
                    <Avatar name={m.name} size="xs" />
                    <span style={{ flex: 1, fontSize: 12, fontWeight: 500, color: 'var(--charcoal)' }}>
                      {isSelf ? 'You' : m.name}
                    </span>
                    <span className="split-preview-badge">
                      {formatCurrency(convertedRupees)} ({pctOfTotal}%)
                    </span>
                    <div className="split-stepper-wrap">
                      <button
                        type="button"
                        className="split-stepper-btn"
                        onClick={() => handleRatioStep(mId, -1)}
                        title="Decrease share"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min="1"
                        className="split-stepper-input"
                        value={currentShares}
                        onChange={(e) => handleRatioChange(mId, e.target.value)}
                      />
                      <button
                        type="button"
                        className="split-stepper-btn"
                        onClick={() => handleRatioStep(mId, 1)}
                        title="Increase share"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginTop: 4 }}>
              <span style={{ color: 'var(--sage-gray)' }}>Total parts:</span>
              <span style={{ fontWeight: 700, color: 'var(--forest)' }}>
                {ratioTotal} {ratioTotal === 1 ? 'part' : 'parts'}
              </span>
            </div>
          </div>
        )}

        {errors.split && <p className="input-error">{errors.split}</p>}
        {errors.participants && <p className="input-error">{errors.participants}</p>}
      </div>

      <button
        className="btn btn--primary"
        style={{ width: '100%', padding: '12px', marginTop: 10 }}
        onClick={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (expenseToEdit ? 'Saving...' : 'Adding...') : expenseToEdit ? 'Save changes' : 'Add expense'}
      </button>
    </Modal>
  );
}

// ─── RECURRING EXPENSES MODAL ───────────────────────────────
function RecurringExpensesModal({ isOpen, onClose }) {
  const { members, recurringExpenses, addRecurringExpense, toggleRecurringExpense, triggerRecurringExpense, deleteRecurringExpense } = useHousehold();
  const { user } = useAuth();
  const toast = useToast();

  const currentUserId = (user?.id || user?._id || '').toString();
  const memberList = members && members.length > 0 ? members : [];

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('monthly');
  const [submitting, setSubmitting] = useState(false);

  async function handleAddRecurring(e) {
    e.preventDefault();
    const parsed = parseFloat(amount);
    if (!title.trim() || !parsed || parsed <= 0) {
      toast.error('Enter valid title and amount');
      return;
    }
    setSubmitting(true);
    try {
      await addRecurringExpense({
        title: title.trim(),
        amount: parsed,
        frequency,
        payerId: currentUserId || undefined,
        participantIds: memberList.map((m) => m.id || m._id),
      });
      setTitle('');
      setAmount('');
      toast.success('Recurring expense scheduled');
    } catch (err) {
      toast.error(err.message || 'Failed to schedule recurring expense');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrigger(id) {
    try {
      await triggerRecurringExpense(id);
      toast.success('Recurring expense logged to ledger');
    } catch (err) {
      toast.error(err.message || 'Failed to log recurring expense');
    }
  }

  async function handleToggle(id) {
    try {
      await toggleRecurringExpense(id);
    } catch (err) {
      toast.error(err.message || 'Failed to update schedule');
    }
  }

  async function handleDelete(id) {
    try {
      await deleteRecurringExpense(id);
      toast.success('Recurring expense deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Recurring expenses">
      <form onSubmit={handleAddRecurring} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 8 }}>
          <input
            className="input"
            placeholder="e.g. Maid, Fiber Wi-Fi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className="input"
            type="number"
            step="0.01"
            placeholder="₹ Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {['weekly', 'monthly', 'yearly'].map((freq) => (
              <button
                key={freq}
                type="button"
                className={`chip ${frequency === freq ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => setFrequency(freq)}
                style={{ fontSize: 11, textTransform: 'capitalize' }}
              >
                {freq}
              </button>
            ))}
          </div>
          <button type="submit" className="btn btn--primary btn--sm" disabled={submitting}>
            <Plus size={13} /> {submitting ? 'Saving...' : 'Schedule'}
          </button>
        </div>
      </form>

      {recurringExpenses.length === 0 ? (
        <p style={{ fontSize: 12.5, color: 'var(--sage-gray)', textAlign: 'center', padding: '18px 0' }}>
          No recurring expenses scheduled yet.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {recurringExpenses.map((rec) => (
            <div key={rec.id} className="settlement-history-item" style={{ opacity: rec.enabled ? 1 : 0.6 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--charcoal)' }}>{rec.title}</p>
                <p style={{ fontSize: 11, color: 'var(--sage-gray)' }}>
                  {formatCurrency(rec.amount)} · {rec.frequency} · Next:{' '}
                  {rec.nextDueDate ? new Date(rec.nextDueDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) : 'Soon'}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  style={{ fontSize: 11, padding: '4px 8px' }}
                  onClick={() => handleTrigger(rec.id)}
                  title="Log this recurring expense now"
                >
                  Log now
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  style={{ padding: 4 }}
                  onClick={() => handleToggle(rec.id)}
                  title={rec.enabled ? 'Pause' : 'Resume'}
                >
                  {rec.enabled ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  style={{ padding: 4 }}
                  onClick={() => handleDelete(rec.id)}
                  title="Delete recurring expense"
                >
                  <Trash2 size={13} style={{ color: 'var(--danger)' }} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// ─── SETTLE CONFIRMATION MODAL ──────────────────────────────
function SettleModal({ isOpen, onClose, debt, onConfirm }) {
  const maxAmount = debt?.amount || 0;
  const [payAmount, setPayAmount] = useState(maxAmount ? String(maxAmount) : '');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && debt) {
      setPayAmount(String(debt.amount));
      setPaymentMethod('UPI');
      setNote('');
      setError('');
    }
  }, [isOpen, debt]);

  if (!debt) return null;

  const parsedAmount = parseFloat(payAmount);

  function handleQuickFull() {
    setPayAmount(String(maxAmount));
    setError('');
  }

  async function handleConfirm() {
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid payment amount');
      return;
    }
    if (Math.round(parsedAmount * 100) > Math.round(maxAmount * 100)) {
      setError(`Amount cannot exceed outstanding debt of ₹${maxAmount}`);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm({
        toId: debt.user?.id || debt.user?._id || debt.user,
        amount: parsedAmount,
        amountPaise: Math.round(parsedAmount * 100),
        paymentMethod,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Settlement failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Settle with ${debt.user?.name || 'Roommate'}`}>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <Avatar name={debt.user?.name} size="lg" style={{ margin: '0 auto 8px' }} />
        <p style={{ fontSize: 13, color: 'var(--sage-gray)' }}>Outstanding debt</p>
        <p style={{ fontSize: 24, fontWeight: 800, color: 'var(--terracotta)' }}>
          {formatCurrency(maxAmount)}
        </p>
      </div>

      <div className="form-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <label className="input-label" style={{ margin: 0 }}>Amount to pay</label>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleQuickFull}
            style={{ fontSize: 11, padding: '2px 8px', color: 'var(--forest)' }}
          >
            Settle full amount
          </button>
        </div>
        <div style={{ position: 'relative' }}>
          <span
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--sage-gray)',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            ₹
          </span>
          <input
            className={`input ${error ? 'input--error' : ''}`}
            style={{ paddingLeft: 30 }}
            type="number"
            step="0.01"
            max={maxAmount}
            placeholder="0.00"
            value={payAmount}
            onChange={(e) => {
              setPayAmount(e.target.value);
              setError('');
            }}
          />
        </div>
        {error && <p className="input-error">{error}</p>}
      </div>

      <div className="form-group">
        <label className="input-label">Payment method</label>
        <div className="expense-member-chips">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method}
              type="button"
              className={`chip ${paymentMethod === method ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setPaymentMethod(method)}
            >
              {method}
            </button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label className="input-label">Optional note</label>
        <input
          className="input"
          placeholder="e.g. Cleared via GPay / PhonePe"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
        <button className="btn btn--secondary" style={{ flex: 1 }} onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button className="btn btn--primary" style={{ flex: 1.5 }} onClick={handleConfirm} disabled={submitting}>
          {submitting ? 'Recording...' : `Confirm ₹${parsedAmount || 0}`}
        </button>
      </div>
    </Modal>
  );
}

// ─── SMART SETTLEMENT PLAN MODAL ────────────────────────────
function SmartSettlePlanModal({ isOpen, onClose, plan, onConfirmPlan }) {
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPaymentMethod('UPI');
    }
  }, [isOpen]);

  if (!plan || !plan.transactions) return null;

  async function handleConfirm() {
    setSubmitting(true);
    try {
      await onConfirmPlan(plan.transactions, paymentMethod);
      onClose();
    } catch {
      // handled by caller
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Smart Settlement Plan">
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 13, color: 'var(--sage-gray)', lineHeight: 1.4 }}>
          This calculated plan minimizes circular payments and clears all household balances using the fewest transactions.
        </p>
      </div>

      <div className="smart-settle-plan-box" style={{ marginBottom: 16 }}>
        <div className="smart-settle-plan-header">
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--charcoal)' }}>Proposed Transactions</span>
          <span className="smart-settle-badge">
            {plan.transactions.length} payment{plan.transactions.length === 1 ? '' : 's'} total
          </span>
        </div>

        {plan.transactions.map((tx, idx) => (
          <div key={idx} className="smart-settle-tx-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 600, color: 'var(--charcoal)' }}>{tx.from?.name}</span>
              <ArrowRight size={12} style={{ color: 'var(--sage-gray)' }} />
              <span style={{ fontWeight: 600, color: 'var(--charcoal)' }}>{tx.to?.name}</span>
            </div>
            <span style={{ fontWeight: 700, color: 'var(--forest)' }}>{formatCurrency(tx.amount)}</span>
          </div>
        ))}
      </div>

      <div className="form-group">
        <label className="input-label">Payment method for these settlements</label>
        <div className="expense-member-chips">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method}
              type="button"
              className={`chip ${paymentMethod === method ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setPaymentMethod(method)}
            >
              {method}
            </button>
          ))}
        </div>
      </div>

      <p style={{ fontSize: 11, color: 'var(--sage-gray)', marginBottom: 16 }}>
        Note: Recording this plan updates Dwellio's ledger. No automated bank or UPI transfer will take place.
      </p>

      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn--secondary" style={{ flex: 1 }} onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button className="btn btn--primary" style={{ flex: 1.5 }} onClick={handleConfirm} disabled={submitting}>
          {submitting ? 'Confirming...' : 'Confirm plan'}
        </button>
      </div>
    </Modal>
  );
}

// ─── BALANCE & SETTLEMENT WINDOW (MODAL) ────────────────────
function BalanceModal({
  isOpen,
  onClose,
  balances,
  settlements,
  settlementPlan,
  onSettleClick,
  onToggleSmart,
  onOpenPlanModal,
  onDeleteSettlement,
}) {
  const [tab, setTab] = useState('balances');
  const netBalance = balances?.netBalance || 0;

  const youOweList = balances?.youOweList || [];
  const owedToYouList = balances?.owedToYouList || [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Your balances">
      <div className="balance-modal-tabs">
        <button
          className={`balance-modal-tab ${tab === 'balances' ? 'balance-modal-tab--active' : ''}`}
          onClick={() => setTab('balances')}
        >
          Active balances
        </button>
        <button
          className={`balance-modal-tab ${tab === 'history' ? 'balance-modal-tab--active' : ''}`}
          onClick={() => setTab('history')}
        >
          Settlement history ({settlements?.length || 0})
        </button>
      </div>

      {tab === 'balances' ? (
        <div>
          <div className="balance-net-banner">
            <div className="balance-net-banner__left">
              <span className="balance-net-banner__label">Net balance</span>
              <span className="balance-net-banner__sub">
                {netBalance > 0
                  ? `You are owed ${formatCurrency(netBalance)} overall`
                  : netBalance < 0
                  ? `You owe ${formatCurrency(Math.abs(netBalance))} overall`
                  : 'All debts balanced evenly'}
              </span>
            </div>
            <span
              className={`balance-net-banner__amount ${
                netBalance > 0
                  ? 'balance-net-banner__amount--pos'
                  : netBalance < 0
                  ? 'balance-net-banner__amount--neg'
                  : 'balance-net-banner__amount--zero'
              }`}
            >
              {netBalance > 0
                ? `+${formatCurrency(netBalance)}`
                : netBalance < 0
                ? `-${formatCurrency(netBalance)}`
                : formatCurrency(0)}
            </span>
          </div>

          <div className="balance-section-title">You owe</div>
          {youOweList.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--sage-gray)', padding: '6px 0' }}>
              You don't owe any flatmates right now. 🎉
            </p>
          ) : (
            youOweList.map((debt) => (
              <div key={debt.user?.id || debt.user?.name} className="debt-row">
                <Avatar name={debt.user?.name} size="sm" />
                <div className="debt-row__info">
                  <p className="debt-row__name">{debt.user?.name}</p>
                  <p className="debt-row__desc">You owe {formatCurrency(debt.amount)}</p>
                </div>
                <button
                  className="btn btn--secondary btn--sm"
                  onClick={() => onSettleClick(debt)}
                  style={{ fontWeight: 600, fontSize: 12 }}
                >
                  Settle {formatCurrency(debt.amount)}
                </button>
              </div>
            ))
          )}

          <div className="balance-section-title">Owed to you</div>
          {owedToYouList.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--sage-gray)', padding: '6px 0' }}>
              No flatmates owe you money right now.
            </p>
          ) : (
            owedToYouList.map((credit) => (
              <div key={credit.user?.id || credit.user?.name} className="debt-row">
                <Avatar name={credit.user?.name} size="sm" />
                <div className="debt-row__info">
                  <p className="debt-row__name">{credit.user?.name}</p>
                  <p className="debt-row__desc">{credit.user?.name} owes you</p>
                </div>
                <span className="debt-row__amount debt-row__amount--owed">
                  {formatCurrency(credit.amount)}
                </span>
              </div>
            ))
          )}

          <div className="smart-settle-card">
            <div className="smart-settle-card__header">
              <span className="smart-settle-card__title">
                <Sparkles size={14} style={{ color: 'var(--forest)' }} /> Smart Settlement
              </span>
              <button
                className={`toggle ${balances?.smartSettlementEnabled ? 'toggle--on' : 'toggle--off'}`}
                onClick={onToggleSmart}
                role="switch"
                aria-checked={balances?.smartSettlementEnabled}
                aria-label="Toggle Smart Settlement"
              >
                <div className="toggle__knob" />
              </button>
            </div>
            <p className="smart-settle-card__sub">
              Automatically simplify household debt chains so fewer payments are needed. Original expenses are never altered.
            </p>

            {balances?.smartSettlementEnabled && (
              <div className="smart-settle-plan-box">
                <div className="smart-settle-plan-header">
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--charcoal)' }}>
                    {settlementPlan?.paymentsSaved > 0
                      ? `✨ Reduces ${settlementPlan.originalTransactionsCount} payments down to ${settlementPlan.optimizedTransactionsCount}`
                      : 'Debts already in optimal state'}
                  </span>
                  {settlementPlan?.paymentsSaved > 0 && (
                    <span className="smart-settle-badge">
                      Saves {settlementPlan.paymentsSaved} payment{settlementPlan.paymentsSaved === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                {settlementPlan?.transactions && settlementPlan.transactions.length > 0 ? (
                  <>
                    {settlementPlan.transactions.slice(0, 3).map((tx, idx) => (
                      <div key={idx} className="smart-settle-tx-row">
                        <span style={{ color: 'var(--charcoal)' }}>
                          {tx.from?.name} → {tx.to?.name}
                        </span>
                        <span style={{ fontWeight: 700, color: 'var(--forest)' }}>
                          {formatCurrency(tx.amount)}
                        </span>
                      </div>
                    ))}
                    {settlementPlan.transactions.length > 3 && (
                      <p style={{ fontSize: 10.5, color: 'var(--sage-gray)', marginTop: 4 }}>
                        +{settlementPlan.transactions.length - 3} more transactions in plan
                      </p>
                    )}
                    <button
                      className="btn btn--primary btn--sm"
                      style={{ width: '100%', marginTop: 8 }}
                      onClick={onOpenPlanModal}
                    >
                      View & settle plan
                    </button>
                  </>
                ) : (
                  <p style={{ fontSize: 11, color: 'var(--sage-gray)' }}>
                    No outstanding household debt to simplify.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div>
          {settlements.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--sage-gray)', textAlign: 'center', padding: '24px 0' }}>
              No settlements recorded yet.
            </p>
          ) : (
            settlements.map((st) => (
              <div key={st.id} className="settlement-history-item">
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--charcoal)' }}>
                    {st.from?.name || 'Someone'} paid {st.to?.name || 'Someone'}
                  </p>
                  <p style={{ fontSize: 11, color: 'var(--sage-gray)', marginTop: 2 }}>
                    {st.date || 'Recent'}
                    {st.time ? ` · ${st.time}` : ''}
                    {st.note ? ` · "${st.note}"` : ''}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="settlement-history-method">{st.paymentMethod || 'UPI'}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--success)' }}>
                    {formatCurrency(st.amount)}
                  </span>
                  <button
                    className="btn btn--ghost btn--sm"
                    style={{ padding: 4 }}
                    onClick={() => onDeleteSettlement(st.id)}
                    title="Delete settlement"
                  >
                    <Trash2 size={12} style={{ color: 'var(--sage-gray)' }} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </Modal>
  );
}

// ─── EXPENSE DETAIL MODAL ───────────────────────────────────
function ExpenseDetailModal({
  isOpen,
  onClose,
  expense,
  currentUserId,
  currentUserName,
  canModify,
  onEdit,
  onDelete,
}) {
  if (!expense) return null;

  const isPayer =
    (currentUserId && expense.payerId?.toString() === currentUserId) ||
    expense.payer === currentUserName;
  const shares = expense.shares || [];

  let mySharePaise = 0;
  shares.forEach((s) => {
    const isMe = (currentUserId && s.userId?.toString() === currentUserId) || s.user === currentUserName;
    if (isMe) {
      mySharePaise = s.amountPaise;
    }
  });

  if (shares.length === 0 && expense.participants) {
    const pCount = expense.participants.length || 1;
    const pIds = (expense.participantIds || []).map((id) => id.toString());
    if ((currentUserId && pIds.includes(currentUserId)) || expense.participants.includes(currentUserName)) {
      mySharePaise = Math.round((expense.amount * 100) / pCount);
    }
  }

  const totalPaise = expense.amountPaise || Math.round((expense.amount || 0) * 100);
  const myShare = mySharePaise / 100;
  const othersShare = Math.max(0, totalPaise - mySharePaise) / 100;

  const dateStr =
    expense.date ||
    (expense.createdAt
      ? new Date(expense.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'Recent');
  const timeStr =
    expense.time ||
    (expense.createdAt
      ? new Date(expense.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
      : '');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Expense Details" size="md">
      <div className="expense-detail">
        <div className="expense-detail__hero">
          <h3 className="expense-detail__title">{expense.title}</h3>
          {expense.description && <p className="expense-detail__desc">{expense.description}</p>}
          <div className="expense-detail__amount">{formatCurrency(expense.amount)}</div>
          <div className="expense-detail__badge">
            <CheckCircle2 size={13} />
            <span>{expense.settled ? 'Settled Up' : 'Active in Ledger'}</span>
          </div>
        </div>

        {isPayer ? (
          <div className="expense-detail__callout expense-detail__callout--owed">
            <strong>You paid for this expense.</strong> Flatmates owe you{' '}
            <strong>{formatCurrency(othersShare)}</strong>.
          </div>
        ) : myShare > 0 ? (
          <div className="expense-detail__callout expense-detail__callout--owe">
            <strong>Your share is {formatCurrency(myShare)}.</strong> You owe{' '}
            <strong>{expense.payer}</strong> for this expense.
          </div>
        ) : (
          <div className="expense-detail__callout expense-detail__callout--neutral">
            You were not included in the split for this expense.
          </div>
        )}

        <div className="expense-detail__grid">
          <div className="expense-detail__info-card">
            <div className="expense-detail__info-label">Paid By</div>
            <div className="expense-detail__info-val">
              <Avatar name={expense.payer} size="sm" />
              <span>{isPayer ? 'You' : expense.payer}</span>
            </div>
          </div>

          <div className="expense-detail__info-card">
            <div className="expense-detail__info-label">Date & Time</div>
            <div className="expense-detail__info-val">
              <Clock size={15} style={{ color: 'var(--sage-gray)' }} />
              <span style={{ fontSize: 12.5 }}>
                {dateStr}
                {timeStr ? ` · ${timeStr}` : ''}
              </span>
            </div>
          </div>

          <div className="expense-detail__info-card">
            <div className="expense-detail__info-label">Split Method</div>
            <div className="expense-detail__info-val">
              <Users size={15} style={{ color: 'var(--sage-gray)' }} />
              <span>
                {expense.splitType === 'equal'
                  ? 'Equally'
                  : expense.splitType === 'percentage'
                  ? 'By Percentage'
                  : expense.splitType === 'shares'
                  ? 'By Shares'
                  : 'Exact Amounts'}{' '}
                ({shares.length || expense.participants?.length || 0})
              </span>
            </div>
          </div>

          <div className="expense-detail__info-card">
            <div className="expense-detail__info-label">Added By</div>
            <div className="expense-detail__info-val">
              <span style={{ fontSize: 13, color: 'var(--charcoal)' }}>
                {expense.createdBy || expense.payer || 'Flatmate'}
              </span>
            </div>
          </div>
        </div>

        <div>
          <div className="expense-detail__section-title">
            Participant Shares ({shares.length > 0 ? shares.length : expense.participants?.length || 0})
          </div>
          <div className="expense-detail__shares-list">
            {shares.length > 0
              ? shares.map((s, idx) => {
                  const isSharePayer =
                    (expense.payerId && s.userId?.toString() === expense.payerId.toString()) ||
                    s.user === expense.payer;
                  const isYou =
                    (currentUserId && s.userId?.toString() === currentUserId) || s.user === currentUserName;
                  const pct = expense.amount > 0 ? ((s.amount / expense.amount) * 100).toFixed(1) : 0;
                  return (
                    <div key={idx} className="expense-detail__share-row">
                      <div className="expense-detail__share-left">
                        <Avatar name={s.user} size="sm" />
                        <div className="expense-detail__share-name-wrap">
                          <span className="expense-detail__share-name">
                            {isYou ? 'You' : s.user}{' '}
                            {isSharePayer && (
                              <span style={{ fontSize: 10.5, color: 'var(--forest)', fontWeight: 600 }}>(Payer)</span>
                            )}
                          </span>
                          <span className="expense-detail__share-role">
                            {isSharePayer
                              ? `Paid ${formatCurrency(expense.amount)} · Net gets ${formatCurrency(expense.amount - s.amount)}`
                              : `Owes ${isPayer ? 'you' : expense.payer} ${formatCurrency(s.amount)}`}
                          </span>
                        </div>
                      </div>
                      <div className="expense-detail__share-right">
                        <div className="expense-detail__share-amount">{formatCurrency(s.amount)}</div>
                        <span style={{ fontSize: 10.5, color: 'var(--sage-gray)' }}>{pct}%</span>
                      </div>
                    </div>
                  );
                })
              : (expense.participants || []).map((p, idx) => {
                  const pName = typeof p === 'object' ? p.name : p;
                  const isSharePayer = pName === expense.payer;
                  const pCount = expense.participants.length || 1;
                  const calculatedShare = expense.amount / pCount;
                  return (
                    <div key={idx} className="expense-detail__share-row">
                      <div className="expense-detail__share-left">
                        <Avatar name={pName} size="sm" />
                        <div className="expense-detail__share-name-wrap">
                          <span className="expense-detail__share-name">
                            {pName === currentUserName ? 'You' : pName}{' '}
                            {isSharePayer && (
                              <span style={{ fontSize: 10.5, color: 'var(--forest)', fontWeight: 600 }}>(Payer)</span>
                            )}
                          </span>
                          <span className="expense-detail__share-role">
                            {isSharePayer ? 'Payer' : `Owes ${expense.payer}`}
                          </span>
                        </div>
                      </div>
                      <div className="expense-detail__share-right">
                        <div className="expense-detail__share-amount">{formatCurrency(calculatedShare)}</div>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>

        <div className="expense-detail__actions">
          {canModify ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => {
                  onClose();
                  onEdit(expense);
                }}
              >
                <Edit3 size={14} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  onClose();
                  onDelete(expense.id);
                }}
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
            </div>
          ) : (
            <span style={{ fontSize: 11, color: 'var(--sage-gray)' }}>
              Only payer, creator, or admin can edit
            </span>
          )}

          <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ─── MAIN EXPENSES PAGE ─────────────────────────────────────
export default function Expenses() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    expenses,
    recurringExpenses,
    settlements,
    balances,
    settlementPlan,
    hasHousehold,
    loading,
    addExpense,
    updateExpense,
    deleteExpense,
    recordSettlement,
    deleteSettlement,
    toggleSmartSettlement,
    confirmSmartSettlementPlan,
  } = useHousehold();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [showBalanceModal, setShowBalanceModal] = useState(false);
  const [activeSettleDebt, setActiveSettleDebt] = useState(null);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [confirmDeleteExpense, setConfirmDeleteExpense] = useState(null);
  const [confirmDeleteSettlement, setConfirmDeleteSettlement] = useState(null);
  const [viewingExpense, setViewingExpense] = useState(null);

  const currentUserName = user?.name || 'You';
  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';

  const canModifyExpense = (expense) => {
    if (isAdmin) return true;
    if (currentUserId && expense.createdById?.toString() === currentUserId) return true;
    if (currentUserId && expense.payerId?.toString() === currentUserId) return true;
    return false;
  };

  const totalOwed = balances?.youOwe ?? 0;
  const totalOwedToYou = balances?.owedToYou ?? 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (expenses || []).filter((e) => {
      if (!q) return true;
      return (
        e.title?.toLowerCase().includes(q) ||
        e.description?.toLowerCase().includes(q) ||
        e.payer?.toLowerCase().includes(q)
      );
    });
  }, [expenses, search]);

  async function handleSaveExpense(expenseData) {
    try {
      if (expenseData.id) {
        await updateExpense(expenseData);
        toast.success('Expense updated');
      } else {
        await addExpense(expenseData);
        toast.success('Expense added to ledger');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save expense');
      throw err;
    }
  }

  async function handleDeleteExpense() {
    if (!confirmDeleteExpense) return;
    try {
      await deleteExpense(confirmDeleteExpense);
      setConfirmDeleteExpense(null);
      toast.success('Expense deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete expense');
    }
  }

  async function handleRecordSettlement(settlementData) {
    try {
      await recordSettlement(settlementData);
      toast.success('Settlement recorded');
    } catch (err) {
      toast.error(err.message || 'Failed to record settlement');
      throw err;
    }
  }

  async function handleDeleteSettlement() {
    if (!confirmDeleteSettlement) return;
    try {
      await deleteSettlement(confirmDeleteSettlement);
      setConfirmDeleteSettlement(null);
      toast.success('Settlement deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete settlement');
    }
  }

  async function handleToggleSmart() {
    try {
      const res = await toggleSmartSettlement(!balances?.smartSettlementEnabled);
      toast.success(`Smart Settlement ${res.smartSettlementEnabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      toast.error(err.message || 'Failed to toggle Smart Settlement');
    }
  }

  async function handleConfirmSmartPlan(transactions, paymentMethod) {
    try {
      await confirmSmartSettlementPlan(transactions, paymentMethod);
      toast.success('Smart settlement plan confirmed & recorded');
    } catch (err) {
      toast.error(err.message || 'Failed to confirm settlement plan');
      throw err;
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className="page">
        <EmptyState
          icon="🏠"
          title="Join or create a household first"
          description="Expenses and settlements are scoped to your shared household."
          action="Go to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <div className="page-header">
          <div>
            <h1 className="page-header__title">Expenses</h1>
            <p className="page-header__sub">Household money ledger</p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="btn btn--secondary"
              onClick={() => setShowRecurringModal(true)}
              title="Manage recurring expenses"
            >
              <Repeat size={14} />
              <span>Recurring{recurringExpenses.length > 0 ? ` (${recurringExpenses.length})` : ''}</span>
            </button>
            <button className="btn btn--primary" onClick={() => setShowAdd(true)}>
              <Plus size={14} /> Add
            </button>
          </div>
        </div>

        <div className="expenses-summary" title="Click to view full balance details & settle debts">
          <div className="expenses-summary__card" onClick={() => setShowBalanceModal(true)}>
            <div className="expenses-summary__click-hint">
              <p className="expenses-summary__label">You owe</p>
              <ChevronRight size={13} style={{ color: 'var(--sage-gray)' }} />
            </div>
            <p className="expenses-summary__amount expenses-summary__amount--owe">
              {formatCurrency(totalOwed)}
            </p>
            <p className="expenses-summary__sub">to flatmates · tap to settle</p>
          </div>

          <div className="expenses-summary__card" onClick={() => setShowBalanceModal(true)}>
            <div className="expenses-summary__click-hint">
              <p className="expenses-summary__label">You're owed</p>
              <ChevronRight size={13} style={{ color: 'var(--sage-gray)' }} />
            </div>
            <p className="expenses-summary__amount expenses-summary__amount--owed">
              {formatCurrency(totalOwedToYou)}
            </p>
            <p className="expenses-summary__sub">from flatmates · tap to view</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--sage-gray)',
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search expenses or payer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <AnimatePresence mode="popLayout">
          {filtered.length === 0 ? (
            <EmptyState
              icon="💰"
              title="No expenses found"
              description="Add your first shared expense to start tracking household splits."
              action="Add expense"
              onAction={() => setShowAdd(true)}
            />
          ) : (
            filtered.map((expense) => {
              const isPayer =
                (currentUserId && expense.payerId?.toString() === currentUserId) ||
                expense.payer === currentUserName;
              const shares = expense.shares || [];

              let mySharePaise = 0;
              shares.forEach((s) => {
                const isMe =
                  (currentUserId && s.userId?.toString() === currentUserId) || s.user === currentUserName;
                if (isMe) {
                  mySharePaise = s.amountPaise;
                }
              });

              if (shares.length === 0 && expense.participants) {
                const pCount = expense.participants.length || 1;
                const pIds = (expense.participantIds || []).map((id) => id.toString());
                if ((currentUserId && pIds.includes(currentUserId)) || expense.participants.includes(currentUserName)) {
                  mySharePaise = Math.round((expense.amount * 100) / pCount);
                }
              }

              const totalPaise = expense.amountPaise || Math.round((expense.amount || 0) * 100);
              const myShare = mySharePaise / 100;
              const othersShare = Math.max(0, totalPaise - mySharePaise) / 100;
              const modifiable = canModifyExpense(expense);

              return (
                <motion.div
                  key={expense.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="card expense-card"
                  onClick={() => setViewingExpense(expense)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setViewingExpense(expense);
                    }
                  }}
                >
                  <div className="expense-card__main">
                    <Avatar name={expense.payer} size="sm" />
                    <div className="expense-card__info">
                      <div className="expense-card__title-row">
                        <span className="expense-card__title">{expense.title}</span>
                      </div>
                      <p className="expense-card__meta">
                        Paid by {isPayer ? 'You' : expense.payer} · {expense.date || 'Recent'}
                        {expense.time ? ` · ${expense.time}` : ''}
                      </p>
                    </div>

                    <div className="expense-card__right" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ textAlign: 'right' }}>
                        <p className="expense-card__total">{formatCurrency(expense.amount)}</p>
                        {isPayer ? (
                          <p className="expense-card__involvement expense-card__involvement--owed">
                            +you get {formatCurrency(othersShare)}
                          </p>
                        ) : myShare > 0 ? (
                          <p className="expense-card__involvement expense-card__involvement--owe">
                            -your share {formatCurrency(myShare)}
                          </p>
                        ) : (
                          <p className="expense-card__involvement expense-card__involvement--none">
                            not involved
                          </p>
                        )}
                      </div>
                      <ChevronRight size={16} style={{ color: 'var(--sage-gray)', opacity: 0.6, flexShrink: 0 }} />
                    </div>
                  </div>

                  <div className="expense-card__shares-drawer">
                    <div className="expense-card__shares-list">
                      <span style={{ fontSize: 11, color: 'var(--sage-gray)' }}>Participants:</span>
                      {shares.length > 0
                        ? shares.map((s, idx) => {
                            const isMe =
                              (currentUserId && s.userId?.toString() === currentUserId) ||
                              s.user === currentUserName;
                            return (
                              <span key={idx} className="expense-card__share-tag">
                                {isMe ? 'You' : s.user} · {formatCurrency(s.amount)}
                              </span>
                            );
                          })
                        : (expense.participants || []).map((p, idx) => (
                            <span key={idx} className="expense-card__share-tag">
                              {p === currentUserName ? 'You' : p}
                            </span>
                          ))}
                    </div>

                    {modifiable && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingExpense(expense);
                          }}
                          title="Edit expense"
                          style={{ padding: 4 }}
                        >
                          <Edit3 size={13} style={{ color: 'var(--sage-gray)' }} />
                        </button>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteExpense(expense.id);
                          }}
                          title="Delete expense"
                          style={{ padding: 4 }}
                        >
                          <Trash2 size={13} style={{ color: 'var(--sage-gray)' }} />
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </motion.div>

      <ExpenseDetailModal
        isOpen={!!viewingExpense}
        onClose={() => setViewingExpense(null)}
        expense={viewingExpense}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        canModify={viewingExpense ? canModifyExpense(viewingExpense) : false}
        onEdit={(exp) => setEditingExpense(exp)}
        onDelete={(id) => setConfirmDeleteExpense(id)}
      />

      <ExpenseFormModal
        isOpen={showAdd || !!editingExpense}
        onClose={() => {
          setShowAdd(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        expenseToEdit={editingExpense}
      />

      <RecurringExpensesModal
        isOpen={showRecurringModal}
        onClose={() => setShowRecurringModal(false)}
      />

      <BalanceModal
        isOpen={showBalanceModal}
        onClose={() => setShowBalanceModal(false)}
        balances={balances}
        settlements={settlements}
        settlementPlan={settlementPlan}
        onSettleClick={(debt) => setActiveSettleDebt(debt)}
        onToggleSmart={handleToggleSmart}
        onOpenPlanModal={() => setShowPlanModal(true)}
        onDeleteSettlement={(stId) => setConfirmDeleteSettlement(stId)}
      />

      <SettleModal
        isOpen={!!activeSettleDebt}
        onClose={() => setActiveSettleDebt(null)}
        debt={activeSettleDebt}
        onConfirm={handleRecordSettlement}
      />

      <SmartSettlePlanModal
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        plan={settlementPlan}
        onConfirmPlan={handleConfirmSmartPlan}
      />

      <ConfirmDialog
        isOpen={!!confirmDeleteExpense}
        onClose={() => setConfirmDeleteExpense(null)}
        onConfirm={handleDeleteExpense}
        title="Delete expense?"
        message="This will remove this expense from the active household ledger and recalculate balances."
        confirmText="Delete"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={!!confirmDeleteSettlement}
        onClose={() => setConfirmDeleteSettlement(null)}
        onConfirm={handleDeleteSettlement}
        title="Delete settlement?"
        message="This will revert this settlement payment and restore the outstanding balance."
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
