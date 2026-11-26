import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as choreService from '../services/chore.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const chores = await choreService.getChores(getHouseholdId(req));
  res.status(200).json({ success: true, data: chores });
});

export const create = catchAsync(async (req, res) => {
  const householdId = getHouseholdId(req);
  const { label, assigneeId, section, dueDate } = req.body;
  const chore = await choreService.addChore({
    label,
    assigneeId: assigneeId || req.user._id,
    section,
    dueDate,
    creatorId: req.user._id,
    householdId,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: chore });
});

export const toggle = catchAsync(async (req, res) => {
  const chore = await choreService.toggleChore(req.params.id, req.user._id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, data: chore });
});

export const remove = catchAsync(async (req, res) => {
  await choreService.deleteChore(req.params.id, req.user._id, getHouseholdId(req), req.emitSocket);
  res.status(200).json({ success: true, message: 'Chore deleted.' });
});
