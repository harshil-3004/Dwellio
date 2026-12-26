import { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, MessageSquare, Send, Edit3, Trash2, X, Check } from 'lucide-react';
import { useHousehold } from '../../context/HouseholdContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../ui/Avatar';
import { ui } from '../../utils/styles';

export default function ExpenseCommentsSection({
  expense,
  currentUserId,
  isAdmin,
  onExpenseUpdated,
}) {
  const {
    fetchExpenseComments,
    addExpenseComment,
    updateExpenseComment,
    deleteExpenseComment,
    toggleExpenseDispute,
  } = useHousehold();
  const toast = useToast();

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingBody, setEditingBody] = useState('');

  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [togglingDispute, setTogglingDispute] = useState(false);

  const expenseId = expense?.id;
  const isCreator = currentUserId && expense?.createdById?.toString() === currentUserId;
  const isPayer = currentUserId && expense?.payerId?.toString() === currentUserId;
  const isParticipant =
    currentUserId &&
    ((expense?.shares || []).some((s) => s.userId?.toString() === currentUserId) ||
      (expense?.participantIds || []).some((id) => id?.toString() === currentUserId));

  const canFlagDispute = isAdmin || isCreator || isPayer || isParticipant;
  const canResolveDispute = isAdmin || isCreator || isPayer;

  useEffect(() => {
    if (!expenseId) return;
    let active = true;
    fetchExpenseComments(expenseId)
      .then((data) => {
        if (active && Array.isArray(data)) setComments(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [expenseId, fetchExpenseComments]);

  useEffect(() => {
    const onCreated = (e) => {
      const c = e.detail;
      if (c?.expenseId !== expenseId) return;
      setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
    };
    const onUpdated = (e) => {
      const c = e.detail;
      if (c?.expenseId !== expenseId) return;
      setComments((prev) => prev.map((x) => (x.id === c.id ? c : x)));
    };
    const onDeleted = (e) => {
      const p = e.detail;
      if (p?.expenseId !== expenseId) return;
      setComments((prev) => prev.filter((x) => x.id !== p.id));
    };
    const onDisputed = (e) => {
      const updated = e.detail;
      if (updated?.id === expenseId && onExpenseUpdated) {
        onExpenseUpdated(updated);
      }
    };

    window.addEventListener('dwellio:expense-comment-created', onCreated);
    window.addEventListener('dwellio:expense-comment-updated', onUpdated);
    window.addEventListener('dwellio:expense-comment-deleted', onDeleted);
    window.addEventListener('dwellio:expense-disputed', onDisputed);
    return () => {
      window.removeEventListener('dwellio:expense-comment-created', onCreated);
      window.removeEventListener('dwellio:expense-comment-updated', onUpdated);
      window.removeEventListener('dwellio:expense-comment-deleted', onDeleted);
      window.removeEventListener('dwellio:expense-disputed', onDisputed);
    };
  }, [expenseId, onExpenseUpdated]);

  async function handleAddComment(e) {
    e.preventDefault();
    if (!draft.trim() || posting) return;
    setPosting(true);
    try {
      const created = await addExpenseComment(expenseId, draft.trim());
      setComments((prev) => (prev.some((x) => x.id === created.id) ? prev : [...prev, created]));
      setDraft('');
    } catch (err) {
      toast.error(err.message || 'Failed to post comment');
    } finally {
      setPosting(false);
    }
  }

  async function handleSaveEdit(commentId) {
    if (!editingBody.trim()) return;
    try {
      const updated = await updateExpenseComment(expenseId, commentId, editingBody.trim());
      setComments((prev) => prev.map((x) => (x.id === commentId ? updated : x)));
      setEditingId(null);
      setEditingBody('');
      toast.success('Comment updated');
    } catch (err) {
      toast.error(err.message || 'Failed to edit comment');
    }
  }

  async function handleDelete(commentId) {
    try {
      await deleteExpenseComment(expenseId, commentId);
      setComments((prev) => prev.filter((x) => x.id !== commentId));
      toast.info('Comment deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete comment');
    }
  }

  async function handleFlagDispute() {
    setTogglingDispute(true);
    try {
      const updated = await toggleExpenseDispute(expenseId, true, disputeReason.trim());
      if (onExpenseUpdated) onExpenseUpdated(updated);
      setShowDisputeForm(false);
      setDisputeReason('');
      toast.info('Expense flagged as disputed');
    } catch (err) {
      toast.error(err.message || 'Failed to flag dispute');
    } finally {
      setTogglingDispute(false);
    }
  }

  async function handleResolveDispute() {
    setTogglingDispute(true);
    try {
      const updated = await toggleExpenseDispute(expenseId, false);
      if (onExpenseUpdated) onExpenseUpdated(updated);
      toast.success('Dispute marked resolved');
    } catch (err) {
      toast.error(err.message || 'Failed to resolve dispute');
    } finally {
      setTogglingDispute(false);
    }
  }

  return (
    <div className="mb-4">
      {/* Dispute Banner / Controls */}
      {expense.disputed ? (
        <div className="p-3 rounded-xl bg-warning/12 border border-warning/30 mb-3.5">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle size={15} className="text-warning shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-charcoal">
                  Disputed{expense.disputedBy ? ` by ${expense.disputedBy}` : ''}
                </p>
                {expense.disputeReason && (
                  <p className="text-[11.5px] text-sage-gray mt-0.5 break-words">{expense.disputeReason}</p>
                )}
                <p className="text-[10.5px] text-sage-gray mt-0.5">
                  Balances remain unchanged while under review.
                </p>
              </div>
            </div>
            {canResolveDispute && (
              <button
                type="button"
                className={`${ui.btnPrimary} ${ui.btnSm} !text-[11px] shrink-0`}
                onClick={handleResolveDispute}
                disabled={togglingDispute}
              >
                <CheckCircle2 size={12} /> Resolve
              </button>
            )}
          </div>
        </div>
      ) : canFlagDispute ? (
        <div className="mb-3.5">
          {!showDisputeForm ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-warning hover:underline cursor-pointer"
              onClick={() => setShowDisputeForm(true)}
            >
              <AlertTriangle size={12} /> Flag as disputed
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-2">
              <label className="text-[11px] font-semibold text-charcoal">
                Why is this expense disputed? (optional)
              </label>
              <input
                className={ui.input}
                placeholder="e.g. Double counted item or wrong split..."
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                maxLength={300}
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  className={`${ui.btnSecondary} ${ui.btnSm}`}
                  onClick={() => setShowDisputeForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg bg-warning text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                  onClick={handleFlagDispute}
                  disabled={togglingDispute}
                >
                  {togglingDispute ? 'Flagging...' : 'Flag dispute'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Comments Thread */}
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.5px] text-sage-gray mb-2">
        <MessageSquare size={12} />
        <span>Comments ({comments.length})</span>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {loading ? (
          <p className="text-[12px] text-sage-gray text-center py-4">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-[12px] text-sage-gray text-center py-4">
            No comments yet. Discuss questions or disputes here.
          </p>
        ) : (
          <div className="divide-y divide-border max-h-[220px] overflow-y-auto">
            {comments.map((c) => {
              const isAuthor = currentUserId && c.authorId === currentUserId;
              const isEditing = editingId === c.id;
              const timeStr = c.createdAt
                ? new Date(c.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                  })
                : '';
              return (
                <div key={c.id} className="p-3 flex gap-2.5 items-start">
                  <Avatar name={c.author} size="xs" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-charcoal truncate">
                        {isAuthor ? 'You' : c.author}
                        <span className="text-[10.5px] font-normal text-sage-gray ml-1.5">
                          {timeStr}
                          {c.editedAt ? ' · edited' : ''}
                        </span>
                      </span>
                      {isAuthor && !isEditing && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            className="p-1 rounded hover:bg-secondary text-sage-gray cursor-pointer"
                            onClick={() => {
                              setEditingId(c.id);
                              setEditingBody(c.body);
                            }}
                            title="Edit comment"
                          >
                            <Edit3 size={11} />
                          </button>
                          <button
                            type="button"
                            className="p-1 rounded hover:bg-secondary text-sage-gray hover:text-danger cursor-pointer"
                            onClick={() => handleDelete(c.id)}
                            title="Delete comment"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      )}
                    </div>
                    {isEditing ? (
                      <div className="flex gap-1.5 mt-1.5 items-center">
                        <input
                          className={`${ui.input} !py-1 !text-[12px] flex-1`}
                          value={editingBody}
                          onChange={(e) => setEditingBody(e.target.value)}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="p-1.5 rounded-lg bg-forest text-white cursor-pointer"
                          onClick={() => handleSaveEdit(c.id)}
                          aria-label="Save comment"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg bg-secondary text-charcoal cursor-pointer"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel edit"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-charcoal mt-0.5 break-words whitespace-pre-wrap">{c.body}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAddComment} className="flex gap-2 p-2.5 border-t border-border bg-secondary/40">
          <input
            className={`${ui.input} !py-1.5 !text-[12.5px] flex-1`}
            placeholder="Write a comment..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
          />
          <button
            type="submit"
            className={`${ui.btnPrimary} ${ui.btnSm} shrink-0`}
            disabled={!draft.trim() || posting}
            aria-label="Post comment"
          >
            <Send size={13} />
          </button>
        </form>
      </div>
    </div>
  );
}
