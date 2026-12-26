import Chore from '../models/Chore.js';
import User from '../models/User.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';
import { getAvailableAssigneeForDate } from './away.service.js';

const CHORE_POPULATE = [
  { path: 'assignee', select: 'name color avatar' },
  { path: 'creator', select: 'name' },
  { path: 'completedBy', select: 'name' },
];

/**
 * Compute next YYYY-MM-DD due date string given frequency ('daily' | 'weekly' | 'biweekly').
 */
export function computeNextDueDateStr(baseDateStr, frequency) {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr || '')
    ? new Date(`${baseDateStr}T00:00:00.000Z`)
    : new Date();
  const next = new Date(base);
  if (frequency === 'daily') next.setUTCDate(next.getUTCDate() + 1);
  else if (frequency === 'biweekly') next.setUTCDate(next.getUTCDate() + 14);
  else next.setUTCDate(next.getUTCDate() + 7);
  return next.toISOString().split('T')[0];
}

/**
 * Determine next roommate in a round-robin chore rotation pool.
 */
export function getNextRotationAssigneeId(poolIds = [], currentAssigneeId, fallbackId) {
  const normalizedPool = Array.from(new Set((poolIds || []).map((id) => id.toString()).filter(Boolean)));
  if (normalizedPool.length === 0) return (currentAssigneeId || fallbackId || '').toString();
  const currentStr = (currentAssigneeId || '').toString();
  const idx = normalizedPool.indexOf(currentStr);
  if (idx === -1) return normalizedPool[0];
  return normalizedPool[(idx + 1) % normalizedPool.length];
}

