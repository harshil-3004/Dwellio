import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Check } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import './Chores.css';

function AddChoreModal({ isOpen, onClose, onAdd, currentTab }) {
  const { members } = useHousehold();
  const { user } = useAuth();
  const currentUserName = user?.name || 'You';
  const memberList = members && members.length > 0 
    ? members 
    : [{ id: user?.id || 'self', name: currentUserName }];

  const [label, setLabel] = useState('');
  const [assignee, setAssignee] = useState(currentUserName);
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd() {
    if (!label.trim()) return;
    setSubmitting(true);
    try {
      const assignedMember = memberList.find(m => m.name === assignee);
      await onAdd({
        label: label.trim(),
        assignee,
        assigneeId: assignedMember?.id,
        section: currentTab === 'mine' ? 'today' : currentTab,
        dueDate: new Date().toISOString().split('T')[0],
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
        <input
          autoFocus
          className="input"
          placeholder="What needs doing?"
          value={label}
          onChange={e => setLabel(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
      </div>
      <div className="form-group">
        <label className="input-label">Assign to</label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {memberList.map(m => (
            <button
              key={m.id || m.name}
              className={`chip ${assignee === m.name ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setAssignee(m.name)}
            >
              {m.name === currentUserName ? 'You' : m.name}
            </button>
          ))}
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

function ChoreItem({ chore, onToggle, currentUserName }) {
  const [justCompleted, setJustCompleted] = useState(false);

  function handleToggle() {
    if (!chore.done) {
      setJustCompleted(true);
      setTimeout(() => setJustCompleted(false), 600);
    }
    onToggle(chore.id);
  }

  const isAssignedToUser = chore.assignee === currentUserName || chore.assignee === 'You';

  return (
    <motion.button
      layout
      className="chore-item"
      onClick={handleToggle}
      whileTap={{ scale: 0.98 }}
    >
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
      <span className={`chore-label ${chore.done ? 'chore-label--done' : ''}`}>
        {chore.label}
      </span>
      <span style={{ fontSize: 11, color: 'var(--sage-gray)', marginRight: 4 }}>
        {isAssignedToUser ? 'You' : chore.assignee}
      </span>
      <Avatar name={chore.assignee || 'Roommate'} size="xs" />
    </motion.button>
  );
}

export default function Chores() {
  const { user } = useAuth();
  const { chores, toggleChore, addChore } = useHousehold();
  const toast = useToast();
  const [tab, setTab] = useState('today');
  const [showAdd, setShowAdd] = useState(false);

  const currentUserName = user?.name || 'You';

  const filtered = chores.filter(c => {
    if (tab === 'today') return c.section === 'today' || !c.section;
    if (tab === 'mine') return c.assignee === currentUserName || c.assignee === 'You';
    return true; // 'house'
  });

  const pending = filtered.filter(c => !c.done);
  const done = filtered.filter(c => c.done);
  const todayChores = chores.filter(c => c.section === 'today' || !c.section);
  const todayDone = todayChores.filter(c => c.done).length;
  const todayTotal = todayChores.length;

  async function handleToggle(id) {
    const chore = chores.find(c => c.id === id);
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
    }
  }

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <div className="page-header">
          <div>
            <h1 className="page-header__title">Chores</h1>
            <p className="page-header__sub">{todayDone} of {todayTotal} done today</p>
          </div>
          <button className="btn btn--primary" onClick={() => setShowAdd(true)}>
            <Plus size={14} /> Add
          </button>
        </div>

        {/* Progress bar */}
        <div className="progress-bar" style={{ marginBottom: 16 }}>
          <div
            className="progress-bar__fill"
            style={{ width: todayTotal > 0 ? `${(todayDone / todayTotal) * 100}%` : '0%' }}
          />
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {[
            { key: 'today', label: 'Today' },
            { key: 'mine', label: 'My chores' },
            { key: 'house', label: 'Household' },
          ].map(t => (
            <button
              key={t.key}
              className={`chip ${tab === t.key ? 'chip--active' : 'chip--inactive'}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Chore list */}
        {filtered.length === 0 ? (
          <EmptyState
            icon="✓"
            title="Nothing needs your attention right now."
            description={tab === 'mine' ? "You don't have any pending chores assigned." : "All chores in this section are complete."}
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
              {pending.map(c => (
                <ChoreItem key={c.id} chore={c} onToggle={handleToggle} currentUserName={currentUserName} />
              ))}
              {done.map(c => (
                <ChoreItem key={c.id} chore={c} onToggle={handleToggle} currentUserName={currentUserName} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <AddChoreModal isOpen={showAdd} onClose={() => setShowAdd(false)} onAdd={handleAdd} currentTab={tab} />
    </div>
  );
}
