import Announcement from '../models/Announcement.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { fanOutNotification } from './notification.service.js';

/**
 * Get all announcements for a household.
 */
export async function getAnnouncements(householdId) {
  const announcements = await Announcement.find({ household: householdId })
    .populate('author', 'name color avatar')
    .sort({ createdAt: -1 });

  return announcements.map(formatAnnouncementForFrontend);
}

/**
 * Post a new announcement and notify flatmates.
 */
export async function postAnnouncement({ text, userId, householdId, emitSocket }) {
  const user = await User.findById(userId);
  const actorName = user?.name || 'Someone';

  const announcement = await Announcement.create({
    author: userId,
    text,
    household: householdId,
  });

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'announcement',
    title: `📢 ${actorName} posted an announcement`,
    message: text.length > 80 ? `${text.slice(0, 80)}...` : text,
    entityId: announcement._id.toString(),
    entityType: 'announcement',
    actionUrl: '/',
    metadata: { text },
    emitSocket,
  });

  if (emitSocket) {
    const populated = await Announcement.findById(announcement._id)
      .populate('author', 'name color avatar');
    emitSocket(householdId.toString(), 'announcement:posted', formatAnnouncementForFrontend(populated), { room: true });
  }

  const populated = await Announcement.findById(announcement._id)
    .populate('author', 'name color avatar');
  return formatAnnouncementForFrontend(populated);
}

function formatAnnouncementForFrontend(doc) {
  const json = doc.toJSON();
  json.author = doc.author?.name || 'Unknown';
  json.authorId = doc.author?._id || doc.author;
  // Format time as relative
  json.time = formatRelativeTime(doc.createdAt);
  return json;
}

function formatRelativeTime(date) {
  const now = new Date();
  const diff = Math.floor((now - new Date(date)) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 172800) return 'Yesterday';
  if (diff < 604800) return `${Math.floor(diff / 86400)} days ago`;
  return new Date(date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}
