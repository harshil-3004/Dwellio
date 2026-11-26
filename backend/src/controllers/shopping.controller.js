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
