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
import './Chores.css';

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
      <div className="form-group">
        <label className="input-label">Task</label>
        <input
          autoFocus
          className="input"
          placeholder="What needs doing?"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
      </div>
      <div className="form-group">
        <label className="input-label">Assign to</label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {memberList.map((m) => {
            const mId = getMemberId(m);
            const isSelf = currentUserId ? mId === currentUserId : m.name === currentUserName;
            return (
              <button
                key={mId}
                type="button"
                className={`chip ${assigneeId === mId ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => setAssigneeId(mId)}
              >
                {isSelf ? 'You' : m.name}
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className="form-group">
          <label className="input-label">Schedule</label>
          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { key: 'today', label: 'Today' },
              { key: 'house', label: 'Household' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`chip ${section === opt.key ? 'chip--active' : 'chip--inactive'}`}
                onClick={() => setSection(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label className="input-label">Due date</label>
          <input
            type="date"
            className="input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </div>
      <button
        className="btn btn--primary"
        style={{ width: '100%', padding: 12 }}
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
    <motion.div layout className="chore-item" style={{ cursor: 'pointer' }} onClick={handleToggle}>
      <motion.div
        className={`chore-check ${chore.done ? 'chore-check--done' : ''}`}
        animate={justCompleted ? { scale: [1, 1.3, 1] } : {}}
        transition={{ duration: 0.3 }}
      >
        {chore.done && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
            <path d="M1 4l2.5 2.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </motion.div>
      <span className={`chore-label ${chore.done ? 'chore-label--done' : ''}`}>{chore.label}</span>
      <span style={{ fontSize: 11, color: 'var(--sage-gray)', marginRight: 4 }}>
        {isAssignedToUser ? 'You' : chore.assignee}
      </span>
      <Avatar name={chore.assignee || 'Roommate'} size="xs" />
      {canDelete && (
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          style={{ padding: 4, marginLeft: 2 }}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(chore.id);
          }}
          aria-label={`Delete ${chore.label}`}
          title="Delete chore"
        >
          <Trash2 size={13} style={{ color: 'var(--sage-gray)' }} />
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
      <div className="page">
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
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <div className="page-header">
          <div>
            <h1 className="page-header__title">Chores</h1>
            <p className="page-header__sub">
              {todayDone} of {todayTotal} done today
            </p>
          </div>
          <button className="btn btn--primary" onClick={() => setShowAdd(true)}>
            <Plus size={14} /> Add
          </button>
        </div>

        <div className="progress-bar" style={{ marginBottom: 16 }}>
          <div
            className="progress-bar__fill"
            style={{ width: todayTotal > 0 ? `${(todayDone / todayTotal) * 100}%` : '0%' }}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {[
            { key: 'today', label: 'Today' },
            { key: 'mine', label: 'My chores' },
            { key: 'house', label: 'Household' },
          ].map((t) => (
            <button
              key={t.key}
              className={`chip ${tab === t.key ? 'chip--active' : 'chip--inactive'}`}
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
          <div className="card">
            <div className="card__header">
              <span className="card__header-title">
                {tab === 'today' ? 'Today' : tab === 'mine' ? 'My chores' : 'Household chores'}
              </span>
              <span style={{ fontSize: 12, color: 'var(--sage-gray)' }}>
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
