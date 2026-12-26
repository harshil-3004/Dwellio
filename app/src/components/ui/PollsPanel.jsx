import { useState, useEffect, useCallback } from 'react';
import { BarChart3, Plus, Check, Lock, Trash2, EyeOff, Clock, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import api from '../../utils/api';
import Modal from './Modal';
import { ui } from '../../utils/styles';

export default function PollsPanel() {
  const { user } = useAuth();
  const { socket } = useNotification();
  const toast = useToast();

  const currentUserId = (user?.id || user?._id || '').toString();
  const isAdmin = user?.role === 'Admin';

  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multipleChoice, setMultipleChoice] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [deadline, setDeadline] = useState('');
  const [creating, setCreating] = useState(false);

  const loadPolls = useCallback(async () => {
    try {
      const data = await api.get('/polls');
      if (Array.isArray(data)) setPolls(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadPolls();
    }, 0);
    return () => clearTimeout(t);
  }, [loadPolls]);

  useEffect(() => {
    if (!socket) return;
    const onCreated = (poll) => setPolls((prev) => [poll, ...prev.filter((p) => p.id !== poll.id)]);
    const onUpdated = (poll) =>
      setPolls((prev) =>
        prev.map((p) => {
          if (p.id !== poll.id) return p;
          if (!poll.anonymous) return poll;
          // Preserve viewer's own local hasVoted state when receiving anonymized broadcast
          const prevVoted = new Set(p.options.filter((o) => o.hasVoted).map((o) => o.id));
          return {
            ...poll,
            options: poll.options.map((o) => ({ ...o, hasVoted: prevVoted.has(o.id) })),
          };
        })
      );
    const onDeleted = ({ id }) => setPolls((prev) => prev.filter((p) => p.id !== id));

    socket.on('poll:created', onCreated);
    socket.on('poll:updated', onUpdated);
    socket.on('poll:closed', onUpdated);
    socket.on('poll:deleted', onDeleted);
    return () => {
      socket.off('poll:created', onCreated);
      socket.off('poll:updated', onUpdated);
      socket.off('poll:closed', onUpdated);
      socket.off('poll:deleted', onDeleted);
    };
  }, [socket]);

  async function handleCreate(e) {
    e.preventDefault();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!title.trim() || cleanOpts.length < 2) {
      toast.error('Enter a title and at least 2 options');
      return;
    }
    setCreating(true);
    try {
      const created = await api.post('/polls', {
        title: title.trim(),
        options: cleanOpts,
        multipleChoice,
        anonymous,
        deadline: deadline || null,
      });
      setPolls((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      setTitle('');
      setOptions(['', '']);
      setMultipleChoice(false);
      setAnonymous(false);
      setDeadline('');
      setShowCreate(false);
      toast.success('Poll created');
    } catch (err) {
      toast.error(err.message || 'Failed to create poll');
    } finally {
      setCreating(false);
    }
  }

  async function handleVote(poll, optionId) {
    if (poll.isClosed) return;
    let nextIds;
    if (poll.multipleChoice) {
      const current = poll.options.filter((o) => o.hasVoted).map((o) => o.id);
      nextIds = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      if (nextIds.length === 0) {
        toast.info('Select at least one option');
        return;
      }
    } else {
      nextIds = [optionId];
    }

    try {
      const updated = await api.post(`/polls/${poll.id}/vote`, { optionIds: nextIds });
      setPolls((prev) => prev.map((p) => (p.id === poll.id ? updated : p)));
    } catch (err) {
      toast.error(err.message || 'Vote failed');
    }
  }

  async function handleClose(pollId) {
    try {
      const updated = await api.patch(`/polls/${pollId}/close`);
      setPolls((prev) => prev.map((p) => (p.id === pollId ? updated : p)));
      toast.success('Poll closed');
    } catch (err) {
      toast.error(err.message || 'Failed to close poll');
    }
  }

  async function handleDelete(pollId) {
    try {
      await api.delete(`/polls/${pollId}`);
      setPolls((prev) => prev.filter((p) => p.id !== pollId));
      toast.info('Poll deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete poll');
    }
  }

  return (
    <div className={`${ui.card} mb-2.5`}>
      <div className={ui.cardHeader}>
        <span className={ui.cardHeaderTitle}>
          <BarChart3 size={14} className="text-sage-gray" /> Polls ({polls.length})
        </span>
        <button type="button" className={ui.cardHeaderAction} onClick={() => setShowCreate(true)}>
          <Plus size={12} /> New poll
        </button>
      </div>

      {loading ? (
        <p className="text-[12px] text-sage-gray text-center py-5">Loading polls...</p>
      ) : polls.length === 0 ? (
        <p className="text-[12.5px] text-sage-gray text-center py-5 px-4">
          No active polls yet. Start a vote for flat decisions, dinner plans, or house rules.
        </p>
      ) : (
        <div className="divide-y divide-border">
          {polls.map((poll) => {
            const canManage = isAdmin || (currentUserId && poll.createdById === currentUserId);
            return (
              <div key={poll.id} className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-charcoal break-words">{poll.title}</p>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                      <span className="text-[10.5px] text-sage-gray">by {poll.createdBy}</span>
                      {poll.anonymous && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-secondary text-sage-gray text-[10px] font-semibold">
                          <EyeOff size={9} /> Anonymous
                        </span>
                      )}
                      {poll.multipleChoice && (
                        <span className="px-1.5 py-0.5 rounded bg-forest/10 text-forest text-[10px] font-semibold">
                          Multi-select
                        </span>
                      )}
                      {poll.isClosed ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-terracotta/15 text-terracotta text-[10px] font-bold">
                          <Lock size={9} /> Closed
                        </span>
                      ) : poll.deadline ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-warning/15 text-warning text-[10px] font-semibold">
                          <Clock size={9} /> Ends {new Date(poll.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </span>
                      ) : null}
                      {poll.isTie && poll.totalVotes > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-warning/15 text-warning text-[10px] font-bold">
                          Tie
                        </span>
                      )}
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      {!poll.isClosed && (
                        <button
                          type="button"
                          onClick={() => handleClose(poll.id)}
                          className="p-1 rounded hover:bg-secondary text-sage-gray hover:text-charcoal cursor-pointer"
                          title="Close poll"
                        >
                          <Lock size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(poll.id)}
                        className="p-1 rounded hover:bg-secondary text-sage-gray hover:text-danger cursor-pointer"
                        title="Delete poll"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  {poll.options.map((opt) => {
                    const isWinner =
                      poll.isClosed &&
                      poll.totalVotes > 0 &&
                      poll.winnerOptionIds?.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={poll.isClosed}
                        onClick={() => handleVote(poll, opt.id)}
                        className={`relative overflow-hidden text-left px-3 py-2 rounded-lg border transition-colors ${
                          poll.isClosed ? 'cursor-default' : 'cursor-pointer hover:border-forest'
                        } ${
                          opt.hasVoted
                            ? 'border-forest bg-forest/8'
                            : isWinner
                            ? 'border-success bg-success/8'
                            : 'border-border bg-secondary/40'
                        }`}
                      >
                        <div
                          className={`absolute inset-y-0 left-0 pointer-events-none transition-all duration-300 ${
                            isWinner ? 'bg-success/15' : 'bg-forest/10'
                          }`}
                          style={{ width: `${opt.percentage || 0}%` }}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-2 text-[12px]">
                          <span className="flex items-center gap-1.5 font-medium text-charcoal min-w-0 truncate">
                            {opt.hasVoted && <Check size={12} className="text-forest shrink-0" />}
                            <span className="truncate">{opt.text}</span>
                            {isWinner && !poll.isTie && (
                              <span className="text-[10px] font-bold text-success shrink-0">Winner</span>
                            )}
                            {isWinner && poll.isTie && (
                              <span className="text-[10px] font-bold text-warning shrink-0">Tied</span>
                            )}
                          </span>
                          <span className="text-[11px] font-bold text-sage-gray shrink-0">
                            {opt.count} ({opt.percentage || 0}%)
                          </span>
                        </div>
                        {!poll.anonymous && opt.voters?.length > 0 && (
                          <p className="relative z-10 text-[10px] text-sage-gray mt-0.5 truncate">
                            {opt.voters.map((v) => v.name).join(', ')}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                <p className="text-[10.5px] text-sage-gray mt-2">
                  {poll.totalVotes} {poll.totalVotes === 1 ? 'vote' : 'votes'} · {poll.totalVoters}{' '}
                  {poll.totalVoters === 1 ? 'member' : 'members'} voted
                </p>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create Poll" size="sm">
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <div>
            <label className={ui.label}>Question / Title</label>
            <input
              className={ui.input}
              placeholder="e.g. Should we upgrade Wi-Fi plan?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className={`${ui.label} !mb-0`}>Options (2–6)</label>
            {options.map((opt, idx) => (
              <div key={idx} className="flex gap-1.5 items-center">
                <input
                  className={`${ui.input} !py-1.5 !text-[12.5px] flex-1`}
                  placeholder={`Option ${idx + 1}`}
                  value={opt}
                  onChange={(e) =>
                    setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  maxLength={120}
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    className="p-1.5 rounded-lg bg-secondary text-sage-gray hover:text-danger cursor-pointer"
                    onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove option"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            ))}
            {options.length < 6 && (
              <button
                type="button"
                className="text-[11.5px] font-semibold text-forest self-start hover:underline cursor-pointer"
                onClick={() => setOptions((prev) => [...prev, ''])}
              >
                + Add option
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2 p-3 rounded-xl bg-secondary/50 border border-border">
            <label className="flex items-center justify-between text-[12px] text-charcoal cursor-pointer">
              <span>Allow multiple choices</span>
              <input
                type="checkbox"
                checked={multipleChoice}
                onChange={(e) => setMultipleChoice(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between text-[12px] text-charcoal cursor-pointer">
              <span>Anonymous (hide voter names)</span>
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
              />
            </label>
          </div>

          <div>
            <label className={ui.label}>Optional deadline</label>
            <input
              type="datetime-local"
              className={ui.input}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          <button type="submit" className={`${ui.btnPrimary} py-2.5`} disabled={creating}>
            {creating ? 'Creating...' : 'Create Poll'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
