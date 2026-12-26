import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as awayService from '../services/away.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const periods = await awayService.getAwayPeriods(getHouseholdId(req), {
    includeCancelled: req.query.includeCancelled === '1',
  });
  res.status(200).json({ success: true, data: periods });
});

export const create = catchAsync(async (req, res) => {
  const { startDate, endDate, note } = req.body;
  const period = await awayService.createAwayPeriod({
    householdId: getHouseholdId(req),
    userId: req.user._id,
    startDate,
    endDate,
    note,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: period });
});

export const update = catchAsync(async (req, res) => {
  const { startDate, endDate, note } = req.body;
  const period = await awayService.updateAwayPeriod({
    id: req.params.id,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    startDate,
    endDate,
    note,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: period });
});

export const cancel = catchAsync(async (req, res) => {
  await awayService.cancelAwayPeriod({
    id: req.params.id,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, message: 'Away period cancelled.' });
});
