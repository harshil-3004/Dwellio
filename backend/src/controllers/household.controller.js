import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import Household from '../models/Household.js';
import * as householdService from '../services/household.service.js';
import {
  calculateHouseholdBalances,
  calculateSmartSettlementPlan,
  explainBalance as explainBalanceService,
} from '../services/balance.service.js';
import { executeSmartSettlementPlan } from '../services/settlement.service.js';
import { updateCategorySkipAway as updateCategorySkipAwayService } from '../services/away.service.js';

/**
 * Resolve household ID ('current' or explicit ID) and enforce membership authorization.
 */
function resolveAuthorizedHouseholdId(req, { allowEmpty = false } = {}) {
  const userHouseholdId = req.user.household;
  if (!userHouseholdId) {
    if (allowEmpty) return null;
    throw new AppError('You are not a member of any household.', 400);
  }

  const paramId = req.params.id;
  if (!paramId || paramId === 'current') {
    return userHouseholdId;
  }

  if (!userHouseholdId.equals(paramId)) {
    throw new AppError('You are not authorized to access this household.', 403);
  }
  return userHouseholdId;
}

export const create = catchAsync(async (req, res) => {
  const household = await householdService.createHousehold(req.user._id, req.body);
  res.status(201).json({ success: true, data: household });
});

export const getCurrent = catchAsync(async (req, res) => {
  const household = await householdService.getCurrentHousehold(req.user._id);
  res.status(200).json({ success: true, data: household });
});

export const update = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const household = await householdService.updateHousehold(householdId, req.user._id, req.body, req.emitSocket);
  res.status(200).json({ success: true, data: household });
});

export const generateInvite = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const result = await householdService.generateInviteCode(householdId, req.user._id);
  res.status(200).json({ success: true, data: result });
});

export const previewInvite = catchAsync(async (req, res) => {
  const result = await householdService.previewInviteCode(req.query.code || '');
  res.status(200).json({ success: true, data: result });
});

export const join = catchAsync(async (req, res) => {
  const household = await householdService.joinHousehold(req.user._id, req.body.inviteCode, req.emitSocket);
  res.status(200).json({ success: true, data: household });
});

export const removeMember = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  await householdService.removeMember(householdId, req.params.userId, req.user._id, req.emitSocket);
  res.status(200).json({ success: true, message: 'Member removed.' });
});

export const updateMemberRole = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const members = await householdService.updateMemberRole(
    householdId,
    req.params.userId,
    req.body.role,
    req.user._id,
    req.emitSocket
  );
  res.status(200).json({ success: true, data: { members } });
});

export const updateMemberMoveDates = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const members = await householdService.updateMemberMoveDates(
    householdId,
    req.params.userId,
    { moveInDate: req.body.moveInDate, moveOutDate: req.body.moveOutDate },
    req.user._id,
    req.emitSocket
  );
  res.status(200).json({ success: true, data: { members } });
});

export const getBalances = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req, { allowEmpty: true });
  if (!householdId) {
    return res.status(200).json({
      success: true,
      data: {
        youOwe: 0,
        youOwePaise: 0,
        owedToYou: 0,
        owedToYouPaise: 0,
        netBalance: 0,
        netBalancePaise: 0,
        youOweList: [],
        owedToYouList: [],
        allDebts: [],
        memberSummaries: [],
        smartSettlementEnabled: false,
      },
    });
  }
  const balances = await calculateHouseholdBalances(householdId, req.user._id);
  res.status(200).json({ success: true, data: balances });
});

export const explainBalance = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const { counterpartyId } = req.query;
  const explanation = await explainBalanceService(householdId, req.user._id, counterpartyId);
  res.status(200).json({ success: true, data: explanation });
});

export const getSettlementPlan = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req, { allowEmpty: true });
  if (!householdId) {
    return res.status(200).json({
      success: true,
      data: {
        enabled: false,
        originalTransactionsCount: 0,
        optimizedTransactionsCount: 0,
        paymentsSaved: 0,
        transactions: [],
        originalDebts: [],
      },
    });
  }
  const plan = await calculateSmartSettlementPlan(householdId);
  res.status(200).json({ success: true, data: plan });
});

export const executeSmartSettle = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const batchClientRequestId = req.headers['x-idempotency-key'] || req.body.clientRequestId || null;
  const settlements = await executeSmartSettlementPlan({
    householdId,
    createdById: req.user._id,
    transactions: req.body.transactions,
    paymentMethod: req.body.paymentMethod || 'UPI',
    note: req.body.note || 'Smart settlement plan',
    batchClientRequestId,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: settlements });
});

export const toggleSmartSettlement = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  household.smartSettlementEnabled =
    req.body.enabled !== undefined ? Boolean(req.body.enabled) : !household.smartSettlementEnabled;
  await household.save();

  if (req.emitSocket) {
    req.emitSocket(
      householdId.toString(),
      'household:updated',
      { smartSettlementEnabled: household.smartSettlementEnabled },
      { room: true }
    );
    req.emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  res.status(200).json({
    success: true,
    data: { smartSettlementEnabled: household.smartSettlementEnabled },
  });
});

export const updateAwaySettings = catchAsync(async (req, res) => {
  const householdId = resolveAuthorizedHouseholdId(req);
  const categorySkipAway = await updateCategorySkipAwayService({
    householdId,
    requestingUser: req.user,
    categorySkipAway: req.body.categorySkipAway,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: { categorySkipAway } });
});
