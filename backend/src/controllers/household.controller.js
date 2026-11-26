import catchAsync from '../utils/catchAsync.js';
import * as householdService from '../services/household.service.js';

export const create = catchAsync(async (req, res) => {
  const household = await householdService.createHousehold(req.user._id, req.body);
  res.status(201).json({ success: true, data: household });
});

export const getCurrent = catchAsync(async (req, res) => {
  const household = await householdService.getCurrentHousehold(req.user._id);
  res.status(200).json({ success: true, data: household });
});

export const update = catchAsync(async (req, res) => {
  const household = await householdService.updateHousehold(req.params.id, req.user._id, req.body);
  res.status(200).json({ success: true, data: household });
});

export const generateInvite = catchAsync(async (req, res) => {
  const result = await householdService.generateInviteCode(req.params.id, req.user._id);
  res.status(200).json({ success: true, data: result });
});

export const join = catchAsync(async (req, res) => {
  const household = await householdService.joinHousehold(req.user._id, req.body.inviteCode);
  res.status(200).json({ success: true, data: household });
});

export const removeMember = catchAsync(async (req, res) => {
  await householdService.removeMember(req.params.id, req.params.userId, req.user._id);
  res.status(200).json({ success: true, message: 'Member removed.' });
});

export const getBalances = catchAsync(async (req, res) => {
  const householdId = req.params.id === 'current' ? req.user.household : req.params.id;
  if (!householdId) {
    return res.status(200).json({
      success: true,
      data: { youOwe: 0, owedToYou: 0, netBalance: 0, youOweList: [], owedToYouList: [], allDebts: [] },
    });
  }
  const { calculateHouseholdBalances } = await import('../services/balance.service.js');
  const balances = await calculateHouseholdBalances(householdId, req.user._id);
  res.status(200).json({ success: true, data: balances });
});

export const getSettlementPlan = catchAsync(async (req, res) => {
  const householdId = req.params.id === 'current' ? req.user.household : req.params.id;
  if (!householdId) {
    return res.status(200).json({ success: true, data: { enabled: false, transactions: [] } });
  }
  const { calculateSmartSettlementPlan } = await import('../services/balance.service.js');
  const plan = await calculateSmartSettlementPlan(householdId);
  res.status(200).json({ success: true, data: plan });
});

export const executeSmartSettle = catchAsync(async (req, res) => {
  const householdId = req.params.id === 'current' ? req.user.household : req.params.id;
  const { executeSmartSettlementPlan } = await import('../services/settlement.service.js');
  const settlements = await executeSmartSettlementPlan({
    householdId,
    createdById: req.user._id,
    transactions: req.body.transactions,
    paymentMethod: req.body.paymentMethod || 'UPI',
    note: req.body.note || 'Smart settlement plan',
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: settlements });
});

export const toggleSmartSettlement = catchAsync(async (req, res) => {
  const householdId = req.params.id === 'current' ? req.user.household : req.params.id;
  const Household = (await import('../models/Household.js')).default;
  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  household.smartSettlementEnabled =
    req.body.enabled !== undefined ? !!req.body.enabled : !household.smartSettlementEnabled;
  await household.save();

  if (req.emitSocket) {
    req.emitSocket(householdId.toString(), 'household:updated', { smartSettlementEnabled: household.smartSettlementEnabled }, { room: true });
    req.emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  res.status(200).json({ success: true, data: { smartSettlementEnabled: household.smartSettlementEnabled } });
});

