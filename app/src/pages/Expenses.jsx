import { useState, useMemo, useEffect, useCallback } from 'react';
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
  BarChart3,
  Image as ImageIcon,
  ExternalLink,
  Download,
  AlertTriangle,
  MessageSquare,
  SlidersHorizontal,
  HelpCircle,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { CategoryBadge } from '../components/expenses/CategoryMeta';
import { getCategoryColor, renderCategoryIcon } from '../components/expenses/categoryUtils';
import ExpenseCommentsSection from '../components/expenses/ExpenseCommentsSection';
import BalanceExplainModal from '../components/expenses/BalanceExplainModal';
import { formatCurrency } from '../utils/formatCurrency';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_COLORS } from '../utils/constants';
import { exportRowsToCsv, readImageFileAsCompressedDataUrl, getLocalDateStr } from '../utils/helpers';
import { ui } from '../utils/styles';

function getMonthRange(monthOffset = 0) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + monthOffset;
  const start = new Date(y, m, 1);
  const end = new Date(y, m + 1, 0);
  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: fmt(start), to: fmt(end) };
}

const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer', 'Other'];

const DEFAULT_CATEGORY_SKIP_AWAY = {
  Rent: false,
  Groceries: true,
  Utilities: false,
  Internet: false,
  Food: true,
  Household: false,
  Transport: false,
  Other: false,
};

