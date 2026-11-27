import Meal from '../models/Meal.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { addExpense } from './expense.service.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'];

/**
 * Calculate total plates eaten per household member across a set of Meal documents.
 * Pure helper shared by summaries, monthly cook splits, and automated unit tests.
 */
export function computeMealSplitSummary(meals = [], members = []) {
  const plateCounts = new Map();
  const memberNameMap = new Map();

  for (const m of members) {
    const id = (m._id || m.id || m).toString();
    plateCounts.set(id, 0);
    if (m.name) memberNameMap.set(id, m.name);
  }

  for (const meal of meals) {
    for (const att of meal.attendees || []) {
      const uid = (att.user?._id || att.user || '').toString();
      if (!uid) continue;
      if (!plateCounts.has(uid)) plateCounts.set(uid, 0);
      if (att.user?.name && !memberNameMap.has(uid)) {
        memberNameMap.set(uid, att.user.name);
      }
      if (att.status === 'in') {
        const guests = Math.max(0, Number(att.guestCount) || 0);
        plateCounts.set(uid, plateCounts.get(uid) + 1 + guests);
      }
    }
  }

  let totalPlates = 0;
  const breakdown = [];
  for (const [userId, plates] of plateCounts.entries()) {
    totalPlates += plates;
    breakdown.push({
      userId,
      name: memberNameMap.get(userId) || 'Roommate',
      plates,
    });
  }

  const shares = breakdown
    .filter((b) => b.plates > 0)
    .map((b) => ({
      userId: b.userId,
      shares: b.plates,
    }));

  return {
    totalPlates,
    breakdown,
    shares,
  };
}

function formatMealForFrontend(doc) {
  const json = doc.toJSON();
  let inCount = 0;
  let outCount = 0;
  let guestTotal = 0;

  json.attendees = (doc.attendees || []).map((att) => {
    const uid = (att.user?._id || att.user || '').toString();
    const guests = Math.max(0, Number(att.guestCount) || 0);
    if (att.status === 'in') {
      inCount += 1;
      guestTotal += guests;
    } else {
      outCount += 1;
    }
    return {
      userId: uid,
      name: att.user?.name || 'Member',
      color: att.user?.color || null,
      avatar: att.user?.avatar || null,
      status: att.status,
      guestCount: guests,
    };
  });

  json.counts = {
    in: inCount,
    out: outCount,
    guests: guestTotal,
    totalPlates: inCount + guestTotal,
  };
  return json;
}

/**
 * Get meal plans/attendance within a YYYY-MM-DD range (defaults to next 7 days starting today).
 */
export async function getMeals(householdId, { from, to } = {}) {
  const today = new Date();
  const defaultFrom = today.toISOString().split('T')[0];
  const end = new Date(today);
  end.setDate(end.getDate() + 14);
  const defaultTo = end.toISOString().split('T')[0];

  const startDate = from || defaultFrom;
  const endDate = to || defaultTo;

  const meals = await Meal.find({
    household: householdId,
    date: { $gte: startDate, $lte: endDate },
  })
    .populate('attendees.user', 'name color avatar')
    .sort({ date: 1, mealType: 1 });

  return meals.map(formatMealForFrontend);
}

/**
 * Update a member's attendance (IN / OUT / guestCount) and optional menu/cook note on a meal slot.
 */
