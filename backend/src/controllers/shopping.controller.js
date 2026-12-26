import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as shoppingService from '../services/shopping.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const items = await shoppingService.getShoppingItems(getHouseholdId(req));
  res.status(200).json({ success: true, data: items });
});

export const getFrequent = catchAsync(async (req, res) => {
  const items = await shoppingService.getFrequentShoppingItems(getHouseholdId(req), {
    limit: Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 10)),
  });
  res.status(200).json({ success: true, data: items });
});

export const create = catchAsync(async (req, res) => {
  const { label, quantity, category } = req.body;
  const item = await shoppingService.addShoppingItem({
    label,
    quantity,
    category,
    userId: req.user._id,
    householdId: getHouseholdId(req),
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: item });
});

export const update = catchAsync(async (req, res) => {
  const item = await shoppingService.updateShoppingItem({
    itemId: req.params.id,
    householdId: getHouseholdId(req),
    updates: req.body,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: item });
});

export const claim = catchAsync(async (req, res) => {
  const item = await shoppingService.claimShoppingItem({
    itemId: req.params.id,
    userId: req.user._id,
    householdId: getHouseholdId(req),
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: item });
});

export const release = catchAsync(async (req, res) => {
  const item = await shoppingService.releaseShoppingItem({
    itemId: req.params.id,
    userId: req.user._id,
    householdId: getHouseholdId(req),
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: item });
});

export const toggle = catchAsync(async (req, res) => {
  const item = await shoppingService.toggleShoppingItem(
    req.params.id, req.user._id, getHouseholdId(req), req.emitSocket
  );
  res.status(200).json({ success: true, data: item });
});

export const remove = catchAsync(async (req, res) => {
  await shoppingService.removeShoppingItem(
    req.params.id, req.user._id, getHouseholdId(req), req.emitSocket
  );
  res.status(200).json({ success: true, message: 'Item removed.' });
});
