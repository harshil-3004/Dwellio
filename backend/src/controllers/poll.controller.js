import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as pollService from '../services/poll.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const polls = await pollService.getPolls(getHouseholdId(req), req.user._id);
  res.status(200).json({ success: true, data: polls });
});

export const create = catchAsync(async (req, res) => {
  const poll = await pollService.createPoll({
    householdId: getHouseholdId(req),
    createdById: req.user._id,
    title: req.body.title,
    options: req.body.options,
    multipleChoice: req.body.multipleChoice,
    anonymous: req.body.anonymous,
    deadline: req.body.deadline,
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: poll });
});

export const vote = catchAsync(async (req, res) => {
  const poll = await pollService.votePoll({
    pollId: req.params.id,
    householdId: getHouseholdId(req),
    userId: req.user._id,
    optionId: req.body.optionId,
    optionIds: req.body.optionIds,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: poll });
});

export const close = catchAsync(async (req, res) => {
  const poll = await pollService.closePoll({
    pollId: req.params.id,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, data: poll });
});

export const remove = catchAsync(async (req, res) => {
  await pollService.deletePoll({
    pollId: req.params.id,
    householdId: getHouseholdId(req),
    requestingUser: req.user,
    emitSocket: req.emitSocket,
  });
  res.status(200).json({ success: true, message: 'Poll deleted.' });
});
