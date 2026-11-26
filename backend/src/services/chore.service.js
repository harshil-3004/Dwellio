import Chore from '../models/Chore.js';
import User from '../models/User.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

const CHORE_POPULATE = [
  { path: 'assignee', select: 'name color avatar' },
  { path: 'creator', select: 'name' },
];

/**
 * Get all chores for a household.
 */
export async function getChores(householdId) {
  const chores = await Chore.find({ household: householdId })
    .populate(CHORE_POPULATE)
    .sort({ createdAt: -1 });

  return chores.map(formatChoreForFrontend);
}

/**
 * Add a new chore and notify.
 */
export async function addChore({ label, assigneeId, section, dueDate, creatorId, householdId, emitSocket }) {
  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  const memberIds = household.members.map((m) => m.toString());
  const resolvedAssigneeId = (assigneeId || creatorId).toString();
  if (!memberIds.includes(resolvedAssigneeId)) {
    throw new AppError('Assignee must be a member of this household.', 400);
  }

  const creator = await User.findById(creatorId);
  const assignee = await User.findById(resolvedAssigneeId);
  if (!creator) throw new AppError('Creator not found.', 404);
  if (!assignee) throw new AppError('Assignee not found.', 404);

  const chore = await Chore.create({
    label: label.trim(),
    assignee: resolvedAssigneeId,
    creator: creatorId,
    section: section || 'today',
    dueDate: dueDate || new Date().toISOString().split('T')[0],
    household: householdId,
  });

  await createActivity({
    text: `${creator.name} added chore "${chore.label}"`,
    actorId: creatorId,
    type: 'chore',
    householdId,
  });

  const isDirectAssignment = resolvedAssigneeId !== creatorId.toString();

  if (isDirectAssignment) {
    await fanOutNotification({
      actorId: creatorId,
      actorName: creator.name,
      householdId,
      type: 'chore',
      title: `🧹 ${creator.name} assigned you a chore`,
      message: `${chore.label} · Scheduled for ${chore.dueDate || 'today'}`,
      entityId: chore._id.toString(),
      entityType: 'chore',
      actionUrl: '/chores',
      targetRecipientIds: [resolvedAssigneeId],
      metadata: { label: chore.label, assignee: assignee.name },
      emitSocket,
    });

    const otherMembers = household.members.filter(
      (m) => m.toString() !== creatorId.toString() && m.toString() !== resolvedAssigneeId
    );
    if (otherMembers.length > 0) {
      await fanOutNotification({
        actorId: creatorId,
        actorName: creator.name,
        householdId,
        type: 'chore',
        title: `🧹 ${creator.name} created a chore`,
        message: `${chore.label} · Assigned to ${assignee.name}`,
        entityId: chore._id.toString(),
        entityType: 'chore',
        actionUrl: '/chores',
        targetRecipientIds: otherMembers,
        metadata: { label: chore.label, assignee: assignee.name },
        emitSocket,
      });
    }
  } else {
    await fanOutNotification({
      actorId: creatorId,
      actorName: creator.name,
      householdId,
      type: 'chore',
      title: `🧹 ${creator.name} created a chore`,
      message: `${chore.label} · Added to flat chores list`,
      entityId: chore._id.toString(),
      entityType: 'chore',
      actionUrl: '/chores',
      metadata: { label: chore.label },
      emitSocket,
    });
  }

  const populated = await Chore.findById(chore._id).populate(CHORE_POPULATE);
  const formatted = formatChoreForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'chore:created', formatted, { room: true });
  }

  return formatted;
}

/**
 * Toggle chore done/undone. Notifies on completion.
 */
export async function toggleChore(choreId, userId, householdId, emitSocket) {
  const chore = await Chore.findOne({ _id: choreId, household: householdId });
  if (!chore) throw new AppError('Chore not found.', 404);

  const wasUndone = !chore.done;
  chore.done = !chore.done;
  await chore.save();

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';

  if (wasUndone) {
    await createActivity({
      text: `${actorName} completed "${chore.label}"`,
      actorId: userId,
      type: 'chore',
      householdId,
    });

    await fanOutNotification({
      actorId: userId,
      actorName,
      householdId,
      type: 'chore',
      title: `🧹 ${actorName} completed a chore`,
      message: `"${chore.label}" · Marked as done`,
      entityId: choreId,
      entityType: 'chore',
      actionUrl: '/chores',
      metadata: { label: chore.label },
      emitSocket,
    });
  }

  const populated = await Chore.findById(chore._id).populate(CHORE_POPULATE);
  const formatted = formatChoreForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'chore:toggled', formatted, { room: true });
  }

  return formatted;
}

/**
 * Delete a chore (creator, assignee, or Admin) and notify.
 */
export async function deleteChore(choreId, userId, householdId, emitSocket) {
  const existing = await Chore.findOne({ _id: choreId, household: householdId });
  if (!existing) throw new AppError('Chore not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);

  const userIdStr = userId.toString();
  const isAuthorized =
    actor.role === 'Admin' ||
    existing.creator?.toString() === userIdStr ||
    existing.assignee?.toString() === userIdStr;

  if (!isAuthorized) {
    throw new AppError('Only the chore creator, assignee, or a household admin can delete this chore.', 403);
  }

  await Chore.deleteOne({ _id: choreId, household: householdId });

  const actorName = actor.name || 'Someone';

  await createActivity({
    text: `${actorName} deleted chore "${existing.label}"`,
    actorId: userId,
    type: 'chore',
    householdId,
  });

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'chore',
    title: `🧹 ${actorName} removed a chore`,
    message: `"${existing.label}" was deleted from chore rotation.`,
    entityType: 'chore',
    actionUrl: '/chores',
    emitSocket,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'chore:deleted', { id: choreId }, { room: true });
  }

  return { deleted: true };
}

function formatChoreForFrontend(doc) {
  const json = doc.toJSON();
  json.assignee = doc.assignee?.name || 'Unassigned';
  json.assigneeId = doc.assignee?._id || doc.assignee;
  json.creator = doc.creator?.name || 'Unknown';
  json.creatorId = doc.creator?._id || doc.creator;
  return json;
}
