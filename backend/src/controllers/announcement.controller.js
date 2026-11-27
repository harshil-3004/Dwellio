import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as announcementService from '../services/announcement.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const announcements = await announcementService.getAnnouncements(getHouseholdId(req));
  res.status(200).json({ success: true, data: announcements });
});

export const create = catchAsync(async (req, res) => {
  const announcement = await announcementService.postAnnouncement({
    text: req.body.text,
    pinned: Boolean(req.body.pinned),
    poll: req.body.poll || null,
    userId: req.user._id,
    householdId: getHouseholdId(req),
    emitSocket: req.emitSocket,
  });
  res.status(201).json({ success: true, data: announcement });
});

export const togglePin = catchAsync(async (req, res) => {
  const announcement = await announcementService.togglePinAnnouncement(
    req.params.id,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket
  );
  res.status(200).json({ success: true, data: announcement });
});

export const vote = catchAsync(async (req, res) => {
  const announcement = await announcementService.voteAnnouncementPoll(
    req.params.id,
    req.body.optionId,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket
  );
  res.status(200).json({ success: true, data: announcement });
});

export const remove = catchAsync(async (req, res) => {
  await announcementService.deleteAnnouncement(
    req.params.id,
    req.user._id,
    getHouseholdId(req),
    req.emitSocket
  );
  res.status(200).json({ success: true, message: 'Announcement deleted.' });
});
