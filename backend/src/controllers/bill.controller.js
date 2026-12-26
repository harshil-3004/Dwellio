import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as billService from '../services/bill.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const bills = await billService.getBills(getHouseholdId(req));
  res.status(200).json({ success: true, data: bills });
});

export const create = catchAsync(async (req, res) => {
  const householdId = getHouseholdId(req);
  const {
    name,
    amount,
    amountPaise,
    billingType,
    needsAmount,
    due,
    dueDate,
    daysLeft,
    status,
    payerId,
    participantIds,
    icon,
    recurringFrequency,
  } = req.body;
  const bill = await billService.addBill({
    name,
    amount,
    amountPaise,
    billingType,
    needsAmount,
    due,
    dueDate,
    daysLeft,
    status,
    payerId: payerId || req.user._id,
    participantIds: participantIds || [],
    icon,
    recurringFrequency,
    householdId,
    actorId: req.user._id,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: bill });
});

export const update = catchAsync(async (req, res) => {
  const bill = await billService.updateBill(req.params.id, getHouseholdId(req), req.body, req.emitSocket);
  res.status(200).json({ success: true, data: bill });
});

export const remove = catchAsync(async (req, res) => {
  await billService.deleteBill(req.params.id, req.user._id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, message: 'Bill deleted successfully' });
});

export const setAmount = catchAsync(async (req, res) => {
  const bill = await billService.setBillAmount({
    billId: req.params.id,
    householdId: getHouseholdId(req),
    amountPaise: req.body.amountPaise,
    amount: req.body.amount,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: bill });
});

export const getHistory = catchAsync(async (req, res) => {
  const history = await billService.getBillHistory(req.params.id, getHouseholdId(req));
  res.status(200).json({ success: true, data: history });
});

export const getTrends = catchAsync(async (req, res) => {
  const trends = await billService.getBillTrends(getHouseholdId(req));
  res.status(200).json({ success: true, data: trends });
});

export const togglePaid = catchAsync(async (req, res) => {
  const recordExpense = Boolean(req.body?.recordExpense);
  const revertExpense = req.body?.revertExpense !== undefined ? Boolean(req.body.revertExpense) : true;
  const note = typeof req.body?.note === 'string' ? req.body.note : '';
  const bill = await billService.toggleBillPaid(
    req.params.id,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket,
    { recordExpense, revertExpense, note }
  );
  res.status(200).json({ success: true, data: bill });
});

