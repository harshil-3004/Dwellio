import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as activityService from '../services/activity.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = parseInt(req.query.skip, 10) || 0;
  const activity = await activityService.getHouseholdActivity(getHouseholdId(req), { limit, skip });
  res.status(200).json({ success: true, data: activity });
});