// ─── ADD / EDIT EXPENSE MODAL ───────────────────────────────
function ExpenseFormModal({ isOpen, onClose, onSave, expenseToEdit = null }) {
  const { household, members, awayPeriods } = useHousehold();
  const { user } = useAuth();
  const toast = useToast();

  const currentUserName = user?.name || 'You';
  const currentUserId = (user?.id || user?._id || '').toString();
  const memberList = useMemo(
    () =>
      members && members.length > 0
        ? members
        : [{ id: currentUserId || 'self', name: currentUserName }],
    [members, currentUserId, currentUserName]
  );

  const getMemberId = (m) => (m.id || m._id || m.name).toString();
  const allMemberIds = memberList.map(getMemberId);
  const categorySkipAway = household?.categorySkipAway || DEFAULT_CATEGORY_SKIP_AWAY;

  const initialExactShares = () => {
    if (!expenseToEdit) return {};
    const exactMap = {};
    (expenseToEdit.shares || []).forEach((s) => {
      const uid = (s.userId || s.user).toString();
      exactMap[uid] = String(s.amount ?? (s.amountPaise || 0) / 100);
    });
    return exactMap;
  };

  const initialPctShares = () => {
    if (!expenseToEdit) return {};
    const pctMap = {};
    const totalAmt = Number(expenseToEdit.amount) || 0;
    (expenseToEdit.shares || []).forEach((s) => {
      const uid = (s.userId || s.user).toString();
      if (totalAmt > 0) {
        pctMap[uid] = +((((s.amount ?? (s.amountPaise || 0) / 100) / totalAmt) * 100).toFixed(2));
      }
    });
    return pctMap;
  };

  const [title, setTitle] = useState(expenseToEdit?.title || '');
  const [description, setDescription] = useState(expenseToEdit?.description || '');
  const [category, setCategory] = useState(expenseToEdit?.category || 'Other');
  const [expenseDate, setExpenseDate] = useState(expenseToEdit?.date || getLocalDateStr(0));
  const [amount, setAmount] = useState(expenseToEdit?.amount ? String(expenseToEdit.amount) : '');
  const [participantsManuallyChanged, setParticipantsManuallyChanged] = useState(Boolean(expenseToEdit));
  const [paidById, setPaidById] = useState(
    expenseToEdit
      ? (expenseToEdit.payerId || currentUserId || allMemberIds[0] || '').toString()
      : allMemberIds.includes(currentUserId)
      ? currentUserId
      : allMemberIds[0] || ''
  );
  const [splitType, setSplitType] = useState(
    expenseToEdit?.splitType === 'custom' ? 'exact' : expenseToEdit?.splitType || 'equal'
  );
  const [participantIds, setParticipantIds] = useState(() => {
    if (!expenseToEdit) return allMemberIds;
    const editShares = expenseToEdit.shares || [];
    const pIds =
      editShares.length > 0
        ? editShares.map((s) => (s.userId || s.user).toString())
        : (expenseToEdit.participantIds || allMemberIds).map((id) => id.toString());
    return pIds.length > 0 ? pIds : allMemberIds;
  });
  const [customShares, setCustomShares] = useState(initialExactShares);
  const [percentageShares, setPercentageShares] = useState(initialPctShares);
  const [ratioShares, setRatioShares] = useState({});
  const [receipt, setReceipt] = useState(expenseToEdit?.receipt || null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  function toggleParticipant(id) {
    setParticipantsManuallyChanged(true);
    setParticipantIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
    setErrors((prev) => ({ ...prev, participants: null, split: null }));
  }

  const awayOnExpenseDate = useMemo(() => {
    const map = {};
    for (const p of awayPeriods || []) {
      if (p.status !== 'active') continue;
      if (p.startDate <= expenseDate && p.endDate >= expenseDate) {
        map[p.userId] = p;
      }
    }
    return map;
  }, [awayPeriods, expenseDate]);

  const skippedByAwayRule = useMemo(() => {
    if (expenseToEdit || !categorySkipAway[category]) return [];
    return memberList
      .filter((m) => awayOnExpenseDate[getMemberId(m)])
      .map((m) => awayOnExpenseDate[getMemberId(m)]);
  }, [expenseToEdit, category, categorySkipAway, memberList, awayOnExpenseDate]);

  function applyAwayPreset(nextDate, nextCategory) {
    if (expenseToEdit || participantsManuallyChanged) return;
    const shouldSkip = Boolean(categorySkipAway[nextCategory]);
    if (!shouldSkip) {
      setParticipantIds(allMemberIds);
      return;
    }
    const available = allMemberIds.filter(
      (id) =>
        !(awayPeriods || []).some(
          (p) => p.status === 'active' && p.userId === id && p.startDate <= nextDate && p.endDate >= nextDate
        )
    );
    setParticipantIds(available.length > 0 ? available : allMemberIds);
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

  async function handleReceiptPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await readImageFileAsCompressedDataUrl(file);
      setReceipt(compressed);
    } catch (err) {
      toast.error(err.message || 'Could not load receipt image');
    }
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
        category,
        amount: parsedAmount,
        payerId: paidById || getMemberId(memberList[0]),
        splitType,
        participantIds: activeParticipantIds,
        shares: sharesPayload,
        receipt,
        date: expenseDate,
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
      <div className={ui.formGroup}>
        <label className={ui.label}>Description</label>
        <input
          className={`${ui.input} ${errors.title ? ui.inputErrorBorder : ''}`}
          placeholder="e.g. Groceries, Wi-Fi, Swiggy..."
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((prev) => ({ ...prev, title: null }));
          }}
          autoFocus
        />
        {errors.title && <p className={ui.errorText}>{errors.title}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className={ui.formGroup}>
          <label className={ui.label}>Amount</label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sage-gray text-[14px] font-semibold">
              ₹
            </span>
            <input
              className={`${ui.input} !pl-[30px] ${errors.amount ? ui.inputErrorBorder : ''}`}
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
          {errors.amount && <p className={ui.errorText}>{errors.amount}</p>}
        </div>

        <div className={ui.formGroup}>
          <label className={ui.label}>Category</label>
          <div className="flex flex-wrap gap-1">
            {EXPENSE_CATEGORIES.map((c) => {
              const color = getCategoryColor(c);
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCategory(c);
                    applyAwayPreset(expenseDate, c);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active ? 'border-transparent text-white' : 'bg-secondary text-charcoal border-border hover:border-forest'
                  }`}
                  style={active ? { backgroundColor: color } : undefined}
                >
                  {renderCategoryIcon(c, 11)}
                  <span>{c}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Expense Date</label>
        <input
          type="date"
          className={ui.input}
          value={expenseDate}
          onChange={(e) => {
            const val = e.target.value;
            setExpenseDate(val);
            applyAwayPreset(val, category);
          }}
        />
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Notes & Receipt (optional)</label>
        <div className="flex flex-col gap-2">
          <input
            className={ui.input}
            placeholder="Optional details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex items-center gap-2 flex-wrap">
            <label className={`${ui.btnSecondary} ${ui.btnSm} cursor-pointer`}>
              <ImageIcon size={13} />
              <span>{receipt ? 'Replace receipt' : 'Attach receipt photo'}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleReceiptPick} />
            </label>
            {receipt && (
              <div className="flex items-center gap-2">
                <img src={receipt} alt="Receipt preview" className="w-9 h-9 rounded-lg object-cover border border-border" />
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="text-[11px] font-semibold text-danger hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Paid by</label>
        <div className="flex flex-wrap gap-1.5">
          {memberList.map((m) => {
            const mId = getMemberId(m);
            const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
            return (
              <button
                key={mId}
                type="button"
                className={`${ui.chipBase} ${paidById === mId ? ui.chipActive : ui.chipInactive}`}
                onClick={() => setPaidById(mId)}
              >
                {isSelf ? 'You' : m.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Split Method</label>
        <div className="flex flex-wrap gap-1.5 mb-3">
          <button
            type="button"
            className={`${ui.chipBase} ${splitType === 'equal' ? ui.chipActive : ui.chipInactive}`}
            onClick={() => {
              setSplitType('equal');
              setErrors((prev) => ({ ...prev, split: null }));
            }}
          >
            = Equally
          </button>
          <button
            type="button"
            className={`${ui.chipBase} ${
              splitType === 'exact' || splitType === 'custom' ? ui.chipActive : ui.chipInactive
            }`}
            onClick={() => {
              setSplitType('exact');
              setErrors((prev) => ({ ...prev, split: null }));
            }}
          >
            ₹ Exact Amounts
          </button>
          <button
            type="button"
            className={`${ui.chipBase} ${splitType === 'percentage' ? ui.chipActive : ui.chipInactive}`}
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
            className={`${ui.chipBase} ${splitType === 'shares' ? ui.chipActive : ui.chipInactive}`}
            onClick={() => {
              setSplitType('shares');
              setErrors((prev) => ({ ...prev, split: null }));
            }}
          >
            ⚖ By Shares / Parts
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-2">
          <Users size={12} className="text-sage-gray" />
          <span className="text-[11px] text-sage-gray">Participants:</span>
          {memberList.map((m) => {
            const mId = getMemberId(m);
            const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
            return (
              <button
                key={mId}
                type="button"
                className={`${ui.chipBase} !text-[11px] !px-2.5 !py-[3px] ${
                  participantIds.includes(mId) ? ui.chipActive : ui.chipInactive
                }`}
                onClick={() => toggleParticipant(mId)}
              >
                {isSelf ? 'You' : m.name}
              </button>
            );
          })}
        </div>

        {skippedByAwayRule.length > 0 && !participantsManuallyChanged && (
          <div className="px-3 py-2 bg-warning/10 border border-warning/25 rounded-lg text-[11.5px] text-charcoal mt-2 flex items-center justify-between gap-2 flex-wrap">
            <span>
              Skipped{' '}
              <strong>{skippedByAwayRule.map((p) => p.userName).join(', ')}</strong> (away on {expenseDate}
              {skippedByAwayRule[0]?.note ? `: ${skippedByAwayRule[0].note}` : ''})
            </span>
            <button
              type="button"
              className="text-[11px] font-semibold text-forest hover:underline cursor-pointer"
              onClick={() => {
                setParticipantsManuallyChanged(true);
                setParticipantIds(allMemberIds);
              }}
            >
              Include all
            </button>
          </div>
        )}

        {!expenseToEdit && !categorySkipAway[category] && Object.keys(awayOnExpenseDate).length > 0 && (
          <p className="text-[11px] text-sage-gray mt-1.5">
            Away on {expenseDate}:{' '}
            {Object.values(awayOnExpenseDate)
              .map((p) => p.userName)
              .join(', ')}{' '}
            — kept included for {category}. Tap chips above to override.
          </p>
        )}

        {splitType === 'equal' && (
          <div className="px-3 py-2 bg-secondary rounded-lg text-[12px] text-sage-gray mt-2">
            Each participant pays <strong>{formatCurrency(parsedAmount / (participantIds.length || 1))}</strong> (
            {participantIds.length} {participantIds.length === 1 ? 'person' : 'people'})
          </div>
        )}

        {(splitType === 'exact' || splitType === 'custom') && (
          <div className="mt-2.5 p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-2">
            <span className="text-[11px] font-semibold text-sage-gray">
              Enter exact amount for each flatmate:
            </span>
            {memberList
              .filter((m) => participantIds.includes(getMemberId(m)))
              .map((m) => {
                const mId = getMemberId(m);
                const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
                return (
                  <div key={mId} className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                    <Avatar name={m.name} size="xs" />
                    <span className="flex-1 min-w-0 truncate text-[12px] font-medium text-charcoal">
                      {isSelf ? 'You' : m.name}
                    </span>
                    <div className="relative w-[110px] shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sage-gray text-[12px]">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className={`${ui.input} !pl-6 !pr-2 !h-8 !py-1 !text-[12px]`}
                        placeholder="0.00"
                        value={customShares[mId] || ''}
                        onChange={(e) => handleCustomShareChange(mId, e.target.value)}
                      />
                    </div>
                  </div>
                );
              })}
            <div className="flex justify-between text-[11.5px] mt-1">
              <span className="text-sage-gray">Total allocated:</span>
              <span
                className={`font-bold ${
                  Math.round(customTotal * 100) === Math.round(parsedAmount * 100)
                    ? 'text-success'
                    : 'text-terracotta'
                }`}
              >
                ₹{customTotal.toFixed(2)} / ₹{parsedAmount.toFixed(2)}
              </span>
            </div>
          </div>
        )}

        {splitType === 'percentage' && (
          <div className="mt-2.5 p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-2">
            <div className="flex justify-between items-center mb-0.5">
              <span className="text-[11px] font-semibold text-sage-gray">Enter percentage share (%):</span>
              <button
                type="button"
                className="text-[11px] font-semibold text-forest hover:underline cursor-pointer"
                onClick={splitPercentageEvenly}
              >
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
                  <div key={mId} className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                    <Avatar name={m.name} size="xs" />
                    <span className="flex-1 min-w-0 truncate text-[12px] font-medium text-charcoal">
                      {isSelf ? 'You' : m.name}
                    </span>
                    <span className="text-[11px] font-semibold text-sage-gray bg-card px-2 py-0.5 rounded-md border border-border shrink-0">
                      {formatCurrency(convertedRupees)}
                    </span>
                    <div className="relative w-[85px] shrink-0">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        className={`${ui.input} !pl-2.5 !pr-[22px] !h-8 !py-1 !text-[12px] text-right`}
                        placeholder="0"
                        value={percentageShares[mId] ?? ''}
                        onChange={(e) => handlePercentageChange(mId, e.target.value)}
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-sage-gray text-[12px] font-semibold">
                        %
                      </span>
                    </div>
                  </div>
                );
              })}
            <div className="flex justify-between text-[11.5px] mt-1">
              <span className="text-sage-gray">Total percentage:</span>
              <span
                className={`font-bold ${
                  Math.abs(percentageTotal - 100) < 0.05 ? 'text-success' : 'text-terracotta'
                }`}
              >
                {percentageTotal.toFixed(1)}% / 100%
              </span>
            </div>
          </div>
        )}

        {splitType === 'shares' && (
          <div className="mt-2.5 p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-2">
            <div className="flex justify-between items-center mb-0.5 flex-wrap gap-1">
              <span className="text-[11px] font-semibold text-sage-gray">
                Enter share parts (e.g. 2 for double share):
              </span>
              <button
                type="button"
                className="text-[11px] font-semibold text-forest hover:underline cursor-pointer"
                onClick={resetSharesEvenly}
              >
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
                  <div key={mId} className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                    <Avatar name={m.name} size="xs" />
                    <span className="flex-1 min-w-0 truncate text-[12px] font-medium text-charcoal">
                      {isSelf ? 'You' : m.name}
                    </span>
                    <span className="text-[11px] font-semibold text-sage-gray bg-card px-2 py-0.5 rounded-md border border-border shrink-0">
                      {formatCurrency(convertedRupees)} ({pctOfTotal}%)
                    </span>
                    <div className="flex items-center rounded-lg border border-border bg-card overflow-hidden shrink-0">
                      <button
                        type="button"
                        className="w-7 h-8 flex items-center justify-center text-[14px] font-bold text-charcoal hover:bg-secondary cursor-pointer transition-colors"
                        onClick={() => handleRatioStep(mId, -1)}
                        title="Decrease share"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min="1"
                        className="w-10 h-8 text-center text-[12px] font-bold text-charcoal bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        value={currentShares}
                        onChange={(e) => handleRatioChange(mId, e.target.value)}
                      />
                      <button
                        type="button"
                        className="w-7 h-8 flex items-center justify-center text-[14px] font-bold text-charcoal hover:bg-secondary cursor-pointer transition-colors"
                        onClick={() => handleRatioStep(mId, 1)}
                        title="Increase share"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            <div className="flex justify-between text-[11.5px] mt-1">
              <span className="text-sage-gray">Total parts:</span>
              <span className="font-bold text-forest">
                {ratioTotal} {ratioTotal === 1 ? 'part' : 'parts'}
              </span>
            </div>
          </div>
        )}

        {errors.split && <p className={ui.errorText}>{errors.split}</p>}
        {errors.participants && <p className={ui.errorText}>{errors.participants}</p>}
      </div>

      <button
        className={`${ui.btnPrimary} w-full py-3 mt-2.5`}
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
  const {
    members,
    recurringExpenses,
    addRecurringExpense,
    toggleRecurringExpense,
    triggerRecurringExpense,
    deleteRecurringExpense,
  } = useHousehold();
  const { user } = useAuth();
  const toast = useToast();

  const currentUserId = (user?.id || user?._id || '').toString();
  const memberList = members && members.length > 0 ? members : [];

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Utilities');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('monthly');
  const [splitType, setSplitType] = useState('equal');
  const [shareWeights, setShareWeights] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function handleAddRecurring(e) {
    e.preventDefault();
    const parsed = parseFloat(amount);
    if (!title.trim() || !parsed || parsed <= 0) {
      toast.error('Enter valid title and amount');
      return;
    }

    let sharesPayload = null;
    if (splitType === 'shares') {
      sharesPayload = memberList.map((m) => ({
        userId: (m.id || m._id).toString(),
        shares: Math.max(1, parseInt(shareWeights[(m.id || m._id).toString()] ?? 1, 10) || 1),
      }));
    }

    setSubmitting(true);
    try {
      await addRecurringExpense({
        title: title.trim(),
        category,
        amount: parsed,
        frequency,
        splitType,
        shares: sharesPayload,
        payerId: currentUserId || undefined,
        participantIds: memberList.map((m) => m.id || m._id),
      });
      setTitle('');
      setAmount('');
      setShareWeights({});
      toast.success('Recurring expense scheduled (runs automatically when due)');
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
      <form onSubmit={handleAddRecurring} className="flex flex-col gap-2.5 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr] gap-2">
          <input
            className={ui.input}
            placeholder="e.g. Maid, Fiber Wi-Fi, Rent"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className={ui.input}
            type="number"
            step="0.01"
            placeholder="₹ Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select className={ui.input} value={category} onChange={(e) => setCategory(e.target.value)}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select className={ui.input} value={splitType} onChange={(e) => setSplitType(e.target.value)}>
            <option value="equal">= Split Equally</option>
            <option value="shares">⚖ Split by Parts/Shares</option>
          </select>
        </div>

        {splitType === 'shares' && memberList.length > 0 && (
          <div className="p-2.5 rounded-xl bg-secondary/60 border border-border flex flex-wrap gap-2">
            {memberList.map((m) => {
              const mId = (m.id || m._id).toString();
              return (
                <label key={mId} className="flex items-center gap-1.5 text-[11.5px] text-charcoal">
                  <span>{mId === currentUserId ? 'You' : m.name}:</span>
                  <input
                    type="number"
                    min="1"
                    className="w-12 px-1.5 py-0.5 rounded bg-card border border-border text-center font-bold"
                    value={shareWeights[mId] ?? 1}
                    onChange={(e) =>
                      setShareWeights((prev) => ({ ...prev, [mId]: e.target.value }))
                    }
                  />
                </label>
              );
            })}
          </div>
        )}

        <div className="flex gap-1.5 items-center justify-between flex-wrap">
          <div className="flex gap-1.5">
            {['weekly', 'monthly', 'yearly'].map((freq) => (
              <button
                key={freq}
                type="button"
                className={`${ui.chipBase} !text-[11px] capitalize ${
                  frequency === freq ? ui.chipActive : ui.chipInactive
                }`}
                onClick={() => setFrequency(freq)}
              >
                {freq}
              </button>
            ))}
          </div>
          <button type="submit" className={`${ui.btnPrimary} ${ui.btnSm}`} disabled={submitting}>
            <Plus size={13} /> {submitting ? 'Saving...' : 'Schedule'}
          </button>
        </div>
      </form>

      {recurringExpenses.length === 0 ? (
        <p className="text-[12.5px] text-sage-gray text-center py-4">No recurring expenses scheduled yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {recurringExpenses.map((rec) => (
            <div
              key={rec.id}
              className={`flex items-center justify-between gap-2.5 p-3 rounded-xl bg-secondary/50 border border-border flex-wrap sm:flex-nowrap ${
                rec.enabled ? 'opacity-100' : 'opacity-60'
              }`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-charcoal truncate">
                  {rec.title}{' '}
                  <span className="text-[10.5px] text-sage-gray font-normal">({rec.category || 'Other'})</span>
                </p>
                <p className="text-[11px] text-sage-gray">
                  {formatCurrency(rec.amount)} · {rec.frequency} · {rec.splitType || 'equal'} · Next:{' '}
                  {rec.nextDueDate
                    ? new Date(rec.nextDueDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
                    : 'Soon'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  className={`${ui.btnSecondary} ${ui.btnSm} !text-[11px] !px-2 !py-1`}
                  onClick={() => handleTrigger(rec.id)}
                  title="Log this recurring expense now"
                >
                  Log now
                </button>
                <button
                  type="button"
                  className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                  onClick={() => handleToggle(rec.id)}
                  title={rec.enabled ? 'Pause' : 'Resume'}
                >
                  {rec.enabled ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button
                  type="button"
                  className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                  onClick={() => handleDelete(rec.id)}
                  title="Delete recurring expense"
                >
                  <Trash2 size={13} className="text-danger" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// ─── EXPENSE INSIGHTS & ANALYTICS MODAL ─────────────────────
function ExpenseInsightsModal({ isOpen, onClose, expenses, members, currentUserId }) {
  const stats = useMemo(() => {
    const byCategory = {};
    const byPayer = {};
    let totalSpend = 0;

    for (const exp of expenses || []) {
      const amt = Number(exp.amount) || 0;
      totalSpend += amt;
      const cat = exp.category || 'Other';
      byCategory[cat] = (byCategory[cat] || 0) + amt;

      const pid = (exp.payerId || '').toString();
      const pName = pid === currentUserId ? 'You' : exp.payer || 'Flatmate';
      byPayer[pName] = (byPayer[pName] || 0) + amt;
    }

    const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const payers = Object.entries(byPayer).sort((a, b) => b[1] - a[1]);
    return { totalSpend, categories, payers };
  }, [expenses, currentUserId]);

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
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Household Spend Insights" size="md">
      <div className="p-5 rounded-[18px] bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid mb-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[12px] font-medium text-[var(--hero-muted)]">Total active ledger</p>
          <p className="font-display text-[28px] font-extrabold mt-0.5 tabular-nums leading-tight">
            {formatCurrency(stats.totalSpend)}
          </p>
          <p className="text-[12px] text-[var(--hero-muted)] mt-1 tabular-nums">
            {expenses.length} expenses across {members.length || 1} members
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-[12px] bg-white text-[#0F4C45] hover:bg-[#F2F5F4] text-[13px] font-bold cursor-pointer transition-colors"
        >
          <Download size={14} /> Export CSV
        </button>
      </div>

      <div className="mb-5">
        <p className="text-[12.5px] font-semibold text-muted-foreground mb-2.5">
          Spending by category
        </p>
        {stats.categories.length === 0 ? (
          <p className="text-[12px] text-sage-gray">No expenses recorded yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {stats.categories.map(([cat, amt]) => {
              const pct = stats.totalSpend > 0 ? Math.round((amt / stats.totalSpend) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex justify-between text-[12px] mb-1">
                    <span className="font-semibold text-charcoal">{cat}</span>
                    <span className="font-bold text-charcoal">
                      {formatCurrency(amt)} <span className="text-sage-gray font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: EXPENSE_CATEGORY_COLORS[cat] || 'var(--forest)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <p className="text-[12.5px] font-semibold text-muted-foreground mb-2.5">
          Contributions by payer
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {stats.payers.map(([name, amt]) => (
            <div
              key={name}
              className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-secondary/60 border border-border"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Avatar name={name} size="xs" />
                <span className="text-[12.5px] font-semibold text-charcoal truncate">{name}</span>
              </div>
              <span className="text-[13px] font-bold text-forest shrink-0">{formatCurrency(amt)}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

// ─── SETTLE CONFIRMATION MODAL ──────────────────────────────
function SettleModal({ isOpen, onClose, debt, members, onConfirm }) {
  const toast = useToast();
  const maxAmount = debt?.amount || 0;
  const [payAmount, setPayAmount] = useState(maxAmount ? String(maxAmount) : '');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [note, setNote] = useState('');
  const [proof, setProof] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!debt) return null;

  const parsedAmount = parseFloat(payAmount);
  const recipientId = (debt.user?.id || debt.user?._id || debt.user || '').toString();
  const recipientMember = (members || []).find((m) => (m.id || m._id)?.toString() === recipientId);
  const recipientUpi = debt.user?.upiId || recipientMember?.upiId || '';
  const upiHref =
    recipientUpi && parsedAmount > 0
      ? `upi://pay?pa=${encodeURIComponent(recipientUpi)}&pn=${encodeURIComponent(
          debt.user?.name || 'Flatmate'
        )}&am=${parsedAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note.trim() || 'Dwellio settlement')}`
      : null;

  function handleQuickFull() {
    setPayAmount(String(maxAmount));
    setError('');
  }

  async function handleProofPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await readImageFileAsCompressedDataUrl(file);
      setProof(compressed);
    } catch (err) {
      toast.error(err.message || 'Could not load screenshot');
    }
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
        toId: recipientId,
        amount: parsedAmount,
        amountPaise: Math.round(parsedAmount * 100),
        paymentMethod,
        note: note.trim(),
        proof,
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
      <div className="text-center mb-4">
        <Avatar name={debt.user?.name} size="lg" className="mx-auto mb-2" />
        <p className="text-[13px] text-muted-foreground">Outstanding debt</p>
        <p className="font-display text-[32px] font-extrabold text-accent tabular-nums leading-tight mt-0.5">
          {formatCurrency(maxAmount)}
        </p>
      </div>

      <div className={ui.formGroup}>
        <div className="flex justify-between items-center mb-1">
          <label className={`${ui.label} !mb-0`}>Amount to pay</label>
          <button
            type="button"
            className={`${ui.btnGhost} ${ui.btnSm} !text-[11px] !px-2 !py-0.5 !text-forest`}
            onClick={handleQuickFull}
          >
            Settle full amount
          </button>
        </div>
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sage-gray text-[14px] font-semibold">
            ₹
          </span>
          <input
            className={`${ui.input} !pl-[30px] ${error ? ui.inputErrorBorder : ''}`}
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
        {error && <p className={ui.errorText}>{error}</p>}
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Payment method</label>
        <div className="flex flex-wrap gap-1.5">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method}
              type="button"
              className={`${ui.chipBase} ${paymentMethod === method ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setPaymentMethod(method)}
            >
              {method}
            </button>
          ))}
        </div>
      </div>

      {paymentMethod === 'UPI' && upiHref && (
        <div className="mb-3.5 p-3 rounded-xl bg-forest/8 border border-forest/20 flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold text-charcoal">UPI ID: {recipientUpi}</p>
            <p className="text-[10.5px] text-sage-gray">Pay first, then confirm below</p>
          </div>
          <a href={upiHref} className={`${ui.btnPrimary} ${ui.btnSm} !text-[11px]`}>
            <ExternalLink size={12} /> Pay ₹{parsedAmount || 0} via UPI
          </a>
        </div>
      )}

      <div className={ui.formGroup}>
        <label className={ui.label}>Optional note & proof</label>
        <input
          className={`${ui.input} mb-2`}
          placeholder="e.g. Cleared via GPay / PhonePe"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="flex items-center gap-2 flex-wrap">
          <label className={`${ui.btnSecondary} ${ui.btnSm} cursor-pointer`}>
            <ImageIcon size={12} />
            <span>{proof ? 'Change screenshot' : 'Attach payment proof'}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleProofPick} />
          </label>
          {proof && (
            <div className="flex items-center gap-2">
              <img src={proof} alt="Proof" className="w-8 h-8 rounded object-cover border border-border" />
              <button
                type="button"
                onClick={() => setProof(null)}
                className="text-[11px] font-semibold text-danger cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-2.5 mt-4">
        <button className={`${ui.btnSecondary} flex-1`} onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button className={`${ui.btnPrimary} flex-[1.5]`} onClick={handleConfirm} disabled={submitting}>
          {submitting ? 'Recording...' : `Confirm ₹${parsedAmount || 0}`}
        </button>
      </div>
    </Modal>
  );
}

