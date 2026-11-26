import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as notificationService from '../services/notification.service.js';

const getHouseholdId = (req) => {
  const id = req.user.household;
  if (!id) throw new AppError('You are not a member of any household.', 400);
  return id;
};

export const getAll = catchAsync(async (req, res) => {
  const notifications = await notificationService.getUserNotifications(req.user._id, getHouseholdId(req));
  res.status(200).json({ success: true, data: notifications });
});

export const markRead = catchAsync(async (req, res) => {
  await notificationService.markAsRead(req.params.id, req.user._id);
  res.status(200).json({ success: true, message: 'Marked as read.' });
});

export const markAllRead = catchAsync(async (req, res) => {
  await notificationService.markAllAsRead(req.user._id, getHouseholdId(req));
  res.status(200).json({ success: true, message: 'All notifications marked as read.' });
});

export const remove = catchAsync(async (req, res) => {
  await notificationService.deleteNotification(req.params.id, req.user._id);
  res.status(200).json({ success: true, message: 'Notification deleted.' });
});

export const clearAll = catchAsync(async (req, res) => {
  await notificationService.clearAllNotifications(req.user._id, getHouseholdId(req));
  res.status(200).json({ success: true, message: 'All notifications cleared.' });
});