function assertChorePermission(chore, actor) {
  const userIdStr = actor._id.toString();
  const isAuthorized =
    actor.role === 'Admin' ||
    chore.creator?.toString() === userIdStr ||
    chore.assignee?.toString() === userIdStr;
  if (!isAuthorized) {
    throw new AppError('Only the chore creator, assignee, or a household admin can modify this chore.', 403);
  }
}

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
export async function addChore({
  label,
  assigneeId,
  section,
  dueDate,
  frequency = 'none',
  rotate = false,
  rotationPool = [],
  creatorId,
  householdId,
  emitSocket,
}) {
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

  const validFrequency = ['none', 'daily', 'weekly', 'biweekly'].includes(frequency) ? frequency : 'none';
  const normalizedPool = Array.isArray(rotationPool)
    ? Array.from(new Set(rotationPool.map((id) => id.toString()))).filter((id) => memberIds.includes(id))
    : [];
  const effectivePool =
    rotate && normalizedPool.length === 0 ? memberIds : normalizedPool;

  const targetDueDate = dueDate || new Date().toISOString().split('T')[0];
  const candidatePool = effectivePool.length > 0 ? effectivePool : memberIds;
  // Reassign to the next available member if the chosen assignee is away on dueDate (or null if all away)
  const finalAssigneeId = await getAvailableAssigneeForDate(
    householdId,
    candidatePool,
    resolvedAssigneeId,
    targetDueDate,
    { keepPreferredFirst: true }
  );

  const chore = await Chore.create({
    label: label.trim(),
    assignee: finalAssigneeId,
    creator: creatorId,
    section: section || 'today',
    dueDate: targetDueDate,
    frequency: validFrequency,
    rotate: Boolean(rotate),
    rotationPool: effectivePool,
    household: householdId,
  });

  await createActivity({
    text: finalAssigneeId
      ? `${creator.name} added chore "${chore.label}"`
      : `${creator.name} added unassigned chore "${chore.label}" (everyone is away)`,
    actorId: creatorId,
    type: 'chore',
    householdId,
  });

  const isDirectAssignment = Boolean(finalAssigneeId && finalAssigneeId !== creatorId.toString());
  const finalAssignee = finalAssigneeId
    ? finalAssigneeId === resolvedAssigneeId
      ? assignee
      : await User.findById(finalAssigneeId)
    : null;

  if (isDirectAssignment && finalAssignee) {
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
      targetRecipientIds: [finalAssigneeId],
      metadata: { label: chore.label, assignee: finalAssignee.name },
      emitSocket,
    });

    const otherMembers = household.members.filter(
      (m) => m.toString() !== creatorId.toString() && m.toString() !== finalAssigneeId
    );
    if (otherMembers.length > 0) {
      await fanOutNotification({
        actorId: creatorId,
        actorName: creator.name,
        householdId,
        type: 'chore',
        title: `🧹 ${creator.name} created a chore`,
        message: `${chore.label} · Assigned to ${finalAssignee.name}`,
        entityId: chore._id.toString(),
        entityType: 'chore',
        actionUrl: '/chores',
        targetRecipientIds: otherMembers,
        metadata: { label: chore.label, assignee: finalAssignee.name },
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
      message: finalAssigneeId
        ? `${chore.label} · Added to flat chores list`
        : `${chore.label} · Left unassigned (all members away)`,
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
 * Update an existing chore (label, assignee, section, dueDate, recurrence/rotation).
 */
export async function updateChore(choreId, householdId, updates, userId, emitSocket) {
  const existing = await Chore.findOne({ _id: choreId, household: householdId });
  if (!existing) throw new AppError('Chore not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);
  assertChorePermission(existing, actor);

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m.toString());

  if (typeof updates.label === 'string' && updates.label.trim()) {
    existing.label = updates.label.trim();
  }
  if (updates.section && ['today', 'mine', 'house'].includes(updates.section)) {
    existing.section = updates.section;
  }
  if (typeof updates.dueDate === 'string' && updates.dueDate.trim()) {
    existing.dueDate = updates.dueDate.trim();
  }
  if (updates.assigneeId) {
    const aId = updates.assigneeId.toString();
    if (!memberIds.includes(aId)) {
      throw new AppError('Assignee must be a member of this household.', 400);
    }
    existing.assignee = aId;
  }
  if (updates.frequency && ['none', 'daily', 'weekly', 'biweekly'].includes(updates.frequency)) {
    existing.frequency = updates.frequency;
  }
  if (updates.rotate !== undefined) {
    existing.rotate = Boolean(updates.rotate);
  }
  if (Array.isArray(updates.rotationPool)) {
    existing.rotationPool = Array.from(
      new Set(updates.rotationPool.map((id) => id.toString()))
    ).filter((id) => memberIds.includes(id));
  }

  await existing.save();

  const populated = await Chore.findById(existing._id).populate(CHORE_POPULATE);
  const formatted = formatChoreForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'chore:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Toggle chore done/undone. Rotates/schedules next occurrence once if configured.
 */
export async function toggleChore(choreId, userId, householdId, emitSocket) {
  const chore = await Chore.findOne({ _id: choreId, household: householdId });
  if (!chore) throw new AppError('Chore not found.', 404);

  const wasUndone = !chore.done;
  chore.done = !chore.done;
  if (chore.done) {
    chore.completedBy = userId;
    chore.completedAt = new Date();
  } else {
    chore.completedBy = null;
    chore.completedAt = null;
  }

  let nextChore = null;
  if (wasUndone && chore.frequency && chore.frequency !== 'none' && !chore.nextInstanceCreated) {
    chore.nextInstanceCreated = true;
    const household = await Household.findById(householdId);
    const activeMembers = (household?.members || []).map((m) => m.toString());
    const pool =
      chore.rotationPool?.length > 0
        ? chore.rotationPool.map((id) => id.toString()).filter((id) => activeMembers.includes(id))
        : activeMembers;

    const nextDueDate = computeNextDueDateStr(chore.dueDate, chore.frequency);
    const preferredNext = chore.rotate
      ? getNextRotationAssigneeId(pool, chore.assignee, userId)
      : activeMembers.includes(chore.assignee?.toString())
      ? chore.assignee.toString()
      : userId.toString();

    // Respect Away Mode on nextDueDate; leave unassigned (null) if nobody in pool is available
    const nextAssigneeId = await getAvailableAssigneeForDate(
      householdId,
      pool.length > 0 ? pool : activeMembers,
      preferredNext,
      nextDueDate,
      { keepPreferredFirst: true }
    );

    const createdNext = await Chore.create({
      label: chore.label,
      assignee: nextAssigneeId,
      creator: chore.creator,
      section: chore.section || 'today',
      dueDate: nextDueDate,
      frequency: chore.frequency,
      rotate: chore.rotate,
      rotationPool: pool,
      household: householdId,
    });
    const nextPopulated = await Chore.findById(createdNext._id).populate(CHORE_POPULATE);
    nextChore = formatChoreForFrontend(nextPopulated);
  }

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
      message: `"${chore.label}" · Marked as done${nextChore ? ` · Next assigned to ${nextChore.assignee}` : ''}`,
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
    if (nextChore) {
      emitSocket(householdId.toString(), 'chore:created', nextChore, { room: true });
    }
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
  assertChorePermission(existing, actor);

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
  json.assigneeId = doc.assignee?._id || doc.assignee || null;
  json.unassigned = !doc.assignee;
  json.creator = doc.creator?.name || 'Former Member';
  json.creatorId = doc.creator?._id || doc.creator;
  json.completedBy = doc.completedBy?.name || null;
  json.completedById = doc.completedBy?._id || doc.completedBy || null;
  json.rotationPool = (doc.rotationPool || []).map((id) => id.toString());
  return json;
}
