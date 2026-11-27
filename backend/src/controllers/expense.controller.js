import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as expenseService from '../services/expense.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const expenses = await expenseService.getExpenses(getHouseholdId(req));
  res.status(200).json({ success: true, data: expenses });
});

export const create = catchAsync(async (req, res) => {
  const householdId = getHouseholdId(req);
  const { title, description, category, amount, amountPaise, payerId, splitType, participantIds, shares, receipt } =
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

export const settle = catchAsync(async (req, res) => {
  const expense = await expenseService.settleExpense(req.params.id, req.user._id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, data: expense });
});
