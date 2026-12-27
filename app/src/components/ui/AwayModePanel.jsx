import { useState } from 'react';
import { Plane, Plus, Edit3, Trash2, Settings } from 'lucide-react';
import { useHousehold } from '../../context/HouseholdContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Avatar from './Avatar';
import Modal from './Modal';
import { EXPENSE_CATEGORIES } from '../../utils/constants';
import { getLocalDateStr } from '../../utils/helpers';
import { ui } from '../../utils/styles';

export default function AwayModePanel() {
  const { user } = useAuth();
  const {
    household,
    awayPeriods,
    addAwayPeriod,
    updateAwayPeriod,
    cancelAwayPeriod,
    updateCategorySkipAway,
  } = useHousehold();
  const toast = useToast();

  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';
  const todayStr = getLocalDateStr(0);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(getLocalDateStr(3));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const skipMap = household?.categorySkipAway || {
    Rent: false,
    Groceries: true,
    Utilities: false,
    Internet: false,
    Food: true,
    Household: false,
    Transport: false,
    Other: false,
  };

  function openAdd() {
    setEditing(null);
    setStartDate(todayStr);
    setEndDate(getLocalDateStr(3));
    setNote('');
    setShowModal(true);
  }

  function openEdit(period) {
    setEditing(period);
    setStartDate(period.startDate);
    setEndDate(period.endDate);
    setNote(period.note || '');
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!startDate || !endDate) {
      toast.error('Select start and end dates');
      return;
    }
    if (endDate < startDate) {
      toast.error('End date cannot be earlier than start date');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateAwayPeriod(editing.id, { startDate, endDate, note: note.trim() });
        toast.success('Away dates updated');
      } else {
        await addAwayPeriod({ startDate, endDate, note: note.trim() });
        toast.success('Away Mode set');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to save away dates');
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel(id) {
    try {
      await cancelAwayPeriod(id);
      toast.info('Away Mode cancelled');
    } catch (err) {
      toast.error(err.message || 'Failed to cancel away period');
    }
  }

  async function handleToggleCategory(cat) {
    const next = { ...skipMap, [cat]: !skipMap[cat] };
    try {
      await updateCategorySkipAway(next);
      toast.success(`${cat}: ${next[cat] ? 'skip away members' : 'include away members'}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update away rule');
    }
  }

  return (
    <div className={`${ui.card} mb-2.5`}>
      <div className={ui.cardHeader}>
        <span className={ui.cardHeaderTitle}>
          <Plane size={14} className="text-sage-gray" /> Away Mode
        </span>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              className="text-[11px] font-semibold text-sage-gray hover:text-charcoal inline-flex items-center gap-1 cursor-pointer"
              onClick={() => setShowRules((p) => !p)}
              title="Configure category skip-away defaults"
            >
              <Settings size={12} /> Rules
            </button>
          )}
          <button type="button" className={ui.cardHeaderAction} onClick={openAdd}>
            <Plus size={12} /> Set away
          </button>
        </div>
      </div>

      {showRules && isAdmin && (
        <div className="px-4 py-3 border-b border-border bg-secondary/40">
          <p className="text-[11px] font-semibold text-sage-gray mb-2">
            Skip away members automatically by expense category:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {EXPENSE_CATEGORIES.map((cat) => {
              const on = Boolean(skipMap[cat]);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleToggleCategory(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    on
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-sage-gray border-border hover:border-forest'
                  }`}
                >
                  {cat}: {on ? 'Skip' : 'Include'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(awayPeriods || []).length === 0 ? (
        <div className="py-4 px-4 text-center">
          <p className="text-[12.5px] text-sage-gray">
            Everyone is home. Mark dates when traveling so chores and groceries skip you automatically.
          </p>
        </div>
      ) : (
        awayPeriods.map((p) => {
          const isOwner = currentUserId && p.userId === currentUserId;
          const canManage = isOwner || isAdmin;
          const isCurrent = p.startDate <= todayStr && p.endDate >= todayStr;
          return (
            <div key={p.id} className={ui.cardRow}>
              <Avatar name={p.userName} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[13px] font-medium text-charcoal truncate">
                    {isOwner ? 'You' : p.userName}
                  </p>
                  {isCurrent && (
                    <span className="px-1.5 py-0.5 rounded bg-warning/15 text-warning text-[10px] font-bold">
                      Away now
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-sage-gray">
                  {p.startDate} → {p.endDate}
                  {p.note ? ` · ${p.note}` : ''}
                </p>
              </div>
              {canManage && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                    onClick={() => openEdit(p)}
                    title="Edit away dates"
                  >
                    <Edit3 size={13} className="text-sage-gray" />
                  </button>
                  <button
                    type="button"
                    className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                    onClick={() => handleCancel(p.id)}
                    title="Cancel away mode"
                  >
                    <Trash2 size={13} className="text-danger" />
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Edit Away Dates' : 'Set Away Mode'}
        size="sm"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={ui.label}>Start date</label>
              <input
                type="date"
                className={ui.input}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={ui.label}>End date</label>
              <input
                type="date"
                className={ui.input}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <label className={ui.label}>Optional note</label>
            <input
              className={ui.input}
              placeholder="e.g. Visiting family / Work trip"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
            />
          </div>
          <p className="text-[11px] text-sage-gray leading-snug">
            Chores due in this window rotate to the next available flatmate. Categories marked &quot;Skip&quot; (like
            Groceries &amp; Food) will pre-deselect you.
          </p>
          <button type="submit" className={`${ui.btnPrimary} py-2.5`} disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Save Away Dates'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
