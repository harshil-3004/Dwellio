import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as expenseService from '../services/expense.service.js';
import * as expenseCommentService from '../services/expenseComment.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const { from, to, category, payerId, participantId, q, page, limit, paginated } = req.query;
  const result = await expenseService.getExpenses(getHouseholdId(req), {
    from,
    to,
    category,
    payerId,
    participantId,
    q,
    page,
    limit,
    paginated: paginated === '1' || paginated === 'true',
  });
  res.status(200).json({ success: true, data: result });
});

export const create = catchAsync(async (req, res) => {
  const householdId = getHouseholdId(req);
  const { title, description, category, amount, amountPaise, payerId, splitType, participantIds, shares, receipt, date } =
    req.body;
  const clientRequestId = req.headers['x-idempotency-key'] || req.body.clientRequestId;

  const expense = await expenseService.addExpense({
    title,
    description,
    category,
    amount,
    amountPaise,
    payerId: payerId || req.user._id,
    createdById: req.user._id,
    splitType,
    participantIds: participantIds || [],
    shares,
    receipt: receipt || null,
    date: date || null,
    clientRequestId,
    householdId,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: expense });
});

export const update = catchAsync(async (req, res) => {
  const expense = await expenseService.updateExpense(
    req.params.id,
    getHouseholdId(req),
    req.body,
    req.user._id,
    req.emitSocket
  );
  res.status(200).json({ success: true, data: expense });
});

export const remove = catchAsync(async (req, res) => {
  await expenseService.deleteExpense(req.params.id, req.user._id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, message: 'Expense deleted.' });
});

export const toggleDispute = catchAsync(async (req, res) => {
  const expense = await expenseService.toggleExpenseDispute({
    expenseId: req.params.id,
    householdId: getHouseholdId(req),
    userId: req.user._id,
    disputed: Boolean(req.body.disputed),
    reason: req.body.reason || '',
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: expense });
});

export const getComments = catchAsync(async (req, res) => {
  const comments = await expenseCommentService.getExpenseComments(req.params.id, getHouseholdId(req));
  res.status(200).json({ success: true, data: comments });
});

export const addComment = catchAsync(async (req, res) => {
  const comment = await expenseCommentService.addExpenseComment({
    expenseId: req.params.id,
    householdId: getHouseholdId(req),
    authorId: req.user._id,
    body: req.body.body,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: comment });
});

export const updateComment = catchAsync(async (req, res) => {
  const comment = await expenseCommentService.updateExpenseComment({
    expenseId: req.params.id,
    commentId: req.params.commentId,
    householdId: getHouseholdId(req),
    userId: req.user._id,
    body: req.body.body,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: comment });
});

export const deleteComment = catchAsync(async (req, res) => {
  await expenseCommentService.deleteExpenseComment({
    expenseId: req.params.id,
    commentId: req.params.commentId,
    householdId: getHouseholdId(req),
    userId: req.user._id,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, message: 'Comment deleted.' });
});