// ─── SMART SETTLEMENT PLAN MODAL ────────────────────────────
function SmartSettlePlanModal({ isOpen, onClose, plan, currentUserId, isAdmin, onConfirmPlan }) {
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);

  if (!plan || !plan.transactions) return null;

  const isMine = (tx) => {
    const fromId = (tx.from?.id || tx.from?._id || tx.from || '').toString();
    const toId = (tx.to?.id || tx.to?._id || tx.to || '').toString();
    return Boolean(currentUserId && (fromId === currentUserId || toId === currentUserId));
  };

  const actionableTransactions = isAdmin
    ? plan.transactions
    : plan.transactions.filter(isMine);

  async function handleConfirm() {
    if (actionableTransactions.length === 0) return;
    setSubmitting(true);
    try {
      await onConfirmPlan(actionableTransactions, paymentMethod);
      onClose();
    } catch {
      // handled by caller
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Smart Settlement Plan">
      <div className="mb-4">
        <p className="text-[13px] text-sage-gray leading-snug">
          {isAdmin
            ? 'This calculated plan minimizes circular payments and clears all household balances using the fewest transactions.'
            : 'As a member, you can record only the payments that involve you. Other members’ payments require them or a household admin.'}
        </p>
      </div>

      <div className="p-3 rounded-[10px] bg-card border border-border mb-4">
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <span className="text-[12px] font-bold text-charcoal">Proposed Transactions</span>
          <span className="px-2 py-0.5 rounded-full bg-forest/10 text-forest text-[10.5px] font-bold">
            {isAdmin
              ? `${plan.transactions.length} payment${plan.transactions.length === 1 ? '' : 's'} total`
              : `${actionableTransactions.length} of ${plan.transactions.length} involve you`}
          </span>
        </div>

        {plan.transactions.map((tx, idx) => {
          const mine = isMine(tx);
          const fromId = (tx.from?.id || tx.from?._id || tx.from || '').toString();
          const label = mine
            ? fromId === currentUserId
              ? 'You pay'
              : 'Paid to you'
            : isAdmin
            ? 'Admin action'
            : 'Admin / involved only';
          return (
            <div
              key={idx}
              className={`flex items-center justify-between gap-2 py-1.5 border-b border-dashed border-border last:border-b-0 text-[12px] ${
                !isAdmin && !mine ? 'opacity-50' : ''
              }`}
            >
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-semibold text-charcoal truncate">{tx.from?.name}</span>
                  <ArrowRight size={12} className="text-sage-gray shrink-0" />
                  <span className="font-semibold text-charcoal truncate">{tx.to?.name}</span>
                </div>
                <span className={`text-[10.5px] ${mine ? 'text-forest font-medium' : 'text-sage-gray'}`}>
                  {label}
                </span>
              </div>
              <span className="font-bold text-forest shrink-0">{formatCurrency(tx.amount)}</span>
            </div>
          );
        })}
      </div>

      {actionableTransactions.length === 0 ? (
        <p className="text-[12px] text-sage-gray mb-4">
          None of the suggested transactions involve you, so there are no payments for you to record.
        </p>
      ) : (
        <div className={ui.formGroup}>
          <label className={ui.label}>Payment method for these settlements</label>
          <div className="flex flex-wrap gap-1.5">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                className={`${ui.chipBase} ${paymentMethod === method ? ui.chipActive : ui.chipInactive}`}
                onClick={() => setPaymentMethod(method)}
              >
                {method}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-[11px] text-sage-gray mb-4">
        Note: Recording this plan updates Dwellio&apos;s ledger. No automated bank or UPI transfer will take place.
      </p>

      <div className="flex gap-2.5">
        <button className={`${ui.btnSecondary} flex-1`} onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button
          className={`${ui.btnPrimary} flex-[1.5] disabled:opacity-45 disabled:cursor-not-allowed`}
          onClick={handleConfirm}
          disabled={submitting || actionableTransactions.length === 0}
        >
          {submitting
            ? 'Confirming...'
            : isAdmin
            ? 'Confirm plan'
            : `Confirm my ${actionableTransactions.length} payment${actionableTransactions.length === 1 ? '' : 's'}`}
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
  currentUserId,
  isAdmin,
  onSettleClick,
  onToggleSmart,
  onOpenPlanModal,
  onDeleteSettlement,
  onExplainUser,
}) {
  const [tab, setTab] = useState('balances');
  const [viewingProof, setViewingProof] = useState(null);
  const netBalance = balances?.netBalance || 0;

  const youOweList = balances?.youOweList || [];
  const owedToYouList = balances?.owedToYouList || [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Your balances">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-secondary mb-3.5">
        <button
          className={`py-1.5 px-2.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
            tab === 'balances' ? 'bg-card text-charcoal shadow-xs' : 'text-sage-gray hover:text-charcoal'
          }`}
          onClick={() => setTab('balances')}
        >
          Active balances
        </button>
        <button
          className={`py-1.5 px-2.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
            tab === 'history' ? 'bg-card text-charcoal shadow-xs' : 'text-sage-gray hover:text-charcoal'
          }`}
          onClick={() => setTab('history')}
        >
          Settlement history ({settlements?.length || 0})
        </button>
      </div>

      {tab === 'balances' ? (
        <div>
          <div className="flex items-center justify-between gap-3 p-4 rounded-[16px] bg-secondary/80 border border-border mb-4 flex-wrap">
            <div className="flex flex-col">
              <span className="text-[12px] font-semibold text-muted-foreground">Net balance</span>
              <span className="text-[12.5px] text-muted-foreground mt-0.5">
                {netBalance > 0
                  ? `You are owed ${formatCurrency(netBalance)} overall`
                  : netBalance < 0
                  ? `You owe ${formatCurrency(Math.abs(netBalance))} overall`
                  : 'All debts balanced evenly'}
              </span>
            </div>
            <span
              className={`font-display text-[24px] font-extrabold tabular-nums ${
                netBalance > 0 ? 'text-success' : netBalance < 0 ? 'text-accent' : 'text-foreground'
              }`}
            >
              {netBalance > 0
                ? `+${formatCurrency(netBalance)}`
                : netBalance < 0
                ? `-${formatCurrency(netBalance)}`
                : formatCurrency(0)}
            </span>
          </div>

          <div className="text-[12px] font-semibold text-muted-foreground mt-4 mb-2">You owe</div>
          {youOweList.length === 0 ? (
            <p className="text-[12px] text-sage-gray py-1.5">You don&apos;t owe any flatmates right now. 🎉</p>
          ) : (
            youOweList.map((debt) => (
              <div
                key={debt.user?.id || debt.user?.name}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-secondary/50 border border-border mb-1.5 flex-wrap sm:flex-nowrap"
              >
                <button
                  type="button"
                  onClick={() => onExplainUser(debt.user)}
                  className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer hover:opacity-80"
                  title={`See why you owe ${debt.user?.name}`}
                >
                  <Avatar name={debt.user?.name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-charcoal truncate flex items-center gap-1">
                      {debt.user?.name}
                      <HelpCircle size={12} className="text-sage-gray shrink-0" />
                    </p>
                    <p className="text-[11.5px] text-sage-gray">You owe {formatCurrency(debt.amount)} · tap for breakdown</p>
                  </div>
                </button>
                <button
                  className={`${ui.btnSecondary} ${ui.btnSm} !font-semibold`}
                  onClick={() => onSettleClick(debt)}
                >
                  Settle {formatCurrency(debt.amount)}
                </button>
              </div>
            ))
          )}

          <div className="text-[12px] font-semibold text-muted-foreground mt-4 mb-2">
            Owed to you
          </div>
          {owedToYouList.length === 0 ? (
            <p className="text-[12px] text-sage-gray py-1.5">No flatmates owe you money right now.</p>
          ) : (
            owedToYouList.map((credit) => (
              <button
                type="button"
                key={credit.user?.id || credit.user?.name}
                onClick={() => onExplainUser(credit.user)}
                className="w-full text-left flex items-center gap-2.5 p-2.5 rounded-xl bg-secondary/50 border border-border mb-1.5 flex-wrap sm:flex-nowrap cursor-pointer hover:border-forest transition-colors"
                title={`See breakdown with ${credit.user?.name}`}
              >
                <Avatar name={credit.user?.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-charcoal truncate flex items-center gap-1">
                    {credit.user?.name}
                    <HelpCircle size={12} className="text-sage-gray shrink-0" />
                  </p>
                  <p className="text-[11.5px] text-sage-gray">{credit.user?.name} owes you · tap for breakdown</p>
                </div>
                <span className="text-[13px] font-bold text-success shrink-0">
                  {formatCurrency(credit.amount)}
                </span>
              </button>
            ))
          )}

          <div className="mt-4 p-3.5 rounded-xl border border-forest/20 bg-gradient-to-br from-forest/5 to-[#4A7C6A]/10">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[13px] font-bold text-charcoal flex items-center gap-1.5">
                <Sparkles size={14} className="text-forest" /> Smart Settlement
              </span>
              <button
                className={`${ui.toggleBase} ${balances?.smartSettlementEnabled ? 'bg-forest' : 'bg-border'}`}
                onClick={onToggleSmart}
                role="switch"
                aria-checked={balances?.smartSettlementEnabled}
                aria-label="Toggle Smart Settlement"
              >
                <div
                  className={`${ui.toggleKnobBase} ${
                    balances?.smartSettlementEnabled ? 'left-[19px]' : 'left-[3px]'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11.5px] text-sage-gray leading-relaxed">
              Automatically simplify household debt chains so fewer payments are needed. Original expenses are never altered.
            </p>

            {balances?.smartSettlementEnabled && (
              <div className="mt-2.5 p-3 rounded-[10px] bg-card border border-border">
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                  <span className="text-[11.5px] font-bold text-charcoal">
                    {settlementPlan?.paymentsSaved > 0
                      ? `✨ Reduces ${settlementPlan.originalTransactionsCount} payments down to ${settlementPlan.optimizedTransactionsCount}`
                      : 'Debts already in optimal state'}
                  </span>
                  {settlementPlan?.paymentsSaved > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-forest/10 text-forest text-[10.5px] font-bold">
                      Saves {settlementPlan.paymentsSaved} payment{settlementPlan.paymentsSaved === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                {settlementPlan?.transactions && settlementPlan.transactions.length > 0 ? (
                  <>
                    {settlementPlan.transactions.slice(0, 3).map((tx, idx) => {
                      const otherUser =
                        (tx.from?.id || tx.from) === currentUserId
                          ? tx.to
                          : (tx.to?.id || tx.to) === currentUserId
                          ? tx.from
                          : null;
                      return (
                        <div
                          key={idx}
                          onClick={() => otherUser && onExplainUser(otherUser)}
                          className={`flex items-center justify-between gap-2 py-1.5 border-b border-dashed border-border last:border-b-0 text-[12px] ${
                            otherUser ? 'cursor-pointer hover:text-forest' : ''
                          }`}
                          title={otherUser ? 'Tap to see how smart settlement netted this balance' : undefined}
                        >
                          <span className="text-charcoal truncate flex items-center gap-1">
                            {tx.from?.name} → {tx.to?.name}
                            {otherUser && <HelpCircle size={11} className="text-sage-gray shrink-0" />}
                          </span>
                          <span className="font-bold text-forest shrink-0">{formatCurrency(tx.amount)}</span>
                        </div>
                      );
                    })}
                    {settlementPlan.transactions.length > 3 && (
                      <p className="text-[10.5px] text-sage-gray mt-1">
                        +{settlementPlan.transactions.length - 3} more transactions in plan
                      </p>
                    )}
                    <button
                      className={`${ui.btnPrimary} ${ui.btnSm} w-full mt-2`}
                      onClick={onOpenPlanModal}
                    >
                      View & settle plan
                    </button>
                  </>
                ) : (
                  <p className="text-[11px] text-sage-gray">No outstanding household debt to simplify.</p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div>
          {viewingProof && (
            <div className="mb-3 p-2.5 rounded-xl bg-secondary border border-border">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[11px] font-bold text-charcoal">Payment Screenshot</span>
                <button
                  type="button"
                  onClick={() => setViewingProof(null)}
                  className="text-[11px] font-semibold text-forest cursor-pointer"
                >
                  Close
                </button>
              </div>
              <img src={viewingProof} alt="Settlement proof" className="w-full max-h-[220px] object-contain rounded-lg" />
            </div>
          )}
          {settlements.length === 0 ? (
            <p className="text-[12px] text-sage-gray text-center py-6">No settlements recorded yet.</p>
          ) : (
            settlements.map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-secondary/50 border border-border mb-1.5 flex-wrap sm:flex-nowrap"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold text-charcoal truncate">
                    {st.from?.name || 'Someone'} paid {st.to?.name || 'Someone'}
                  </p>
                  <p className="text-[11px] text-sage-gray mt-0.5 break-words">
                    {st.date || 'Recent'}
                    {st.time ? ` · ${st.time}` : ''}
                    {st.note ? ` · "${st.note}"` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {st.proof && (
                    <button
                      type="button"
                      onClick={() => setViewingProof(st.proof)}
                      className="px-2 py-0.5 rounded-md bg-forest/10 text-forest text-[10.5px] font-semibold cursor-pointer"
                    >
                      Proof
                    </button>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-secondary text-sage-gray text-[10.5px] font-semibold">
                    {st.paymentMethod || 'UPI'}
                  </span>
                  <span className="text-[13px] font-bold text-success">{formatCurrency(st.amount)}</span>
                  {(isAdmin ||
                    (currentUserId &&
                      [(st.createdBy?.id || st.createdBy?._id || st.createdBy), (st.from?.id || st.from?._id || st.from), (st.to?.id || st.to?._id || st.to)]
                        .map((v) => v?.toString())
                        .includes(currentUserId))) && (
                    <button
                      className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                      onClick={() => onDeleteSettlement(st.id)}
                      title="Delete settlement"
                    >
                      <Trash2 size={12} className="text-sage-gray" />
                    </button>
                  )}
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
  isAdmin,
  canModify,
  onEdit,
  onDelete,
  onExpenseUpdated,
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
      <div>
        <div className="p-4 rounded-xl bg-secondary/70 border border-border text-center mb-3.5">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <h3 className="text-[16px] font-bold text-charcoal break-words">{expense.title}</h3>
            <CategoryBadge category={expense.category || 'Other'} />
            {expense.disputed && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning/15 text-warning text-[10.5px] font-bold">
                <AlertTriangle size={11} /> Disputed
              </span>
            )}
          </div>
          {expense.description && <p className="text-[12.5px] text-sage-gray mt-1 break-words">{expense.description}</p>}
          <div className="text-[32px] font-display font-extrabold text-foreground tabular-nums my-2">{formatCurrency(expense.amount)}</div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest/10 text-forest text-[11px] font-semibold">
            <CheckCircle2 size={13} />
            <span>{expense.settled ? 'Settled Up' : 'Active in Ledger'}</span>
          </div>
        </div>

        {expense.receipt && (
          <div className="mb-3.5 p-2.5 rounded-xl bg-secondary/60 border border-border">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-sage-gray mb-1.5">
              Attached Receipt
            </p>
            <img
              src={expense.receipt}
              alt="Expense receipt"
              className="w-full max-h-[240px] object-contain rounded-lg bg-card"
            />
          </div>
        )}

        {isPayer ? (
          <div className="p-3 rounded-[10px] text-[12.5px] mb-3.5 border bg-success/10 border-success/20 text-success">
            <strong>You paid for this expense.</strong> Flatmates owe you{' '}
            <strong>{formatCurrency(othersShare)}</strong>.
          </div>
        ) : myShare > 0 ? (
          <div className="p-3 rounded-[10px] text-[12.5px] mb-3.5 border bg-terracotta/10 border-terracotta/20 text-terracotta">
            <strong>Your share is {formatCurrency(myShare)}.</strong> You owe{' '}
            <strong>{expense.payer}</strong> for this expense.
          </div>
        ) : (
          <div className="p-3 rounded-[10px] text-[12.5px] mb-3.5 border bg-secondary border-border text-sage-gray">
            You were not included in the split for this expense.
          </div>
        )}

        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2 mb-4">
          <div className="p-2.5 px-3 rounded-[10px] bg-secondary/60 border border-border">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-sage-gray mb-1">Paid By</div>
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-charcoal">
              <Avatar name={expense.payer} size="sm" />
              <span className="truncate">{isPayer ? 'You' : expense.payer}</span>
            </div>
          </div>

          <div className="p-2.5 px-3 rounded-[10px] bg-secondary/60 border border-border">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-sage-gray mb-1">
              Date & Time
            </div>
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-charcoal">
              <Clock size={15} className="text-sage-gray shrink-0" />
              <span className="text-[12.5px]">
                {dateStr}
                {timeStr ? ` · ${timeStr}` : ''}
              </span>
            </div>
          </div>

          <div className="p-2.5 px-3 rounded-[10px] bg-secondary/60 border border-border">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-sage-gray mb-1">
              Split Method
            </div>
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-charcoal">
              <Users size={15} className="text-sage-gray shrink-0" />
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

          <div className="p-2.5 px-3 rounded-[10px] bg-secondary/60 border border-border">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-sage-gray mb-1">Added By</div>
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-charcoal">
              <span className="text-[13px] text-charcoal truncate">
                {expense.createdBy || expense.payer || 'Flatmate'}
              </span>
            </div>
          </div>
        </div>

        <div>
          <div className="text-[12px] font-semibold text-muted-foreground mb-2">
            Participant shares ({shares.length > 0 ? shares.length : expense.participants?.length || 0})
          </div>
          <div className="rounded-xl border border-border overflow-hidden mb-4">
            {shares.length > 0
              ? shares.map((s, idx) => {
                  const isSharePayer =
                    (expense.payerId && s.userId?.toString() === expense.payerId.toString()) ||
                    s.user === expense.payer;
                  const isYou =
                    (currentUserId && s.userId?.toString() === currentUserId) || s.user === currentUserName;
                  const pct = expense.amount > 0 ? ((s.amount / expense.amount) * 100).toFixed(1) : 0;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-border last:border-b-0 bg-card"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={s.user} size="sm" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[13px] font-semibold text-charcoal truncate">
                            {isYou ? 'You' : s.user}{' '}
                            {isSharePayer && (
                              <span className="text-[10.5px] text-forest font-semibold">(Payer)</span>
                            )}
                          </span>
                          <span className="text-[11px] text-sage-gray truncate">
                            {isSharePayer
                              ? `Paid ${formatCurrency(expense.amount)} · Net gets ${formatCurrency(
                                  expense.amount - s.amount
                                )}`
                              : `Owes ${isPayer ? 'you' : expense.payer} ${formatCurrency(s.amount)}`}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13px] font-bold text-charcoal">{formatCurrency(s.amount)}</div>
                        <span className="text-[10.5px] text-sage-gray">{pct}%</span>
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
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-border last:border-b-0 bg-card"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={pName} size="sm" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[13px] font-semibold text-charcoal truncate">
                            {pName === currentUserName ? 'You' : pName}{' '}
                            {isSharePayer && (
                              <span className="text-[10.5px] text-forest font-semibold">(Payer)</span>
                            )}
                          </span>
                          <span className="text-[11px] text-sage-gray truncate">
                            {isSharePayer ? 'Payer' : `Owes ${expense.payer}`}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13px] font-bold text-charcoal">{formatCurrency(calculatedShare)}</div>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>

        <ExpenseCommentsSection
          expense={expense}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onExpenseUpdated={onExpenseUpdated}
        />

        <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-border flex-wrap">
          {canModify ? (
            <div className="flex gap-2">
              <button
                type="button"
                className={`${ui.btnSecondary} ${ui.btnSm}`}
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
                className={`${ui.btnDanger} ${ui.btnSm}`}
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
            <span className="text-[11px] text-sage-gray">Only payer, creator, or admin can edit</span>
          )}

          <button type="button" className={`${ui.btnSecondary} ${ui.btnSm}`} onClick={onClose}>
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
    members,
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
    fetchFilteredExpenses,
    recordSettlement,
    deleteSettlement,
    toggleSmartSettlement,
    confirmSmartSettlementPlan,
  } = useHousehold();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [datePreset, setDatePreset] = useState('all'); // all | this_month | last_month | custom
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [payerFilter, setPayerFilter] = useState('');
  const [memberFilter, setMemberFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [serverPageData, setServerPageData] = useState({
    items: null,
    totalCount: 0,
    totalAmountPaise: 0,
    page: 1,
    hasMore: false,
    loading: false,
    loadingMore: false,
  });

  const [showAdd, setShowAdd] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [showInsightsModal, setShowInsightsModal] = useState(false);
  const [showBalanceModal, setShowBalanceModal] = useState(false);
  const [activeSettleDebt, setActiveSettleDebt] = useState(null);
  const [explainCounterparty, setExplainCounterparty] = useState(null);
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

  const activeDateRange = useMemo(() => {
    if (datePreset === 'this_month') return getMonthRange(0);
    if (datePreset === 'last_month') return getMonthRange(-1);
    if (datePreset === 'custom') {
      return { from: customFrom || '', to: customTo || '' };
    }
    return { from: '', to: '' };
  }, [datePreset, customFrom, customTo]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      categoryFilter !== 'All' ||
      datePreset !== 'all' ||
      payerFilter ||
      memberFilter
  );

  const runServerFilter = useCallback(
    async (pageNum = 1, append = false) => {
      if (!hasHousehold) return;
      setServerPageData((prev) => ({
        ...prev,
        loading: pageNum === 1,
        loadingMore: pageNum > 1,
      }));
      try {
        const res = await fetchFilteredExpenses({
          from: activeDateRange.from,
          to: activeDateRange.to,
          category: categoryFilter,
          payerId: payerFilter,
          participantId: memberFilter,
          q: search.trim(),
          page: pageNum,
          limit: 20,
        });
        setServerPageData((prev) => ({
          items: append && prev.items ? [...prev.items, ...(res.items || [])] : res.items || [],
          totalCount: res.totalCount || 0,
          totalAmountPaise: res.totalAmountPaise || 0,
          page: res.page || pageNum,
          hasMore: Boolean(res.hasMore),
          loading: false,
          loadingMore: false,
        }));
      } catch {
        setServerPageData((prev) => ({ ...prev, loading: false, loadingMore: false }));
      }
    },
    [hasHousehold, fetchFilteredExpenses, activeDateRange, categoryFilter, payerFilter, memberFilter, search]
  );

  useEffect(() => {
    if (!hasHousehold) return;
    const timer = setTimeout(() => {
      runServerFilter(1, false);
    }, search.trim() ? 220 : 0);
    return () => clearTimeout(timer);
  }, [hasHousehold, runServerFilter, expenses.length, search]);

  const filtered = serverPageData.items ?? expenses ?? [];
  const filteredTotalAmount =
    serverPageData.items !== null
      ? (serverPageData.totalAmountPaise || 0) / 100
      : filtered.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const filteredTotalCount =
    serverPageData.items !== null ? serverPageData.totalCount : filtered.length;

  function clearFilters() {
    setSearch('');
    setCategoryFilter('All');
    setDatePreset('all');
    setCustomFrom('');
    setCustomTo('');
    setPayerFilter('');
    setMemberFilter('');
  }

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
      <div className={ui.page}>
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
    <div className={ui.pageWide}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>Expenses</h1>
            <p className={ui.pageSub}>Household money ledger & settlements</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              className={`${ui.btnSecondary} ${ui.btnSm}`}
              onClick={() => setShowInsightsModal(true)}
              title="View spending insights & export CSV"
            >
              <BarChart3 size={15} />
              <span>Insights</span>
            </button>
            <button
              className={`${ui.btnSecondary} ${ui.btnSm}`}
              onClick={() => setShowRecurringModal(true)}
              title="Manage recurring expenses"
            >
              <Repeat size={15} />
              <span className="tabular-nums">Recurring{recurringExpenses.length > 0 ? ` (${recurringExpenses.length})` : ''}</span>
            </button>
            <button className={ui.btnPrimary} onClick={() => setShowAdd(true)}>
              <Plus size={16} /> Add
            </button>
          </div>
        </div>

        <div
          className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 mb-5"
          title="Click to view full balance details & settle debts"
        >
          <button
            type="button"
            className="rounded-[20px] bg-card border border-border p-4 sm:p-5 text-left cursor-pointer transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => setShowBalanceModal(true)}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-semibold text-muted-foreground">You owe</p>
              <ChevronRight size={15} className="text-muted-foreground shrink-0" />
            </div>
            <p className="font-display text-[26px] sm:text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] my-1.5 text-accent tabular-nums">
              {formatCurrency(totalOwed)}
            </p>
            <p className="text-[12px] text-muted-foreground">Tap to review and settle debts</p>
          </button>

          <button
            type="button"
            className="rounded-[20px] bg-card border border-border p-4 sm:p-5 text-left cursor-pointer transition-colors hover:border-success/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => setShowBalanceModal(true)}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-semibold text-muted-foreground">You&apos;re owed</p>
              <ChevronRight size={15} className="text-muted-foreground shrink-0" />
            </div>
            <p className="font-display text-[26px] sm:text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] my-1.5 text-success tabular-nums">
              {formatCurrency(totalOwedToYou)}
            </p>
            <p className="text-[12px] text-muted-foreground">Tap to view full breakdown</p>
          </button>
        </div>

        <div className="flex gap-2 mb-3 items-center">
          <div className="relative flex-1 min-w-0">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              className={`${ui.input} !pl-10`}
              placeholder="Search expenses, category, or notes..."
              aria-label="Search expenses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            className={`${showFilters || payerFilter || memberFilter || datePreset !== 'all' ? ui.btnPrimary : ui.btnSecondary} shrink-0`}
            onClick={() => setShowFilters((p) => !p)}
            title="Toggle date & member filters"
            aria-expanded={showFilters}
          >
            <SlidersHorizontal size={15} />
            <span className="hidden sm:inline">Filters</span>
          </button>
        </div>

        {/* Date Presets */}
        <div className="flex items-center gap-1.5 flex-wrap mb-2">
          {[
            { key: 'all', label: 'All time' },
            { key: 'this_month', label: 'This month' },
            { key: 'last_month', label: 'Last month' },
            { key: 'custom', label: 'Custom' },
          ].map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => {
                setDatePreset(preset.key);
                if (preset.key === 'custom' && !customFrom && !customTo) {
                  setCustomFrom(getLocalDateStr(-30));
                  setCustomTo(getLocalDateStr(0));
                }
              }}
              className={`${ui.chipBase} !text-[11px] shrink-0 ${
                datePreset === preset.key ? ui.chipActive : ui.chipInactive
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {datePreset === 'custom' && (
          <div className="grid grid-cols-2 gap-2 mb-2.5">
            <div>
              <label className="text-[10.5px] font-semibold text-sage-gray block mb-0.5">From</label>
              <input
                type="date"
                className={`${ui.input} !py-1.5 !text-[12px]`}
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
            </div>
            <div>
              <label className="text-[10.5px] font-semibold text-sage-gray block mb-0.5">To</label>
              <input
                type="date"
                className={`${ui.input} !py-1.5 !text-[12px]`}
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </div>
          </div>
        )}

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2.5 p-3 rounded-xl bg-secondary/60 border border-border">
            <div>
              <label className="text-[10.5px] font-semibold text-sage-gray block mb-1">Paid by</label>
              <select
                className={`${ui.input} !py-1.5 !text-[12px]`}
                value={payerFilter}
                onChange={(e) => setPayerFilter(e.target.value)}
              >
                <option value="">Any payer</option>
                {(members || []).map((m) => {
                  const mId = (m.id || m._id).toString();
                  return (
                    <option key={mId} value={mId}>
                      {mId === currentUserId ? 'You' : m.name}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="text-[10.5px] font-semibold text-sage-gray block mb-1">Includes member</label>
              <select
                className={`${ui.input} !py-1.5 !text-[12px]`}
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
              >
                <option value="">Any member</option>
                {(members || []).map((m) => {
                  const mId = (m.id || m._id).toString();
                  return (
                    <option key={mId} value={mId}>
                      {mId === currentUserId ? 'You' : m.name}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`${ui.chipBase} !text-[11px] shrink-0 ${
              categoryFilter === 'All' ? ui.chipActive : ui.chipInactive
            }`}
          >
            All
          </button>
          {EXPENSE_CATEGORIES.map((cat) => {
            const color = getCategoryColor(cat);
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 border transition-colors cursor-pointer ${
                  active ? 'border-transparent text-white' : 'bg-secondary text-charcoal border-border hover:border-forest'
                }`}
                style={active ? { backgroundColor: color } : undefined}
              >
                {renderCategoryIcon(cat, 11)}
                <span>{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Filtered Total Summary */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-[14px] bg-secondary/70 border border-border mb-3.5 text-[13px] flex-wrap">
          <span className="text-muted-foreground font-medium tabular-nums">
            {serverPageData.loading
              ? 'Filtering...'
              : `${filteredTotalCount} expense${filteredTotalCount === 1 ? '' : 's'}${hasActiveFilters ? ' matching' : ''}`}
          </span>
          <div className="flex items-center gap-3">
            <span className="font-display font-extrabold text-foreground tabular-nums">
              Total {formatCurrency(filteredTotalAmount)}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-[12.5px] font-semibold text-primary hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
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
                  className={`${ui.card} mb-2 cursor-pointer transition-all duration-150 hover:-translate-y-px hover:border-forest hover:shadow-[0_4px_12px_rgba(36,59,54,0.06)]`}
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
                  <div className="flex items-start sm:items-center gap-3 px-4 py-3.5">
                    <Avatar name={expense.payer} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[14px] font-bold text-charcoal truncate">{expense.title}</span>
                        <CategoryBadge category={expense.category || 'Other'} size="xs" />
                        {expense.disputed && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-warning/15 text-warning text-[10px] font-bold">
                            <AlertTriangle size={9} /> Disputed
                          </span>
                        )}
                        {expense.commentCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-sage-gray">
                            <MessageSquare size={10} /> {expense.commentCount}
                          </span>
                        )}
                        {expense.receipt && (
                          <ImageIcon size={12} className="text-forest shrink-0" title="Receipt attached" />
                        )}
                      </div>
                      <p className="text-[11.5px] text-sage-gray mt-0.5 truncate">
                        Paid by {isPayer ? 'You' : expense.payer} · {expense.date || 'Recent'}
                        {expense.time ? ` · ${expense.time}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <p className="font-display text-[16px] font-extrabold text-foreground tabular-nums leading-tight">
                          {formatCurrency(expense.amount)}
                        </p>
                        {isPayer ? (
                          <p className="text-[11.5px] font-semibold mt-0.5 text-success tabular-nums">
                            +you get {formatCurrency(othersShare)}
                          </p>
                        ) : myShare > 0 ? (
                          <p className="text-[11.5px] font-semibold mt-0.5 text-accent tabular-nums">
                            -your share {formatCurrency(myShare)}
                          </p>
                        ) : (
                          <p className="text-[11.5px] font-medium mt-0.5 text-muted-foreground">not involved</p>
                        )}
                      </div>
                      <ChevronRight size={16} className="text-muted-foreground opacity-70 shrink-0" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-dashed border-border bg-secondary/40 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
                      <span className="text-[11px] text-sage-gray">Participants:</span>
                      {shares.length > 0
                        ? shares.map((s, idx) => {
                            const isMe =
                              (currentUserId && s.userId?.toString() === currentUserId) ||
                              s.user === currentUserName;
                            return (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-card border border-border text-[10.5px] font-medium text-charcoal"
                              >
                                {isMe ? 'You' : s.user} · {formatCurrency(s.amount)}
                              </span>
                            );
                          })
                        : (expense.participants || []).map((p, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-card border border-border text-[10.5px] font-medium text-charcoal"
                            >
                              {p === currentUserName ? 'You' : p}
                            </span>
                          ))}
                    </div>

                    {modifiable && (
                      <div className="flex items-center gap-1 ml-auto shrink-0">
                        <button
                          className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingExpense(expense);
                          }}
                          title="Edit expense"
                        >
                          <Edit3 size={13} className="text-sage-gray" />
                        </button>
                        <button
                          className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteExpense(expense.id);
                          }}
                          title="Delete expense"
                        >
                          <Trash2 size={13} className="text-sage-gray" />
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

      {serverPageData.hasMore && (
        <div className="flex justify-center mt-3 mb-2">
          <button
            type="button"
            className={`${ui.btnSecondary} ${ui.btnSm}`}
            disabled={serverPageData.loadingMore}
            onClick={() => runServerFilter(serverPageData.page + 1, true)}
          >
            {serverPageData.loadingMore
              ? 'Loading more...'
              : `Load more (${filtered.length} of ${filteredTotalCount})`}
          </button>
        </div>
      )}

      <ExpenseDetailModal
        isOpen={!!viewingExpense}
        onClose={() => setViewingExpense(null)}
        expense={viewingExpense}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        isAdmin={isAdmin}
        canModify={viewingExpense ? canModifyExpense(viewingExpense) : false}
        onEdit={(exp) => setEditingExpense(exp)}
        onDelete={(id) => setConfirmDeleteExpense(id)}
        onExpenseUpdated={(updated) => {
          setViewingExpense(updated);
          setServerPageData((prev) =>
            prev.items
              ? { ...prev, items: prev.items.map((e) => (e.id === updated.id ? updated : e)) }
              : prev
          );
        }}
      />

      {(showAdd || !!editingExpense) && (
        <ExpenseFormModal
          key={editingExpense?.id || 'new-expense'}
          isOpen
          onClose={() => {
            setShowAdd(false);
            setEditingExpense(null);
          }}
          onSave={handleSaveExpense}
          expenseToEdit={editingExpense}
        />
      )}

      <RecurringExpensesModal isOpen={showRecurringModal} onClose={() => setShowRecurringModal(false)} />

      <ExpenseInsightsModal
        isOpen={showInsightsModal}
        onClose={() => setShowInsightsModal(false)}
        expenses={expenses}
        members={members}
        currentUserId={currentUserId}
      />

      <BalanceModal
        isOpen={showBalanceModal}
        onClose={() => setShowBalanceModal(false)}
        balances={balances}
        settlements={settlements}
        settlementPlan={settlementPlan}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        onSettleClick={(debt) => setActiveSettleDebt(debt)}
        onToggleSmart={handleToggleSmart}
        onOpenPlanModal={() => setShowPlanModal(true)}
        onDeleteSettlement={(stId) => setConfirmDeleteSettlement(stId)}
        onExplainUser={(userObj) => setExplainCounterparty(userObj)}
      />

      <BalanceExplainModal
        isOpen={!!explainCounterparty}
        onClose={() => setExplainCounterparty(null)}
        counterparty={explainCounterparty}
      />

      {activeSettleDebt && (
        <SettleModal
          key={activeSettleDebt.user?.id || activeSettleDebt.user?.name || 'settle'}
          isOpen
          onClose={() => setActiveSettleDebt(null)}
          debt={activeSettleDebt}
          members={members}
          onConfirm={handleRecordSettlement}
        />
      )}

      {showPlanModal && (
        <SmartSettlePlanModal
          key="smart-plan"
          isOpen
          onClose={() => setShowPlanModal(false)}
          plan={settlementPlan}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onConfirmPlan={handleConfirmSmartPlan}
        />
      )}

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
