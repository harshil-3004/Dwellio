import Announcement from '../models/Announcement.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { fanOutNotification } from './notification.service.js';

/**
 * Get all announcements for a household (pinned first, then newest).
 */
export async function getAnnouncements(householdId) {
  const announcements = await Announcement.find({ household: householdId })
    .populate('author', 'name color avatar')
    .sort({ pinned: -1, createdAt: -1 });

  return announcements.map(formatAnnouncementForFrontend);
}

/**
 * Post a new announcement (with optional pin & poll) and notify flatmates.
 */
export async function postAnnouncement({ text, pinned = false, poll = null, userId, householdId, emitSocket }) {
  const user = await User.findById(userId);
  const actorName = user?.name || 'Someone';

  let normalizedPoll = undefined;
  if (poll && Array.isArray(poll.options) && poll.options.filter((o) => String(o || '').trim()).length >= 2) {
    const cleanOptions = poll.options
      .map((o) => String(o || '').trim())
      .filter(Boolean)
      .slice(0, 6);

    normalizedPoll = {
      question: (poll.question || text || '').trim().slice(0, 140),
      multipleChoice: Boolean(poll.multipleChoice),
      options: cleanOptions.map((optText, idx) => ({
        id: `opt_${idx + 1}_${Date.now()}`,
        text: optText,
        votes: [],
      })),
    };
  }

  const announcement = await Announcement.create({
    author: userId,
    text,
    pinned: Boolean(pinned),
    ...(normalizedPoll ? { poll: normalizedPoll } : {}),
    household: householdId,
  });

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'announcement',
    title: `📢 ${actorName} ${normalizedPoll ? 'started a poll' : 'posted an announcement'}`,
    message: text.length > 80 ? `${text.slice(0, 80)}...` : text,
    entityId: announcement._id.toString(),
    entityType: 'announcement',
    actionUrl: '/people',
    metadata: { text },
    emitSocket,
  });

  const populated = await Announcement.findById(announcement._id).populate('author', 'name color avatar');
  const formatted = formatAnnouncementForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'announcement:posted', formatted, { room: true });
  }

  return formatted;
}

/**
 * Toggle pinned status on an announcement (author or Admin).
 */
export async function togglePinAnnouncement(id, userId, householdId, emitSocket) {
  const announcement = await Announcement.findOne({ _id: id, household: householdId });
  if (!announcement) throw new AppError('Announcement not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);

  const isAuthorized = actor.role === 'Admin' || announcement.author.toString() === userId.toString();
  if (!isAuthorized) {
    throw new AppError('Only the author or an admin can pin this announcement.', 403);
  }

  announcement.pinned = !announcement.pinned;
  await announcement.save();

  const populated = await Announcement.findById(announcement._id).populate('author', 'name color avatar');
  const formatted = formatAnnouncementForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'announcement:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Vote / toggle vote on an announcement poll option.
 */
export async function voteAnnouncementPoll(id, optionId, userId, householdId, emitSocket) {
  const announcement = await Announcement.findOne({ _id: id, household: householdId });
  if (!announcement) throw new AppError('Announcement not found.', 404);
  if (!announcement.poll || !announcement.poll.options?.length) {
    throw new AppError('This announcement does not contain a poll.', 400);
  }

  const targetOption = announcement.poll.options.find((o) => o.id === optionId);
  if (!targetOption) throw new AppError('Poll option not found.', 404);

  const userIdStr = userId.toString();
  const alreadyVotedTarget = targetOption.votes.some((v) => v.toString() === userIdStr);

  if (!announcement.poll.multipleChoice) {
    for (const opt of announcement.poll.options) {
      opt.votes = opt.votes.filter((v) => v.toString() !== userIdStr);
    }
    if (!alreadyVotedTarget) {
      targetOption.votes.push(userId);
    }
  } else if (alreadyVotedTarget) {
    targetOption.votes = targetOption.votes.filter((v) => v.toString() !== userIdStr);
  } else {
    targetOption.votes.push(userId);
  }

  await announcement.save();

  const populated = await Announcement.findById(announcement._id).populate('author', 'name color avatar');
  const formatted = formatAnnouncementForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'announcement:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Delete an announcement (author or Admin).
 */
export async function deleteAnnouncement(id, userId, householdId, emitSocket) {
  const announcement = await Announcement.findOne({ _id: id, household: householdId });
  if (!announcement) throw new AppError('Announcement not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);

  const isAuthorized = actor.role === 'Admin' || announcement.author.toString() === userId.toString();
  if (!isAuthorized) {
    throw new AppError('Only the author or a household admin can delete this announcement.', 403);
  }

  await Announcement.deleteOne({ _id: id, household: householdId });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'announcement:deleted', { id }, { room: true });
  }

  return { deleted: true };
}

function formatAnnouncementForFrontend(doc) {
  const json = doc.toJSON();
  json.author = doc.author?.name || 'Former Member';
  json.authorId = doc.author?._id || doc.author;
  json.time = formatRelativeTime(doc.createdAt);
  if (json.poll && Array.isArray(json.poll.options) && json.poll.options.length > 0) {
    let totalVotes = 0;
    const options = json.poll.options.map((opt) => {
      const voterIds = (opt.votes || []).map((v) => v.toString());
      totalVotes += voterIds.length;
      return {
        id: opt.id,
        text: opt.text,
        votes: voterIds,
        count: voterIds.length,
      };
    });
    json.poll = {
      question: json.poll.question,
      multipleChoice: Boolean(json.poll.multipleChoice),
      totalVotes,
      options,
    };
  } else {
    json.poll = null;
  }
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
