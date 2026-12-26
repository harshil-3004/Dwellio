import catchAsync from '../utils/catchAsync.js';
import AppError from '../utils/AppError.js';
import * as notificationService from '../services/notification.service.js';
import * as pushService from '../services/push.service.js';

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

export const getVapidKey = catchAsync(async (_req, res) => {
  const publicKey = pushService.getVapidPublicKey();
  res.status(200).json({ success: true, data: { publicKey } });
});

export const subscribePush = catchAsync(async (req, res) => {
  const saved = await pushService.savePushSubscription(
    req.user._id,
    req.body.subscription,
    req.headers['user-agent']
  );
  res.status(201).json({ success: true, data: { id: saved.id } });
});

export const unsubscribePush = catchAsync(async (req, res) => {
  const result = await pushService.removePushSubscription(req.user._id, req.body?.endpoint);
  res.status(200).json({ success: true, data: result });
});
