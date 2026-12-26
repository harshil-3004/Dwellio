import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as mealService from '../services/meal.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getMeals = catchAsync(async (req, res) => {
  const meals = await mealService.getMeals(getHouseholdId(req), {
    from: req.query.from,
    to: req.query.to,
  });
  res.status(200).json({ success: true, data: meals });
});

export const upsertSlot = catchAsync(async (req, res) => {
  const meal = await mealService.upsertMealSlot({
    householdId: getHouseholdId(req),
    actorId: req.user._id,
    targetUserId: req.body.userId,
    date: req.body.date,
    mealType: req.body.mealType,
    status: req.body.status,
    guestCount: req.body.guestCount,
    menu: req.body.menu,
    cookNote: req.body.cookNote,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: meal });
});

export const updateMenu = catchAsync(async (req, res) => {
  const meal = await mealService.updateMealMenu({
    householdId: getHouseholdId(req),
    actorId: req.user._id,
    date: req.body.date,
    mealType: req.body.mealType,
    menu: req.body.menu,
    cookNote: req.body.cookNote,
    notify: Boolean(req.body.notify),
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: meal });
});

export const getSummary = catchAsync(async (req, res) => {
  const summary = await mealService.getMealSummary(getHouseholdId(req), {
    from: req.query.from,
    to: req.query.to,
  });
  res.status(200).json({ success: true, data: summary });
});

export const splitExpense = catchAsync(async (req, res) => {
  const result = await mealService.splitMealCostAsExpense({
    householdId: getHouseholdId(req),
    actorId: req.user._id,
    title: req.body.title,
    amount: req.body.amount,
    payerId: req.body.payerId,
    from: req.body.from,
    to: req.body.to,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: result });
});
