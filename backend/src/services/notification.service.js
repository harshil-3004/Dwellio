import Notification from '../models/Notification.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { sendWebPushToUsers } from './push.service.js';

/**
 * Central notification fan-out.
 * Creates a notification for every eligible flat member EXCEPT the actor.
 *
 * @param {Object} params
 * @param {string} params.actorId - The user who performed the action (ObjectId string)
 * @param {string} params.actorName - Display name of the actor
 * @param {ObjectId} params.householdId - Household ObjectId
 * @param {string} params.type - Notification type (expense, chore, etc.)
 * @param {string} params.title - Notification title
 * @param {string} params.message - Notification body
 * @param {string} [params.entityId] - Related entity ID
 * @param {string} [params.entityType] - Related entity type
 * @param {string} [params.actionUrl='/'] - Deep link URL
 * @param {string[]} [params.targetRecipientIds=null] - If set, only these user IDs receive the notification
 * @param {Object} [params.metadata={}] - Arbitrary metadata
 * @param {Function} [params.emitSocket] - Socket.IO emit function
 * @returns {Notification[]} Created notifications
 */
export async function fanOutNotification({
  actorId,
  actorName,
  householdId,
  type,
  title,
  message,
  entityId = '',
  entityType = '',
  actionUrl = '/',
  targetRecipientIds = null,
  metadata = {},
  emitSocket = null,
}) {
  // Get household members (including notificationPreferences)
  const household = await Household.findById(householdId).populate('members', '_id name notificationPreferences');
  if (!household) return [];

  const actorIdStr = actorId.toString();

  // Map notification type to preference key
  const prefKeyMap = {
    expense: 'expense',
    settlement: 'expense',
    bill: 'bill',
    chore: 'chore',
    announcement: 'announcement',
    shopping: 'shopping',
    meal: 'meal',
  };
  const prefKey = prefKeyMap[type];

  // Filter recipients: exclude actor, respect opt-out preferences, optionally filter to targetRecipientIds
  let recipients = household.members.filter((m) => {
    if (m._id.toString() === actorIdStr) return false;
    if (prefKey && m.notificationPreferences && m.notificationPreferences[prefKey] === false) {
      return false;
    }
    return true;
  });

  if (targetRecipientIds && Array.isArray(targetRecipientIds) && targetRecipientIds.length > 0) {
    const targetSet = new Set(targetRecipientIds.map((id) => id.toString()));
    recipients = recipients.filter((m) => targetSet.has(m._id.toString()));
  }

  if (recipients.length === 0) return [];

  // Bulk create notifications
  const notifDocs = recipients.map((recipient) => ({
    recipient: recipient._id,
    actor: actorId,
    type,
    title,
    message,
    entityId: entityId.toString(),
    entityType: entityType || type,
    isRead: false,
    actionUrl,
    metadata: { ...metadata, actorName },
    household: householdId,
  }));

  const created = await Notification.insertMany(notifDocs);

  // Emit via Socket.IO to each recipient
  if (emitSocket) {
    for (const notif of created) {
      const populated = await Notification.findById(notif._id)
        .populate('actor', 'name color avatar')
        .populate('recipient', 'name');
      emitSocket(notif.recipient.toString(), 'notification:new', populated.toJSON());
    }
  }

  // Trigger background Web Push to subscribed devices
  sendWebPushToUsers(
    recipients.map((r) => r._id),
    {
      title,
      message,
      actionUrl,
      tag: created[0]?._id?.toString() || `dwellio-${type}`,
    }
  ).catch(() => {});

  return created;
}

/**
 * Get all notifications for a specific user within a household.
 */
export async function getUserNotifications(userId, householdId) {
  const notifications = await Notification.find({
    recipient: userId,
    household: householdId,
  })
    .populate('actor', 'name color avatar')
    .sort({ createdAt: -1 })
    .limit(100);

  return notifications.map((n) => {
    const json = n.toJSON();
    // Attach actorName from populated actor
    if (n.actor) {
      json.actorName = n.actor.name;
      json.actorAvatar = n.actor.avatar;
    }
    return json;
  });
}

/**
 * Mark a single notification as read.
 */
export async function markAsRead(notificationId, userId) {
  const notif = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { isRead: true },
    { new: true }
  );
  if (!notif) throw new AppError('Notification not found.', 404);
  return notif;
}

/**
 * Mark all notifications as read for a user in a household.
 */
export async function markAllAsRead(userId, householdId) {
  await Notification.updateMany(
    { recipient: userId, household: householdId, isRead: false },
    { isRead: true }
  );
}

/**
 * Delete a single notification.
 */
export async function deleteNotification(notificationId, userId) {
  const notif = await Notification.findOneAndDelete({
    _id: notificationId,
    recipient: userId,
  });
  if (!notif) throw new AppError('Notification not found.', 404);
  return notif;
}

/**
 * Clear all notifications for a user in a household.
 */
export async function clearAllNotifications(userId, householdId) {
  await Notification.deleteMany({
    recipient: userId,
    household: householdId,
  });
}