export async function upsertMealSlot({
  householdId,
  actorId,
  targetUserId,
  date,
  mealType,
  status,
  guestCount = 0,
  menu,
  cookNote,
  emitSocket,
}) {
  if (!MEAL_TYPES.includes(mealType)) {
    throw new AppError('mealType must be breakfast, lunch, or dinner.', 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    throw new AppError('date must be in YYYY-MM-DD format.', 400);
  }

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m.toString());

  const actor = await User.findById(actorId);
  if (!actor) throw new AppError('User not found.', 404);

  const resolvedUserId = (targetUserId || actorId).toString();
  if (!memberIds.includes(resolvedUserId)) {
    throw new AppError('User must belong to this household.', 400);
  }
  if (resolvedUserId !== actorId.toString() && actor.role !== 'Admin') {
    throw new AppError('Only admins can update another flatmate meal status.', 403);
  }

  let meal = await Meal.findOne({ household: householdId, date, mealType });
  if (!meal) {
    meal = new Meal({
      household: householdId,
      date,
      mealType,
      attendees: [],
    });
  }

  if (status === 'in' || status === 'out') {
    const cleanGuests = status === 'in' ? Math.min(10, Math.max(0, parseInt(guestCount, 10) || 0)) : 0;
    const idx = meal.attendees.findIndex((a) => a.user.toString() === resolvedUserId);
    if (idx >= 0) {
      meal.attendees[idx].status = status;
      meal.attendees[idx].guestCount = cleanGuests;
    } else {
      meal.attendees.push({ user: resolvedUserId, status, guestCount: cleanGuests });
    }
  }

  if (typeof menu === 'string') {
    meal.menu = menu.trim();
  }
  if (typeof cookNote === 'string') {
    meal.cookNote = cookNote.trim();
  }
  meal.updatedBy = actorId;

  await meal.save();

  const populated = await Meal.findById(meal._id).populate('attendees.user', 'name color avatar');
  const formatted = formatMealForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'meal:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Update menu or cook note for a meal slot and notify household.
 */
export async function updateMealMenu({
  householdId,
  actorId,
  date,
  mealType,
  menu,
  cookNote,
  notify = false,
  emitSocket,
}) {
  if (!MEAL_TYPES.includes(mealType)) {
    throw new AppError('mealType must be breakfast, lunch, or dinner.', 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    throw new AppError('date must be in YYYY-MM-DD format.', 400);
  }

  const meal = await Meal.findOneAndUpdate(
    { household: householdId, date, mealType },
    {
      $set: {
        ...(typeof menu === 'string' ? { menu: menu.trim() } : {}),
        ...(typeof cookNote === 'string' ? { cookNote: cookNote.trim() } : {}),
        updatedBy: actorId,
      },
    },
    { upsert: true, new: true, runValidators: true }
  ).populate('attendees.user', 'name color avatar');

  const formatted = formatMealForFrontend(meal);

  if (notify && formatted.menu) {
    const actor = await User.findById(actorId);
    const actorName = actor?.name || 'Someone';
    await fanOutNotification({
      actorId,
      actorName,
      householdId,
      type: 'meal',
      title: `🍽️ ${actorName} updated ${mealType} menu`,
      message: `${date}: ${formatted.menu}${formatted.cookNote ? ` · ${formatted.cookNote}` : ''}`,
      entityId: meal._id.toString(),
      entityType: 'meal',
      actionUrl: '/meals',
      metadata: { date, mealType, menu: formatted.menu },
      emitSocket,
    });
  }

  if (emitSocket) {
    emitSocket(householdId.toString(), 'meal:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Summarize meal plates consumed per member in a date range.
 */
export async function getMealSummary(householdId, { from, to } = {}) {
  const household = await Household.findById(householdId).populate('members', '_id name');
  if (!household) throw new AppError('Household not found.', 404);

  const now = new Date();
  const startDefault = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const endDefault = now.toISOString().split('T')[0];

  const startDate = from || startDefault;
  const endDate = to || endDefault;

  const meals = await Meal.find({
    household: householdId,
    date: { $gte: startDate, $lte: endDate },
  }).populate('attendees.user', '_id name');

  const summary = computeMealSplitSummary(meals, household.members);
  return {
    from: startDate,
    to: endDate,
    ...summary,
  };
}

/**
 * Create a proportional shared expense (splitType: 'shares') based on plates eaten in a date range.
 */
export async function splitMealCostAsExpense({
  householdId,
  actorId,
  title,
  amount,
  payerId,
  from,
  to,
  emitSocket,
}) {
  const summary = await getMealSummary(householdId, { from, to });
  const hasPlates = summary.shares.length > 0;

  const expense = await addExpense({
    title: title?.trim() || `Meals (${summary.from} to ${summary.to})`,
    description: hasPlates
      ? `Split by ${summary.totalPlates} meals eaten (${summary.from} → ${summary.to})`
      : `Equal split for meal costs (${summary.from} → ${summary.to})`,
    category: 'Food',
    amount,
    payerId: payerId || actorId,
    createdById: actorId,
    splitType: hasPlates ? 'shares' : 'equal',
    participantIds: hasPlates
      ? summary.shares.map((s) => s.userId)
      : summary.breakdown.map((b) => b.userId),
    shares: hasPlates ? summary.shares : null,
    householdId,
    emitSocket,
  });

  const actor = await User.findById(actorId);
  await createActivity({
    text: `${actor?.name || 'Someone'} split meal bill "${expense.title}" across ${
      hasPlates ? `${summary.totalPlates} plates` : 'household'
    }`,
    actorId,
    type: 'expense',
    householdId,
  });

  return { expense, summary };
}
