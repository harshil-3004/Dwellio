import AwayPeriod from '../models/AwayPeriod.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

export const DEFAULT_CATEGORY_SKIP_AWAY = {
  Rent: false,
  Groceries: true,
  Utilities: false,
  Internet: false,
  Food: true,
  Household: false,
  Transport: false,
  Other: false,
};

const AWAY_POPULATE = [{ path: 'user', select: 'name color avatar' }];

function validateDateRange(startDate, endDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate || '')) {
    throw new AppError('Start date must be in YYYY-MM-DD format.', 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate || '')) {
    throw new AppError('End date must be in YYYY-MM-DD format.', 400);
  }
  if (endDate < startDate) {
    throw new AppError('End date cannot be earlier than start date.', 400);
  }
}

export function getEffectiveCategorySkipAway(household) {
  const saved = household?.categorySkipAway || {};
  const result = {};
  for (const [key, defVal] of Object.entries(DEFAULT_CATEGORY_SKIP_AWAY)) {
    result[key] = typeof saved[key] === 'boolean' ? saved[key] : defVal;
  }
  return result;
}

function formatAway(doc) {
  const json = doc.toJSON();
  json.userId = (doc.user?._id || doc.user)?.toString();
  json.userName = doc.user?.name || 'Former Member';
  json.userColor = doc.user?.color || null;
  json.userAvatar = doc.user?.avatar || null;
  return json;
}

export async function getAwayPeriods(householdId, { includeCancelled = false } = {}) {
  const query = { household: householdId };
  if (!includeCancelled) query.status = 'active';

  const items = await AwayPeriod.find(query)
    .populate(AWAY_POPULATE)
    .sort({ startDate: 1, createdAt: -1 });

  return items.map(formatAway);
}

/**
 * Returns a Map<userIdStr, awayInfo> for all household members who are away on dateStr (YYYY-MM-DD).
 */
export async function getAwayMemberMapForDate(householdId, dateStr) {
  const target = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')
    ? dateStr
    : new Date().toISOString().split('T')[0];

  const periods = await AwayPeriod.find({
    household: householdId,
    status: 'active',
    startDate: { $lte: target },
    endDate: { $gte: target },
  }).populate(AWAY_POPULATE);

  const map = new Map();
  for (const p of periods) {
    const uid = (p.user?._id || p.user)?.toString();
    if (!uid) continue;
    map.set(uid, {
      id: p._id.toString(),
      userId: uid,
      name: p.user?.name || 'Member',
      startDate: p.startDate,
      endDate: p.endDate,
      note: p.note || '',
    });
  }
  return map;
}

/**
 * Given a pool of member IDs and a target date, returns the first available member ID
 * starting after preferredAssigneeId (or checking preferredAssigneeId first when keepPreferredFirst is true).
 * Returns null if every member in the pool is away.
 */
export async function getAvailableAssigneeForDate(
  householdId,
  poolIds = [],
  preferredAssigneeId = null,
  dateStr = null,
  { keepPreferredFirst = true } = {}
) {
  const cleanPool = Array.from(new Set((poolIds || []).map((id) => id?.toString()).filter(Boolean)));
  if (cleanPool.length === 0) return null;

  const awayMap = await getAwayMemberMapForDate(householdId, dateStr);
  const prefStr = preferredAssigneeId ? preferredAssigneeId.toString() : null;

  const idx = prefStr ? cleanPool.indexOf(prefStr) : -1;
  const ordered =
    idx >= 0
      ? keepPreferredFirst
        ? [...cleanPool.slice(idx), ...cleanPool.slice(0, idx)]
        : [...cleanPool.slice(idx + 1), ...cleanPool.slice(0, idx + 1)]
      : cleanPool;

  for (const candidateId of ordered) {
    if (!awayMap.has(candidateId)) {
      return candidateId;
    }
  }
  return null;
}

export async function createAwayPeriod({
  householdId,
  userId,
  startDate,
  endDate,
  note = '',
  emitSocket,
}) {
  validateDateRange(startDate, endDate);

  const user = await User.findById(userId);
  if (!user || user.isDeleted) throw new AppError('User not found.', 404);

  const period = await AwayPeriod.create({
    household: householdId,
    user: userId,
    startDate,
    endDate,
    note: typeof note === 'string' ? note.trim().slice(0, 200) : '',
    status: 'active',
  });

  await createActivity({
    text: `${user.name} set Away Mode (${startDate} to ${endDate})`,
    actorId: userId,
    type: 'household',
    householdId,
  });

  await fanOutNotification({
    actorId: userId,
    actorName: user.name,
    householdId,
    type: 'announcement',
    title: `✈️ ${user.name} is away ${startDate} – ${endDate}`,
    message: period.note || 'Chores and away-skipped expenses will adjust automatically.',
    entityId: period._id.toString(),
    entityType: 'away',
    actionUrl: '/people',
    emitSocket,
  });

  const populated = await AwayPeriod.findById(period._id).populate(AWAY_POPULATE);
  const formatted = formatAway(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'away:created', formatted, { room: true });
  }

  return formatted;
}

export async function updateAwayPeriod({
  id,
  householdId,
  requestingUser,
  startDate,
  endDate,
  note,
  emitSocket,
}) {
  const period = await AwayPeriod.findOne({ _id: id, household: householdId, status: 'active' });
  if (!period) throw new AppError('Away period not found.', 404);

  const isOwner = period.user.toString() === requestingUser._id.toString();
  const isAdmin = requestingUser.role === 'Admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Only the member or a household admin can edit this away period.', 403);
  }

  const nextStart = startDate !== undefined ? startDate : period.startDate;
  const nextEnd = endDate !== undefined ? endDate : period.endDate;
  validateDateRange(nextStart, nextEnd);

  period.startDate = nextStart;
  period.endDate = nextEnd;
  if (typeof note === 'string') {
    period.note = note.trim().slice(0, 200);
  }
  await period.save();

  const populated = await AwayPeriod.findById(period._id).populate(AWAY_POPULATE);
  const formatted = formatAway(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'away:updated', formatted, { room: true });
  }

  return formatted;
}

export async function cancelAwayPeriod({ id, householdId, requestingUser, emitSocket }) {
  const period = await AwayPeriod.findOne({ _id: id, household: householdId, status: 'active' });
  if (!period) throw new AppError('Away period not found.', 404);

  const isOwner = period.user.toString() === requestingUser._id.toString();
  const isAdmin = requestingUser.role === 'Admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Only the member or a household admin can cancel this away period.', 403);
  }

  period.status = 'cancelled';
  await period.save();

  if (emitSocket) {
    emitSocket(householdId.toString(), 'away:cancelled', { id: period._id.toString() }, { room: true });
  }

  return { cancelled: true };
}

export async function updateCategorySkipAway({
  householdId,
  requestingUser,
  categorySkipAway,
  emitSocket,
}) {
  if (requestingUser.role !== 'Admin') {
    throw new AppError('Only household admins can update category away rules.', 403);
  }
  if (!categorySkipAway || typeof categorySkipAway !== 'object') {
    throw new AppError('categorySkipAway object is required.', 400);
  }

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  const merged = getEffectiveCategorySkipAway(household);
  for (const key of Object.keys(DEFAULT_CATEGORY_SKIP_AWAY)) {
    if (typeof categorySkipAway[key] === 'boolean') {
      merged[key] = categorySkipAway[key];
    }
  }

  household.categorySkipAway = merged;
  await household.save();

  if (emitSocket) {
    emitSocket(
      householdId.toString(),
      'household:updated',
      { categorySkipAway: merged },
      { room: true }
    );
  }

  return merged;
}
