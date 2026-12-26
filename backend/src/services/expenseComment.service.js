import Expense from '../models/Expense.js';
import ExpenseComment from '../models/ExpenseComment.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { fanOutNotification } from './notification.service.js';

const COMMENT_POPULATE = [{ path: 'author', select: 'name color avatar' }];

function formatComment(doc) {
  const json = doc.toJSON();
  json.expenseId = (doc.expense?._id || doc.expense)?.toString();
  json.author = doc.author?.name || 'Former Member';
  json.authorId = (doc.author?._id || doc.author)?.toString();
  json.authorColor = doc.author?.color || null;
  json.authorAvatar = doc.author?.avatar || null;
  return json;
}

async function getInvolvedUserIds(expense, existingCommentAuthorIds = []) {
  const ids = new Set();
  if (expense.payer) ids.add((expense.payer._id || expense.payer).toString());
  if (expense.createdBy) ids.add((expense.createdBy._id || expense.createdBy).toString());
  for (const s of expense.shares || []) {
    if (s.user) ids.add((s.user._id || s.user).toString());
  }
  for (const p of expense.participants || []) {
    if (p) ids.add((p._id || p).toString());
  }
  for (const aId of existingCommentAuthorIds) {
    if (aId) ids.add(aId.toString());
  }
  return Array.from(ids);
}

/**
 * List active comments for an expense in chronological order.
 */
export async function getExpenseComments(expenseId, householdId) {
  const expense = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  }).select('_id');
  if (!expense) throw new AppError('Expense not found.', 404);

  const comments = await ExpenseComment.find({
    expense: expenseId,
    household: householdId,
    deletedAt: null,
  })
    .populate(COMMENT_POPULATE)
    .sort({ createdAt: 1 });

  return comments.map(formatComment);
}

/**
 * Add a comment to an expense thread, notify involved members, and emit live socket update.
 */
export async function addExpenseComment({ expenseId, householdId, authorId, body, emitSocket }) {
  const cleanBody = typeof body === 'string' ? body.trim() : '';
  if (!cleanBody) {
    throw new AppError('Comment text is required.', 400);
  }
  if (cleanBody.length > 1000) {
    throw new AppError('Comment cannot exceed 1000 characters.', 400);
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  });
  if (!expense) throw new AppError('Expense not found.', 404);

  const author = await User.findById(authorId);
  if (!author || author.isDeleted) throw new AppError('User not found.', 404);

  const priorAuthorIds = await ExpenseComment.distinct('author', {
    expense: expenseId,
    household: householdId,
    deletedAt: null,
  });

  const comment = await ExpenseComment.create({
    expense: expenseId,
    household: householdId,
    author: authorId,
    body: cleanBody,
  });

  const targetIds = await getInvolvedUserIds(expense, priorAuthorIds);
  const preview = cleanBody.length > 80 ? `${cleanBody.slice(0, 80)}...` : cleanBody;

  await fanOutNotification({
    actorId: authorId,
    actorName: author.name,
    householdId,
    type: 'expense',
    title: `💬 ${author.name} commented on "${expense.title}"`,
    message: preview,
    entityId: expense._id.toString(),
    entityType: 'expense',
    actionUrl: '/expenses',
    targetRecipientIds: targetIds,
    metadata: { commentId: comment._id.toString(), expenseId: expense._id.toString() },
    emitSocket,
  });

  const populated = await ExpenseComment.findById(comment._id).populate(COMMENT_POPULATE);
  const formatted = formatComment(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:comment_created', formatted, { room: true });
  }

  return formatted;
}

/**
 * Edit an expense comment (author only).
 */
export async function updateExpenseComment({ expenseId, commentId, householdId, userId, body, emitSocket }) {
  const cleanBody = typeof body === 'string' ? body.trim() : '';
  if (!cleanBody) {
    throw new AppError('Comment text is required.', 400);
  }
  if (cleanBody.length > 1000) {
    throw new AppError('Comment cannot exceed 1000 characters.', 400);
  }

  const comment = await ExpenseComment.findOne({
    _id: commentId,
    expense: expenseId,
    household: householdId,
    deletedAt: null,
  });
  if (!comment) throw new AppError('Comment not found.', 404);

  if (comment.author.toString() !== userId.toString()) {
    throw new AppError('Only the comment author can edit this comment.', 403);
  }

  comment.body = cleanBody;
  comment.editedAt = new Date();
  await comment.save();

  const populated = await ExpenseComment.findById(comment._id).populate(COMMENT_POPULATE);
  const formatted = formatComment(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:comment_updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Soft-delete an expense comment (author only).
 */
export async function deleteExpenseComment({ expenseId, commentId, householdId, userId, emitSocket }) {
  const comment = await ExpenseComment.findOne({
    _id: commentId,
    expense: expenseId,
    household: householdId,
    deletedAt: null,
  });
  if (!comment) throw new AppError('Comment not found.', 404);

  if (comment.author.toString() !== userId.toString()) {
    throw new AppError('Only the comment author can delete this comment.', 403);
  }

  comment.deletedAt = new Date();
  await comment.save();

  if (emitSocket) {
    emitSocket(
      householdId.toString(),
      'expense:comment_deleted',
      { id: commentId.toString(), expenseId: expenseId.toString() },
      { room: true }
    );
  }

  return { deleted: true };
}
