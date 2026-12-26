import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as rentService from '../services/rent.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getConfig = catchAsync(async (req, res) => {
  const config = await rentService.getRentConfig(getHouseholdId(req));
  res.status(200).json({ success: true, data: config });
});

export const upsertConfig = catchAsync(async (req, res) => {
  const config = await rentService.upsertRentConfig({
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    ...req.body,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: config });
});

export const getCycles = catchAsync(async (req, res) => {
  const cycles = await rentService.getRentCycles(getHouseholdId(req));
  res.status(200).json({ success: true, data: cycles });
});

export const previewCycle = catchAsync(async (req, res) => {
  const preview = await rentService.previewRentCycle({
    householdId: getHouseholdId(req),
    month: req.body.month,
    vacantHandling: req.body.vacantHandling,
  });
  res.status(200).json({ success: true, data: preview });
});

export const confirmCycle = catchAsync(async (req, res) => {
  const cycle = await rentService.confirmRentCycle({
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    month: req.body.month,
    vacantHandling: req.body.vacantHandling,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: cycle });
});

export const toggleEntryStatus = catchAsync(async (req, res) => {
  const cycle = await rentService.toggleRentEntryStatus({
    cycleId: req.params.id,
    targetUserId: req.params.userId,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    status: req.body?.status,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: cycle });
});

export const getMoveOutSummary = catchAsync(async (req, res) => {
  const summary = await rentService.getMoveOutSummary({
    householdId: getHouseholdId(req),
    targetUserId: req.params.userId,
    month: req.query.month || null,
  });
  res.status(200).json({ success: true, data: summary });
});

export const getDeposits = catchAsync(async (req, res) => {
  const deposits = await rentService.getDeposits(getHouseholdId(req));
  res.status(200).json({ success: true, data: deposits });
});

export const createDeposit = catchAsync(async (req, res) => {
  const deposit = await rentService.createDeposit({
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    ...req.body,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: deposit });
});

export const addDeduction = catchAsync(async (req, res) => {
  const deposit = await rentService.addDepositDeduction({
    depositId: req.params.id,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    reason: req.body.reason,
    amountPaise: req.body.amountPaise,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: deposit });
});

export const updateRefund = catchAsync(async (req, res) => {
  const deposit = await rentService.updateDepositRefund({
    depositId: req.params.id,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    refundStatus: req.body.refundStatus,
    refundedAmountPaise: req.body.refundedAmountPaise,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: deposit });
});
