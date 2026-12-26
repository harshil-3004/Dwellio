import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as recurringService from '../services/recurringExpense.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const items = await recurringService.getRecurringExpenses(getHouseholdId(req));
  res.status(200).json({ success: true, data: items });
});

export const create = catchAsync(async (req, res) => {
  const householdId = getHouseholdId(req);
  const { title, category, amount, amountPaise, payerId, participantIds, splitType, shares, frequency, nextDueDate } =
    req.body;
  const item = await recurringService.createRecurringExpense({
    title,
    category,
    amount,
    amountPaise,
    payerId: payerId || req.user._id,
    participantIds,
    splitType,
    shares,
    frequency,
    nextDueDate,
    createdById: req.user._id,
    householdId,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: item });
});

export const toggle = catchAsync(async (req, res) => {
  const item = await recurringService.toggleRecurringExpense(req.params.id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, data: item });
});

export const trigger = catchAsync(async (req, res) => {
  const result = await recurringService.triggerRecurringExpense(
    req.params.id,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket
  );
  res.status(201).json({ success: true, data: result });
});

export const remove = catchAsync(async (req, res) => {
  await recurringService.deleteRecurringExpense(req.params.id, req.user._id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, message: 'Recurring expense deleted.' });
});
