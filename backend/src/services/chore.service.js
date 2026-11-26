import Chore from '../models/Chore.js';
import User from '../models/User.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

/**
 * Get all chores for a household.
 */
export async function getChores(householdId) {
  const chores = await Chore.find({ household: householdId })
    .populate('assignee', 'name color avatar')
    .populate('creator', 'name')
    .sort({ createdAt: -1 });

  return chores.map(formatChoreForFrontend);
}

/**
 * Add a new chore and notify.
 */
export async function addChore({ label, assigneeId, section, dueDate, creatorId, householdId, emitSocket }) {
  const creator = await User.findById(creatorId);
  const assignee = await User.findById(assigneeId);
  if (!creator) throw new AppError('Creator not found.', 404);
  if (!assignee) throw new AppError('Assignee not found.', 404);

  const chore = await Chore.create({
    label,
    assignee: assigneeId,
    creator: creatorId,
    section: section || 'today',
    dueDate: dueDate || new Date().toISOString().split('T')[0],
    household: householdId,
  });

  await createActivity({
    text: `${creator.name} added chore "${label}"`,
    actorId: creatorId,
    type: 'chore',
    householdId,
  });

  const isDirectAssignment = assigneeId.toString() !== creatorId.toString();

  if (isDirectAssignment) {
    // Notify the specific assignee
    await fanOutNotification({
      actorId: creatorId,
      actorName: creator.name,
      householdId,
      type: 'chore',
      title: `🧹 ${creator.name} assigned you a chore`,
      message: `${label} · Scheduled for today`,
      entityId: chore._id.toString(),
      entityType: 'chore',
      actionUrl: '/chores',
      targetRecipientIds: [assigneeId],
      metadata: { label, assignee: assignee.name },
      emitSocket,
    });

    // Notify remaining flatmates
    const household = await Household.findById(householdId);
    const otherMembers = household.members.filter(
      (m) => m.toString() !== creatorId.toString() && m.toString() !== assigneeId.toString()
    );
    if (otherMembers.length > 0) {
      await fanOutNotification({
        actorId: creatorId,
        actorName: creator.name,
        householdId,
        type: 'chore',
        title: `🧹 ${creator.name} created a chore`,
        message: `${label} · Assigned to ${assignee.name}`,
        entityId: chore._id.toString(),
        entityType: 'chore',
        actionUrl: '/chores',
        targetRecipientIds: otherMembers,
        metadata: { label, assignee: assignee.name },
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
      message: `${label} · Added to flat chores list`,
      entityId: chore._id.toString(),
      entityType: 'chore',
      actionUrl: '/chores',
      metadata: { label },
      emitSocket,
    });
  }

  if (emitSocket) {
    const populated = await Chore.findById(chore._id)
      .populate('assignee', 'name color avatar')
      .populate('creator', 'name');
    emitSocket(householdId.toString(), 'chore:created', formatChoreForFrontend(populated), { room: true });
  }

  const populated = await Chore.findById(chore._id)
    .populate('assignee', 'name color avatar')
    .populate('creator', 'name');
  return formatChoreForFrontend(populated);
}

/**
 * Toggle chore done/undone. Notifies on completion.
 */
export async function toggleChore(choreId, userId, householdId, emitSocket) {
  const chore = await Chore.findOne({ _id: choreId, household: householdId })
    .populate('assignee', 'name');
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

  if (emitSocket) {
    emitSocket(householdId.toString(), 'chore:toggled', { id: choreId, done: chore.done }, { room: true });
  }

  return chore;
}

/**
 * Delete a chore and notify.
 */
export async function deleteChore(choreId, userId, householdId, emitSocket) {
  const chore = await Chore.findOneAndDelete({ _id: choreId, household: householdId });
  if (!chore) throw new AppError('Chore not found.', 404);

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'chore',
    title: `🧹 ${actorName} removed a chore`,
    message: `"${chore.label}" was deleted from chore rotation.`,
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
