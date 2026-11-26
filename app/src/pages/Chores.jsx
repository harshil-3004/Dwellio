import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2 } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { ui } from '../utils/styles';

function AddChoreModal({ isOpen, onClose, onAdd, currentTab }) {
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

  const [label, setLabel] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [section, setSection] = useState('today');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const allIds = memberList.map(getMemberId);
    setLabel('');
    setAssigneeId(allIds.includes(currentUserId) ? currentUserId : allIds[0] || '');
    setSection(currentTab === 'house' ? 'house' : 'today');
    setDueDate(new Date().toISOString().split('T')[0]);
  }, [isOpen, memberList, currentUserId, currentTab]);

  async function handleAdd() {
    if (!label.trim()) return;
    setSubmitting(true);
    try {
      const assignedMember = memberList.find((m) => getMemberId(m) === assigneeId) || memberList[0];
      await onAdd({
        label: label.trim(),
        assignee: assignedMember?.name,
        assigneeId: getMemberId(assignedMember),
        section,
        dueDate: dueDate || new Date().toISOString().split('T')[0],
      });
      setLabel('');
      onClose();
    } catch {
      // Error handled by caller
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add chore">
      <div className={ui.formGroup}>
        <label className={ui.label}>Task</label>
        <input
          autoFocus
          className={ui.input}
          placeholder="What needs doing?"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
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
      <button
        className={`${ui.btnPrimary} w-full py-3`}
        onClick={handleAdd}
        disabled={!label.trim() || submitting}
      >
        {submitting ? 'Adding...' : 'Add chore'}
      </button>
    </Modal>
  );
}

function ChoreItem({ chore, onToggle, onDelete, canDelete, currentUserId, currentUserName }) {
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
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-150 ${
          chore.done ? 'bg-success border-success' : 'border-border'
        }`}
        animate={justCompleted ? { scale: [1, 1.3, 1] } : {}}
        transition={{ duration: 0.3 }}
      >
        {chore.done && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
            <path d="M1 4l2.5 2.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </motion.div>
      <span
        className={`text-[13px] flex-1 min-w-0 break-words transition-all duration-150 ${
          chore.done ? 'line-through text-sage-gray' : 'text-charcoal'
        }`}
      >
        {chore.label}
      </span>
      <span className="text-[11px] text-sage-gray mr-1 shrink-0">
        {isAssignedToUser ? 'You' : chore.assignee}
      </span>
      <Avatar name={chore.assignee || 'Roommate'} size="xs" />
      {canDelete && (
        <button
          type="button"
          className={`${ui.btnGhost} ${ui.btnSm} !p-1 ml-0.5`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(chore.id);
          }}
          aria-label={`Delete ${chore.label}`}
          title="Delete chore"
        >
          <Trash2 size={13} className="text-sage-gray" />
        </button>
      )}
    </motion.div>
  );
}

export default function Chores() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { chores, hasHousehold, loading, toggleChore, addChore, deleteChore } = useHousehold();
  const toast = useToast();
  const [tab, setTab] = useState('today');
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const currentUserName = user?.name || 'You';
  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';

  const canDeleteChore = (chore) => {
    if (isAdmin) return true;
    if (currentUserId && chore.creatorId?.toString() === currentUserId) return true;
    if (currentUserId && chore.assigneeId?.toString() === currentUserId) return true;
    return false;
  };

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

  async function handleAdd(chore) {
    try {
      await addChore(chore);
      toast.success('Chore added');
    } catch (err) {
      toast.error(err.message || 'Failed to add chore');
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
    <div className={ui.page}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>Chores</h1>
            <p className={ui.pageSub}>
              {todayDone} of {todayTotal} done today
            </p>
          </div>
          <button className={ui.btnPrimary} onClick={() => setShowAdd(true)}>
            <Plus size={14} /> Add
          </button>
        </div>

        <div className="h-1.5 rounded-full bg-secondary overflow-hidden mb-4">
          <div
            className="h-full rounded-full bg-forest transition-[width] duration-400"
            style={{ width: todayTotal > 0 ? `${(todayDone / todayTotal) * 100}%` : '0%' }}
          />
        </div>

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
                  onDelete={(id) => setConfirmDeleteId(id)}
                  canDelete={canDeleteChore(c)}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                />
              ))}
              {done.map((c) => (
                <ChoreItem
                  key={c.id}
                  chore={c}
                  onToggle={handleToggle}
                  onDelete={(id) => setConfirmDeleteId(id)}
                  canDelete={canDeleteChore(c)}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <AddChoreModal isOpen={showAdd} onClose={() => setShowAdd(false)} onAdd={handleAdd} currentTab={tab} />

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
