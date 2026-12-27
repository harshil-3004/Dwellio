import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  Calendar,
  Check,
  Plus,
  Settings,
  ShieldCheck,
  FileText,
  Sparkles,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import api from '../utils/api';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { ui } from '../utils/styles';

function fmtPaise(paise) {
  const num = Number(paise || 0) / 100;
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: Math.abs(paise || 0) % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${num < 0 ? '-' : ''}₹${formatted}`;
}

function getCurrentMonthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function Rent() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useNotification();
  const { members, hasHousehold, loading: householdLoading, refetchAll, household } = useHousehold();
  const toast = useToast();

  const isAdmin = user?.role === 'Admin';
  const currentUserId = (user?.id || user?._id || '').toString();

  const [config, setConfig] = useState(null);
  const [cycles, setCycles] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Config modal
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [rentRupees, setRentRupees] = useState('');
  const [dueDay, setDueDay] = useState('1');
  const [payerId, setPayerId] = useState('');
  const [splitMode, setSplitMode] = useState('equal');
  const [customSharesRupees, setCustomSharesRupees] = useState({});
  const [vacantHandling, setVacantHandling] = useState('unallocated');
  const [saving, setSaving] = useState(false);

  // Preview / generate cycle
  const [cycleMonth, setCycleMonth] = useState(getCurrentMonthStr);
  const [previewVacantMode, setPreviewVacantMode] = useState('unallocated');
  const [previewData, setPreviewData] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [confirmingCycle, setConfirmingCycle] = useState(false);

  // Move dates modal
  const [editingMember, setEditingMember] = useState(null);
  const [moveInInput, setMoveInInput] = useState('');
  const [moveOutInput, setMoveOutInput] = useState('');

  // Move-out summary modal
  const [moveOutSummary, setMoveOutSummary] = useState(null);
  const [showMoveOutModal, setShowMoveOutModal] = useState(false);

  // Deposit modals
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depMemberId, setDepMemberId] = useState('');
  const [depAmount, setDepAmount] = useState('');
  const [depPaidDate, setDepPaidDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [depHeldBy, setDepHeldBy] = useState('Landlord');
  const [depNotes, setDepNotes] = useState('');

  const [deductionTarget, setDeductionTarget] = useState(null);
  const [dedReason, setDedReason] = useState('');
  const [dedAmount, setDedAmount] = useState('');

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundStatus, setRefundStatus] = useState('refunded');
  const [refundAmount, setRefundAmount] = useState('');

  const loadRentData = useCallback(async () => {
    if (!hasHousehold) {
      setLoading(false);
      return;
    }
    try {
      const [cfg, cyc, dep] = await Promise.all([
        api.get('/rent/config').catch(() => null),
        api.get('/rent/cycles').catch(() => []),
        api.get('/rent/deposits').catch(() => []),
      ]);
      setConfig(cfg);
      setCycles(Array.isArray(cyc) ? cyc : []);
      setDeposits(Array.isArray(dep) ? dep : []);
    } finally {
      setLoading(false);
    }
  }, [hasHousehold]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadRentData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadRentData]);

  useEffect(() => {
    if (!socket) return;
    const onConfig = (cfg) => setConfig(cfg);
    const onCycleCreated = (cyc) => setCycles((prev) => [cyc, ...prev.filter((c) => c.id !== cyc.id)]);
    const onCycleUpdated = (cyc) => setCycles((prev) => prev.map((c) => (c.id === cyc.id ? cyc : c)));
    const onDeposit = (dep) =>
      setDeposits((prev) => {
        const exists = prev.some((d) => d.id === dep.id);
        return exists ? prev.map((d) => (d.id === dep.id ? dep : d)) : [dep, ...prev];
      });

    socket.on('rent:config_updated', onConfig);
    socket.on('rent:cycle_created', onCycleCreated);
    socket.on('rent:cycle_updated', onCycleUpdated);
    socket.on('deposit:updated', onDeposit);
    return () => {
      socket.off('rent:config_updated', onConfig);
      socket.off('rent:cycle_created', onCycleCreated);
      socket.off('rent:cycle_updated', onCycleUpdated);
      socket.off('deposit:updated', onDeposit);
    };
  }, [socket]);

  function openConfigModal() {
    setRentRupees(config ? String(config.monthlyRentPaise / 100) : '');
    setDueDay(String(config?.dueDay || 1));
    setPayerId(config?.payerId || currentUserId || (members[0]?.id || members[0]?._id || ''));
    setSplitMode(config?.splitMode || 'equal');
    setVacantHandling(config?.vacantHandling || 'unallocated');
    const shareMap = {};
    (config?.memberShares || []).forEach((ms) => {
      shareMap[ms.userId] = String(ms.sharePaise / 100);
    });
    setCustomSharesRupees(shareMap);
    setShowConfigModal(true);
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    const monthlyRentPaise = Math.round(parseFloat(rentRupees) * 100);
    if (!Number.isInteger(monthlyRentPaise) || monthlyRentPaise <= 0) {
      toast.error('Enter a valid monthly rent');
      return;
    }

    const payload = {
      monthlyRentPaise,
      dueDay: parseInt(dueDay, 10) || 1,
      payerId: payerId || currentUserId,
      splitMode,
      vacantHandling,
    };

    if (splitMode === 'custom') {
      payload.memberShares = members.map((m) => {
        const uid = (m.id || m._id).toString();
        return {
          userId: uid,
          sharePaise: Math.round((parseFloat(customSharesRupees[uid]) || 0) * 100),
        };
      });
    }

    setSaving(true);
    try {
      const updated = await api.put('/rent/config', payload);
      setConfig(updated);
      toast.success('Rent settings saved');
      setShowConfigModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to save rent settings');
    } finally {
      setSaving(false);
    }
  }

  async function handlePreviewCycle(overrideVacant) {
    if (!config) {
      toast.info('Configure monthly rent first');
      return;
    }
    const mode = overrideVacant || previewVacantMode || config.vacantHandling || 'unallocated';
    try {
      const data = await api.post('/rent/cycles/preview', { month: cycleMonth, vacantHandling: mode });
      setPreviewVacantMode(mode);
      setPreviewData(data);
      setShowPreviewModal(true);
    } catch (err) {
      toast.error(err.message || 'Failed to preview rent cycle');
    }
  }

  async function handleConfirmCycle() {
    setConfirmingCycle(true);
    try {
      const created = await api.post('/rent/cycles/confirm', {
        month: cycleMonth,
        vacantHandling: previewVacantMode,
      });
      setCycles((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setShowPreviewModal(false);
      refetchAll();
      toast.success(`Rent cycle for ${cycleMonth} generated & linked to Expenses`);
    } catch (err) {
      toast.error(err.message || 'Failed to confirm rent cycle');
    } finally {
      setConfirmingCycle(false);
    }
  }

  async function handleToggleEntry(cycleId, userId, nextStatus) {
    try {
      const updated = await api.patch(`/rent/cycles/${cycleId}/entries/${userId}/pay`, { status: nextStatus });
      setCycles((prev) => prev.map((c) => (c.id === cycleId ? updated : c)));
      toast.success(`Marked rent as ${nextStatus}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    }
  }

  async function handleSaveMoveDates(e) {
    e.preventDefault();
    if (!editingMember || !household?.id) return;
    const targetId = (editingMember.id || editingMember._id).toString();
    try {
      await api.patch(`/households/${household.id}/members/${targetId}/move-dates`, {
        moveInDate: moveInInput || null,
        moveOutDate: moveOutInput || null,
      });
      await refetchAll();
      toast.success(`Updated move dates for ${editingMember.name}`);
      setEditingMember(null);
    } catch (err) {
      toast.error(err.message || 'Failed to update move dates');
    }
  }

  async function handleOpenMoveOutSummary(member) {
    const targetId = (member.id || member._id).toString();
    try {
      const summary = await api.get(`/rent/move-out-summary/${targetId}`);
      setMoveOutSummary(summary);
      setShowMoveOutModal(true);
    } catch (err) {
      toast.error(err.message || 'Failed to load move-out summary');
    }
  }

  async function handleCreateDeposit(e) {
    e.preventDefault();
    const amountPaise = Math.round(parseFloat(depAmount) * 100);
    if (!depMemberId || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      toast.error('Enter valid member and deposit amount');
      return;
    }
    try {
      const created = await api.post('/rent/deposits', {
        memberId: depMemberId,
        amountPaise,
        paidDate: depPaidDate,
        heldBy: depHeldBy,
        notes: depNotes,
      });
      setDeposits((prev) => [created, ...prev]);
      setShowDepositModal(false);
      setDepAmount('');
      setDepNotes('');
      toast.success('Deposit recorded (separate from expense balances)');
    } catch (err) {
      toast.error(err.message || 'Failed to add deposit');
    }
  }

  async function handleAddDeduction(e) {
    e.preventDefault();
    if (!deductionTarget) return;
    const amountPaise = Math.round(parseFloat(dedAmount) * 100);
    if (!dedReason.trim() || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      toast.error('Enter valid deduction reason and amount');
      return;
    }
    try {
      const updated = await api.post(`/rent/deposits/${deductionTarget.id}/deductions`, {
        reason: dedReason.trim(),
        amountPaise,
      });
      setDeposits((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setDeductionTarget(null);
      setDedReason('');
      setDedAmount('');
      toast.success('Deduction added');
    } catch (err) {
      toast.error(err.message || 'Failed to add deduction');
    }
  }

  async function handleUpdateRefund(e) {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      const payload = { refundStatus };
      if (refundStatus !== 'held' && refundAmount !== '') {
        payload.refundedAmountPaise = Math.round(parseFloat(refundAmount) * 100);
      }
      const updated = await api.patch(`/rent/deposits/${refundTarget.id}/refund`, payload);
      setDeposits((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setRefundTarget(null);
      toast.success('Refund status updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update refund');
    }
  }

  if (!householdLoading && !hasHousehold) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon="🏠"
          title="Join or create a household first"
          description="Monthly rent, pro-rating, and security deposits are scoped to your household."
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
            <h1 className={ui.pageTitle}>Rent & deposits</h1>
            <p className={ui.pageSub}>Pro-rated monthly rent & security deposit ledger</p>
          </div>
          {isAdmin && (
            <button type="button" className={ui.btnPrimary} onClick={openConfigModal}>
              <Settings size={15} /> {config ? 'Edit rent' : 'Set up rent'}
            </button>
          )}
        </div>

        {/* Summary Banner */}
        <div className="rounded-[22px] bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid border border-[var(--hero-border)] p-5 sm:p-6 mb-5 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[12.5px] font-medium text-[var(--hero-muted)]">Monthly rent</p>
            <p className="font-display text-[32px] sm:text-[38px] font-extrabold leading-[1.06] tracking-[-0.04em] text-white tabular-nums mt-0.5">
              {config ? fmtPaise(config.monthlyRentPaise) : 'Not configured'}
            </p>
            {config && (
              <p className="text-[12.5px] text-[var(--hero-muted)] mt-1.5">
                Due day {config.dueDay} · Paid by {config.payerName} · {config.splitMode} split
              </p>
            )}
          </div>

          {isAdmin && config && (
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="month"
                aria-label="Select rent cycle month"
                value={cycleMonth}
                onChange={(e) => setCycleMonth(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-[12px] bg-white/14 text-white text-[13px] font-medium border border-white/25 outline-none focus:border-white [color-scheme:dark]"
              />
              <button
                type="button"
                onClick={() => handlePreviewCycle(config.vacantHandling)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[12px] bg-white text-[#0F4C45] text-[13.5px] font-bold cursor-pointer hover:bg-[#F2F5F4] transition-colors"
              >
                <Sparkles size={15} /> Preview &amp; generate
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start mb-4">

        {/* Members Move-in / Move-out */}
        <div className={`${ui.card} mb-3`}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>
              <Calendar size={14} className="text-sage-gray" /> Members &amp; Stay Dates
            </span>
          </div>
          {(members || []).map((m) => {
            const mId = (m.id || m._id).toString();
            const shareObj = config?.memberShares?.find((s) => s.userId === mId);
            return (
              <div key={mId} className={ui.cardRow}>
                <Avatar name={m.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-charcoal truncate">
                    {mId === currentUserId ? 'You' : m.name}
                    {shareObj && (
                      <span className="text-[11px] font-semibold text-forest ml-1.5">
                        {fmtPaise(shareObj.sharePaise)}/mo
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-sage-gray">
                    {m.moveInDate ? `In: ${m.moveInDate}` : 'Full month'}
                    {m.moveOutDate ? ` · Out: ${m.moveOutDate}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    className={`${ui.btnSecondary} ${ui.btnSm} !text-[11px]`}
                    onClick={() => handleOpenMoveOutSummary(m)}
                  >
                    <FileText size={12} /> Summary
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      className={`${ui.btnGhost} ${ui.btnSm} !text-[11px]`}
                      onClick={() => {
                        setEditingMember(m);
                        setMoveInInput(m.moveInDate || '');
                        setMoveOutInput(m.moveOutDate || '');
                      }}
                    >
                      Dates
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Confirmed Rent Cycles */}
        <div className={`${ui.card} mb-3`}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>
              <Building2 size={14} className="text-sage-gray" /> Rent Cycles ({cycles.length})
            </span>
          </div>
          {loading ? (
            <p className="text-[12.5px] text-sage-gray text-center py-6">Loading rent cycles...</p>
          ) : cycles.length === 0 ? (
            <p className="text-[12.5px] text-sage-gray text-center py-6">
              No rent cycles generated yet. Preview a month above to post it once.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {cycles.map((cyc) => (
                <div key={cyc.id} className="p-4">
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <div>
                      <p className="text-[14px] font-bold text-charcoal">{cyc.month}</p>
                      <p className="text-[11px] text-sage-gray">
                        {cyc.daysInMonth} days · Allocated {fmtPaise(cyc.allocatedTotalPaise)}
                        {cyc.unallocatedPaise > 0 ? ` · Unallocated ${fmtPaise(cyc.unallocatedPaise)}` : ''}
                        {cyc.linkedExpenseId ? ' · Linked to Expenses' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {cyc.entries.map((entry) => {
                      const canToggle = isAdmin || entry.userId === currentUserId;
                      const isPaid = entry.status === 'paid';
                      return (
                        <div
                          key={entry.userId}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-secondary/50 border border-border flex-wrap"
                        >
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-semibold text-charcoal truncate">
                              {entry.userId === currentUserId ? 'You' : entry.userName}
                              <span className="text-[11px] font-normal text-sage-gray ml-1.5">
                                ({entry.daysStayed}/{cyc.daysInMonth} days)
                              </span>
                            </p>
                            {entry.vacantSharePaise > 0 && (
                              <p className="text-[10.5px] text-sage-gray">
                                Base {fmtPaise(entry.proratedPaise)} + vacant share {fmtPaise(entry.vacantSharePaise)}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[13px] font-bold text-charcoal">{fmtPaise(entry.totalPaise)}</span>
                            <button
                              type="button"
                              disabled={!canToggle}
                              onClick={() => handleToggleEntry(cyc.id, entry.userId, isPaid ? 'pending' : 'paid')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer disabled:cursor-default ${
                                isPaid ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'
                              }`}
                            >
                              {isPaid && <Check size={11} />}
                              {isPaid ? 'Paid' : 'Pending'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Security Deposits (separate from expense balances) */}
        </div>

        <div className={ui.card}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>
              <ShieldCheck size={14} className="text-sage-gray" /> Security Deposits
            </span>
            {isAdmin && (
              <button
                type="button"
                className={ui.cardHeaderAction}
                onClick={() => {
                  setDepMemberId(members[0]?.id || members[0]?._id || '');
                  setShowDepositModal(true);
                }}
              >
                <Plus size={12} /> Record deposit
              </button>
            )}
          </div>
          <p className="px-4 py-2 text-[11px] text-sage-gray bg-secondary/40 border-b border-border">
            Deposits are tracked separately and never affect shared expense balances.
          </p>
          {deposits.length === 0 ? (
            <p className="text-[12.5px] text-sage-gray text-center py-6">No deposits recorded yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {deposits.map((dep) => (
                <div key={dep.id} className="p-4">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <p className="text-[13.5px] font-bold text-charcoal">
                        {dep.memberId === currentUserId ? 'You' : dep.memberName} · {fmtPaise(dep.amountPaise)}
                      </p>
                      <p className="text-[11px] text-sage-gray mt-0.5">
                        Paid {dep.paidDate} · Held by {dep.heldBy}
                        {dep.notes ? ` · ${dep.notes}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold capitalize ${
                        dep.refundStatus === 'refunded'
                          ? 'bg-success/15 text-success'
                          : dep.refundStatus === 'partially_refunded'
                          ? 'bg-warning/15 text-warning'
                          : 'bg-secondary text-sage-gray'
                      }`}
                    >
                      {dep.refundStatus.replace('_', ' ')}
                    </span>
                  </div>

                  {dep.deductions?.length > 0 && (
                    <div className="mt-2 p-2.5 rounded-lg bg-secondary/50 border border-border flex flex-col gap-1">
                      {dep.deductions.map((ded, idx) => (
                        <div key={idx} className="flex justify-between text-[11.5px]">
                          <span className="text-charcoal">{ded.reason}</span>
                          <span className="font-bold text-terracotta">-{fmtPaise(ded.amountPaise)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 mt-2.5 flex-wrap">
                    <span className="text-[11.5px] font-semibold text-forest">
                      Net refundable: {fmtPaise(dep.netRefundablePaise)}
                      {dep.refundedAmountPaise > 0 ? ` · Refunded: ${fmtPaise(dep.refundedAmountPaise)}` : ''}
                    </span>
                    {isAdmin && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          className={`${ui.btnSecondary} ${ui.btnSm} !text-[11px]`}
                          onClick={() => setDeductionTarget(dep)}
                        >
                          + Deduction
                        </button>
                        <button
                          type="button"
                          className={`${ui.btnSecondary} ${ui.btnSm} !text-[11px]`}
                          onClick={() => {
                            setRefundTarget(dep);
                            setRefundStatus(dep.refundStatus === 'held' ? 'refunded' : dep.refundStatus);
                            setRefundAmount(String(dep.netRefundablePaise / 100));
                          }}
                        >
                          Refund status
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {/* Rent Config Modal */}
      <Modal isOpen={showConfigModal} onClose={() => setShowConfigModal(false)} title="Monthly Rent Settings">
        <form onSubmit={handleSaveConfig} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={ui.label}>Monthly Rent (₹)</label>
              <input
                type="number"
                step="0.01"
                className={ui.input}
                value={rentRupees}
                onChange={(e) => setRentRupees(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={ui.label}>Due Day (1–31)</label>
              <input
                type="number"
                min="1"
                max="31"
                className={ui.input}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className={ui.label}>Paid to Landlord by</label>
            <select className={ui.input} value={payerId} onChange={(e) => setPayerId(e.target.value)}>
              {members.map((m) => (
                <option key={m.id || m._id} value={m.id || m._id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={ui.label}>Share Mode</label>
            <div className="flex gap-2">
              {['equal', 'custom'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`${ui.chipBase} capitalize ${splitMode === mode ? ui.chipActive : ui.chipInactive}`}
                  onClick={() => setSplitMode(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {splitMode === 'custom' && (
            <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-2">
              {members.map((m) => {
                const uid = (m.id || m._id).toString();
                return (
                  <div key={uid} className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-medium text-charcoal">{m.name}</span>
                    <input
                      type="number"
                      step="0.01"
                      className={`${ui.input} !w-28 !py-1 !text-[12px]`}
                      placeholder="₹ Share"
                      value={customSharesRupees[uid] || ''}
                      onChange={(e) =>
                        setCustomSharesRupees((prev) => ({ ...prev, [uid]: e.target.value }))
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <label className={ui.label}>Vacant Days Handling</label>
            <div className="flex gap-2 flex-wrap">
              {[
                { key: 'unallocated', label: 'Leave unallocated' },
                { key: 'split', label: 'Split among staying members' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`${ui.chipBase} ${vacantHandling === opt.key ? ui.chipActive : ui.chipInactive}`}
                  onClick={() => setVacantHandling(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className={`${ui.btnPrimary} py-2.5`} disabled={saving}>
            {saving ? 'Saving...' : 'Save Rent Config'}
          </button>
        </form>
      </Modal>

      {/* Preview & Confirm Cycle Modal */}
      <Modal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        title={`Preview Rent · ${cycleMonth}`}
        size="md"
      >
        {previewData && (
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="text-[12px] text-sage-gray font-semibold">Vacant days:</span>
              {['unallocated', 'split'].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`${ui.chipBase} !text-[11px] ${previewVacantMode === m ? ui.chipActive : ui.chipInactive}`}
                  onClick={() => handlePreviewCycle(m)}
                >
                  {m === 'split' ? 'Split among others' : 'Leave unallocated'}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-border overflow-hidden divide-y divide-border mb-3">
              {previewData.entries.map((e) => (
                <div key={e.userId} className="p-3 bg-card flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-charcoal">{e.userName}</p>
                    <p className="text-[11px] text-sage-gray">
                      {e.daysStayed}/{previewData.daysInMonth} days · Base {fmtPaise(e.baseSharePaise)}
                      {e.vacantSharePaise > 0 ? ` · +${fmtPaise(e.vacantSharePaise)} vacant` : ''}
                    </p>
                  </div>
                  <span className="text-[14px] font-bold text-forest">{fmtPaise(e.totalPaise)}</span>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-secondary/60 border border-border text-[12px] flex flex-col gap-1 mb-4">
              <div className="flex justify-between">
                <span className="text-sage-gray">Allocated to members:</span>
                <strong>{fmtPaise(previewData.allocatedTotalPaise)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-sage-gray">Vacant total:</span>
                <strong>{fmtPaise(previewData.vacantTotalPaise)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-sage-gray">Unallocated:</span>
                <strong>{fmtPaise(previewData.unallocatedPaise)}</strong>
              </div>
            </div>

            {previewData.alreadyGenerated ? (
              <p className="text-[12.5px] font-semibold text-warning text-center">
                Rent cycle for {cycleMonth} has already been generated.
              </p>
            ) : (
              <button
                type="button"
                className={`${ui.btnPrimary} w-full py-2.5`}
                disabled={confirmingCycle}
                onClick={handleConfirmCycle}
              >
                {confirmingCycle ? 'Generating...' : `Confirm & Post ${cycleMonth} Rent`}
              </button>
            )}
          </div>
        )}
      </Modal>

      {/* Move Dates Modal */}
      <Modal
        isOpen={!!editingMember}
        onClose={() => setEditingMember(null)}
        title={`Stay dates · ${editingMember?.name || ''}`}
        size="sm"
      >
        <form onSubmit={handleSaveMoveDates} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Move-in date (optional)</label>
            <input type="date" className={ui.input} value={moveInInput} onChange={(e) => setMoveInInput(e.target.value)} />
          </div>
          <div>
            <label className={ui.label}>Move-out date (optional)</label>
            <input type="date" className={ui.input} value={moveOutInput} onChange={(e) => setMoveOutInput(e.target.value)} />
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-2.5`}>
            Save Dates
          </button>
        </form>
      </Modal>

      {/* Move-Out Summary Modal */}
      <Modal
        isOpen={showMoveOutModal}
        onClose={() => setShowMoveOutModal(false)}
        title={`Move-out Summary · ${moveOutSummary?.member?.name || ''}`}
        size="sm"
      >
        {moveOutSummary && (
          <div className="flex flex-col gap-2 text-[12.5px]">
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-sage-gray">Month</span>
              <strong>{moveOutSummary.month}</strong>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-sage-gray">
                Pro-rated rent ({moveOutSummary.proratedRent?.daysStayed ?? 0}/
                {moveOutSummary.proratedRent?.daysInMonth ?? 30}d)
              </span>
              <strong>
                {fmtPaise(moveOutSummary.proratedRent?.totalPaise || 0)}{' '}
                <span className="text-[10.5px] font-normal text-sage-gray">
                  ({moveOutSummary.proratedRent?.confirmed ? moveOutSummary.proratedRent.status : 'preview'})
                </span>
              </strong>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-sage-gray">Unsettled ledger balance</span>
              <strong
                className={
                  moveOutSummary.unsettledLedgerBalancePaise >= 0 ? 'text-success' : 'text-terracotta'
                }
              >
                {moveOutSummary.unsettledLedgerBalancePaise > 0 ? '+' : ''}
                {fmtPaise(moveOutSummary.unsettledLedgerBalancePaise)}
              </strong>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-sage-gray">Deposit paid</span>
              <strong>{fmtPaise(moveOutSummary.deposit.totalPaidPaise)}</strong>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-sage-gray">Deposit deductions</span>
              <strong className="text-terracotta">-{fmtPaise(moveOutSummary.deposit.totalDeductionsPaise)}</strong>
            </div>
            <div className="flex justify-between py-2.5 px-3 mt-1 rounded-xl bg-forest/10">
              <span className="font-bold text-charcoal">Final refund</span>
              <strong className="text-[16px] text-forest">{fmtPaise(moveOutSummary.finalRefundPaise)}</strong>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Deposit Modal */}
      <Modal isOpen={showDepositModal} onClose={() => setShowDepositModal(false)} title="Record Security Deposit" size="sm">
        <form onSubmit={handleCreateDeposit} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Member</label>
            <select className={ui.input} value={depMemberId} onChange={(e) => setDepMemberId(e.target.value)} required>
              {members.map((m) => (
                <option key={m.id || m._id} value={m.id || m._id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={ui.label}>Amount (₹)</label>
              <input type="number" step="0.01" className={ui.input} value={depAmount} onChange={(e) => setDepAmount(e.target.value)} required />
            </div>
            <div>
              <label className={ui.label}>Date paid</label>
              <input type="date" className={ui.input} value={depPaidDate} onChange={(e) => setDepPaidDate(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className={ui.label}>Held by</label>
            <input className={ui.input} value={depHeldBy} onChange={(e) => setDepHeldBy(e.target.value)} />
          </div>
          <div>
            <label className={ui.label}>Notes (optional)</label>
            <input className={ui.input} value={depNotes} onChange={(e) => setDepNotes(e.target.value)} />
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-2.5`}>
            Save Deposit
          </button>
        </form>
      </Modal>

      {/* Add Deduction Modal */}
      <Modal isOpen={!!deductionTarget} onClose={() => setDeductionTarget(null)} title="Add Deposit Deduction" size="sm">
        <form onSubmit={handleAddDeduction} className="flex flex-col gap-3">
          <input className={ui.input} placeholder="Reason (e.g. Painting, Broken lock)" value={dedReason} onChange={(e) => setDedReason(e.target.value)} required />
          <input type="number" step="0.01" className={ui.input} placeholder="Amount (₹)" value={dedAmount} onChange={(e) => setDedAmount(e.target.value)} required />
          <button type="submit" className={`${ui.btnPrimary} py-2.5`}>
            Add Deduction
          </button>
        </form>
      </Modal>

      {/* Update Refund Modal */}
      <Modal isOpen={!!refundTarget} onClose={() => setRefundTarget(null)} title="Update Refund Status" size="sm">
        <form onSubmit={handleUpdateRefund} className="flex flex-col gap-3">
          <select className={ui.input} value={refundStatus} onChange={(e) => setRefundStatus(e.target.value)}>
            <option value="held">Held</option>
            <option value="partially_refunded">Partially Refunded</option>
            <option value="refunded">Refunded</option>
          </select>
          {refundStatus !== 'held' && (
            <input type="number" step="0.01" className={ui.input} placeholder="Refunded amount (₹)" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
          )}
          <button type="submit" className={`${ui.btnPrimary} py-2.5`}>
            Update Status
          </button>
        </form>
      </Modal>
    </div>
  );
}
