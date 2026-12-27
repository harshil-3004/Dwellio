import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Edit3, RotateCw, Award } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { ui } from '../utils/styles';

const FREQ_LABELS = {
  none: 'One-time',
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Bi-weekly',
};

function ChoreFormModal({ isOpen, onClose, onSave, currentTab, choreToEdit = null }) {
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

  const getMemberId = (m) => (m.id || m._id || m.name).toString();
  const allIds = memberList.map(getMemberId);

  const [label, setLabel] = useState(choreToEdit?.label || '');
  const [assigneeId, setAssigneeId] = useState(
    choreToEdit?.assigneeId?.toString() || (allIds.includes(currentUserId) ? currentUserId : allIds[0] || '')
  );
  const [section, setSection] = useState(
    choreToEdit?.section || (currentTab === 'house' ? 'house' : 'today')
  );
  const [dueDate, setDueDate] = useState(
    choreToEdit?.dueDate || new Date().toISOString().split('T')[0]
  );
  const [frequency, setFrequency] = useState(choreToEdit?.frequency || 'none');
  const [rotate, setRotate] = useState(Boolean(choreToEdit?.rotate));
  const [rotationPool, setRotationPool] = useState(
    choreToEdit?.rotationPool?.length > 0 ? choreToEdit.rotationPool : allIds
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSave() {
    if (!label.trim()) return;
    setSubmitting(true);
    try {
      const assignedMember = memberList.find((m) => getMemberId(m) === assigneeId) || memberList[0];
      await onSave({
        ...(choreToEdit?.id ? { id: choreToEdit.id } : {}),
        label: label.trim(),
        assignee: assignedMember?.name,
        assigneeId: getMemberId(assignedMember),
        section,
        dueDate: dueDate || new Date().toISOString().split('T')[0],
        frequency,
        rotate: frequency !== 'none' && rotate,
        rotationPool: frequency !== 'none' && rotate ? rotationPool : [],
      });
      onClose();
    } catch {
      // Error handled by caller
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={choreToEdit ? 'Edit chore' : 'Add chore'}>
      <div className={ui.formGroup}>
        <label className={ui.label}>Task</label>
        <input
          autoFocus
          className={ui.input}
          placeholder="What needs doing?"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSave()}
        />
      </div>
      <div className={ui.formGroup}>
        <label className={ui.label}>Assign to</label>
        <div className="flex gap-1.5 flex-wrap">
          {memberList.map((m) => {
            const mId = getMemberId(m);
            const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
            return (
              <button
                key={mId}
                type="button"
                className={`${ui.chipBase} ${assigneeId === mId ? ui.chipActive : ui.chipInactive}`}
                onClick={() => setAssigneeId(mId)}
              >
                {isSelf ? 'You' : m.name}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className={ui.formGroup}>
          <label className={ui.label}>Schedule</label>
          <div className="flex gap-1.5 flex-wrap">
            {[
              { key: 'today', label: 'Today' },
              { key: 'house', label: 'Household' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`${ui.chipBase} ${section === opt.key ? ui.chipActive : ui.chipInactive}`}
                onClick={() => setSection(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className={ui.formGroup}>
          <label className={ui.label}>Due date</label>
          <input
            type="date"
            className={ui.input}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </div>

      <div className={ui.formGroup}>
        <label className={ui.label}>Repeat & Auto-Rotation</label>
        <div className="flex gap-1.5 flex-wrap mb-2">
          {Object.entries(FREQ_LABELS).map(([k, text]) => (
            <button
              key={k}
              type="button"
              className={`${ui.chipBase} ${frequency === k ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setFrequency(k)}
            >
              {text}
            </button>
          ))}
        </div>

        {frequency !== 'none' && (
          <div className="p-3 rounded-xl bg-secondary/60 border border-border">
            <label className="flex items-center justify-between gap-2 cursor-pointer mb-2">
              <span className="text-[12px] font-semibold text-charcoal">
                Rotate automatically to next flatmate on completion
              </span>
              <input
                type="checkbox"
                checked={rotate}
                onChange={(e) => setRotate(e.target.checked)}
              />
            </label>
            {rotate && (
              <div className="flex gap-1.5 flex-wrap pt-1.5 border-t border-border">
                <span className="text-[11px] text-sage-gray w-full">Rotation pool:</span>
                {memberList.map((m) => {
                  const mId = getMemberId(m);
                  const inPool = rotationPool.includes(mId);
                  return (
                    <button
                      key={mId}
                      type="button"
                      className={`${ui.chipBase} !text-[11px] !px-2.5 !py-0.5 ${
                        inPool ? ui.chipActive : ui.chipInactive
                      }`}
                      onClick={() =>
                        setRotationPool((prev) =>
                          prev.includes(mId)
                            ? prev.length > 1
                              ? prev.filter((id) => id !== mId)
                              : prev
                            : [...prev, mId]
                        )
                      }
                    >
                      {mId === currentUserId ? 'You' : m.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <button
        className={`${ui.btnPrimary} w-full py-3`}
        onClick={handleSave}
        disabled={!label.trim() || submitting}
      >
        {submitting ? 'Saving...' : choreToEdit ? 'Save changes' : 'Add chore'}
      </button>
    </Modal>
  );
}

function ChoreItem({ chore, onToggle, onEdit, onDelete, canModify, currentUserId, currentUserName }) {
  const [justCompleted, setJustCompleted] = useState(false);

  function handleToggle() {
    if (!chore.done) {
      setJustCompleted(true);
      setTimeout(() => setJustCompleted(false), 600);
    }
    onToggle(chore.id);
  }

  const isAssignedToUser =
    (currentUserId && chore.assigneeId?.toString() === currentUserId) ||
    chore.assignee === currentUserName ||
    chore.assignee === 'You';

  return (
    <motion.div
      layout
      className="flex items-center gap-3 px-4 py-3 w-full text-left border-b border-border last:border-b-0 hover:bg-secondary cursor-pointer transition-colors"
      onClick={handleToggle}
    >
      <motion.div
        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-150 ${
          chore.done ? 'bg-success border-success' : 'border-border'
        }`}
        animate={justCompleted ? { scale: [1, 1.25, 1] } : {}}
        transition={{ duration: 0.28 }}
      >
        {chore.done && (
          <svg width="11" height="9" viewBox="0 0 10 8" fill="none">
            <path d="M1 4l2.5 2.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </motion.div>
      <div className="flex-1 min-w-0">
        <span
          className={`text-[13px] block break-words transition-all duration-150 ${
            chore.done ? 'line-through text-sage-gray' : 'text-charcoal'
          }`}
        >
          {chore.label}
        </span>
        {(chore.frequency && chore.frequency !== 'none') && (
          <span className="inline-flex items-center gap-1 text-[10.5px] text-forest font-semibold mt-0.5">
            <RotateCw size={10} />
            {FREQ_LABELS[chore.frequency]}
            {chore.rotate ? ' · Rotating' : ''}
          </span>
        )}
      </div>
      <span className={`text-[11px] mr-1 shrink-0 ${chore.unassigned || !chore.assigneeId ? 'text-warning font-semibold' : 'text-sage-gray'}`}>
        {chore.unassigned || !chore.assigneeId ? 'Unassigned' : isAssignedToUser ? 'You' : chore.assignee}
      </span>
      <Avatar name={chore.unassigned || !chore.assigneeId ? '?' : chore.assignee || 'Roommate'} size="xs" />
      {canModify && (
        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
            onClick={() => onEdit(chore)}
            aria-label={`Edit ${chore.label}`}
            title="Edit chore"
          >
            <Edit3 size={13} className="text-sage-gray" />
          </button>
          <button
            type="button"
            className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
            onClick={() => onDelete(chore.id)}
            aria-label={`Delete ${chore.label}`}
            title="Delete chore"
          >
            <Trash2 size={13} className="text-sage-gray" />
          </button>
        </div>
      )}
    </motion.div>
  );
}

export default function Chores() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { chores, members, hasHousehold, loading, toggleChore, addChore, updateChore, deleteChore } = useHousehold();
  const toast = useToast();
  const [tab, setTab] = useState('today');
  const [showAdd, setShowAdd] = useState(false);
  const [editingChore, setEditingChore] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const currentUserName = user?.name || 'You';
  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';

  const canModifyChore = (chore) => {
    if (isAdmin) return true;
    if (currentUserId && chore.creatorId?.toString() === currentUserId) return true;
    if (currentUserId && chore.assigneeId?.toString() === currentUserId) return true;
    return false;
  };

  const leaderboard = useMemo(() => {
    const counts = new Map();
    (members || []).forEach((m) => {
      const mId = (m.id || m._id).toString();
      counts.set(mId, { id: mId, name: m.name, count: 0 });
    });
    (chores || []).forEach((c) => {
      if (!c.done) return;
      const doneId = (c.completedById || c.assigneeId || '').toString();
      if (!doneId) return;
      const prev = counts.get(doneId) || { id: doneId, name: c.completedBy || c.assignee || 'Member', count: 0 };
      counts.set(doneId, { ...prev, count: prev.count + 1 });
    });
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [chores, members]);

  const filtered = chores.filter((c) => {
    if (tab === 'today') return c.section === 'today' || !c.section;
    if (tab === 'mine') {
      return (
        (currentUserId && c.assigneeId?.toString() === currentUserId) ||
        c.assignee === currentUserName ||
        c.assignee === 'You'
      );
    }
    return true;
  });

  const pending = filtered.filter((c) => !c.done);
  const done = filtered.filter((c) => c.done);
  const todayChores = chores.filter((c) => c.section === 'today' || !c.section);
  const todayDone = todayChores.filter((c) => c.done).length;
  const todayTotal = todayChores.length;

  async function handleToggle(id) {
    const chore = chores.find((c) => c.id === id);
    try {
      await toggleChore(id);
      if (chore && !chore.done) {
        toast.success(`"${chore.label}" completed!`);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update chore');
    }
  }

  async function handleSave(choreData) {
    try {
      if (choreData.id) {
        await updateChore(choreData);
        toast.success('Chore updated');
      } else {
        await addChore(choreData);
        toast.success('Chore added');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save chore');
      throw err;
    }
  }

  async function handleDelete() {
    if (!confirmDeleteId) return;
    try {
      await deleteChore(confirmDeleteId);
      setConfirmDeleteId(null);
      toast.success('Chore deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete chore');
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon="🏠"
          title="Join or create a household first"
          description="Chores and task assignments are scoped to your shared household."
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
            <h1 className={ui.pageTitle}>Chores</h1>
            <p className={ui.pageSub}>
              {todayDone} of {todayTotal} done today
            </p>
          </div>
          <button className={ui.btnPrimary} onClick={() => setShowAdd(true)}>
            <Plus size={16} /> Add chore
          </button>
        </div>

        <div className="h-2 rounded-full bg-secondary overflow-hidden mb-4">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-400"
            style={{ width: todayTotal > 0 ? `${(todayDone / todayTotal) * 100}%` : '0%' }}
          />
        </div>

        {leaderboard.some((m) => m.count > 0) && (
          <div className="flex items-center gap-2 flex-wrap px-4 py-3 rounded-[16px] bg-card border border-border mb-4">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground">
              <Award size={14} className="text-primary" /> Fairness
            </span>
            {leaderboard.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-[12px] font-semibold text-foreground"
              >
                <Avatar name={m.name} size="xs" />
                <span>{m.id === currentUserId ? 'You' : m.name}</span>
                <span className="text-primary font-bold tabular-nums">{m.count}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex gap-1.5 flex-wrap mb-4">
          {[
            { key: 'today', label: 'Today' },
            { key: 'mine', label: 'My chores' },
            { key: 'house', label: 'Household' },
          ].map((t) => (
            <button
              key={t.key}
              className={`${ui.chipBase} ${tab === t.key ? ui.chipActive : ui.chipInactive}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon="✓"
            title="Nothing needs your attention right now."
            description={
              tab === 'mine'
                ? "You don't have any pending chores assigned."
                : 'All chores in this section are complete.'
            }
            action="Add a chore"
            onAction={() => setShowAdd(true)}
          />
        ) : (
          <div className={ui.card}>
            <div className={ui.cardHeader}>
              <span className={ui.cardHeaderTitle}>
                {tab === 'today' ? 'Today' : tab === 'mine' ? 'My chores' : 'Household chores'}
              </span>
              <span className="text-[12px] text-sage-gray">
                {done.length}/{filtered.length} done
              </span>
            </div>
            <AnimatePresence mode="popLayout">
              {pending.map((c) => (
                <ChoreItem
                  key={c.id}
                  chore={c}
                  onToggle={handleToggle}
                  onEdit={(item) => setEditingChore(item)}
                  onDelete={(id) => setConfirmDeleteId(id)}
                  canModify={canModifyChore(c)}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                />
              ))}
              {done.map((c) => (
                <ChoreItem
                  key={c.id}
                  chore={c}
                  onToggle={handleToggle}
                  onEdit={(item) => setEditingChore(item)}
                  onDelete={(id) => setConfirmDeleteId(id)}
                  canModify={canModifyChore(c)}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      {(showAdd || editingChore) && (
        <ChoreFormModal
          key={editingChore?.id || `new_${tab}`}
          isOpen
          onClose={() => {
            setShowAdd(false);
            setEditingChore(null);
          }}
          onSave={handleSave}
          currentTab={tab}
          choreToEdit={editingChore}
        />
      )}

      <ConfirmDialog
        isOpen={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete chore?"
        message="This will remove the chore from your household list."
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
