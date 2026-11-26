import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as activityService from '../services/activity.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const rawLimit = parseInt(req.query.limit, 10);
  const rawSkip = parseInt(req.query.skip, 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 20;
  const skip = Number.isFinite(rawSkip) ? Math.max(0, rawSkip) : 0;
  const activity = await activityService.getHouseholdActivity(getHouseholdId(req), { limit, skip });
  res.status(200).json({ success: true, data: activity });
});
