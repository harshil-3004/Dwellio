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
  const { name, amount, due, dueDate, daysLeft, status, payerId, participantIds, icon, recurringFrequency } = req.body;
  const bill = await billService.addBill({
    name,
    amount,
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

export const togglePaid = catchAsync(async (req, res) => {
  const recordExpense = Boolean(req.body?.recordExpense);
  const revertExpense = Boolean(req.body?.revertExpense);
  const bill = await billService.toggleBillPaid(
    req.params.id,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket,
    { recordExpense, revertExpense }
  );
  res.status(200).json({ success: true, data: bill });
});

