import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as settlementService from '../services/settlement.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const settlements = await settlementService.getSettlements(getHouseholdId(req));
  res.status(200).json({ success: true, data: settlements });
});

export const create = catchAsync(async (req, res) => {
  const householdId = getHouseholdId(req);
  const { fromId, toId, amountPaise, amount, paymentMethod, note, proof } = req.body;
  const clientRequestId = req.headers['x-idempotency-key'] || req.body.clientRequestId;

  const parsedPaise =
    amountPaise !== undefined
      ? parseInt(amountPaise, 10)
      : Math.round(Number(amount) * 100);

  const settlement = await settlementService.recordSettlement({
    fromId: fromId || req.user._id,
    toId,
    amountPaise: parsedPaise,
    paymentMethod: paymentMethod || 'UPI',
    note: note || '',
    proof: proof || null,
    householdId,
    createdById: req.user._id,
    clientRequestId,
    emitSocket: req.emitSocket,
  });

  res.status(201).json({ success: true, data: settlement });
});

export const remove = catchAsync(async (req, res) => {
  await settlementService.deleteSettlement(
    req.params.id,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket
  );
  res.status(200).json({ success: true, message: 'Settlement deleted.' });
});
