import RecurringExpense from '../models/RecurringExpense.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { addExpense, computeFinalShares } from './expense.service.js';
import {
  advanceDateByFrequency as advanceDateByFrequencyUtil,
  normalizeAnchorDay,
} from '../utils/dateRollover.js';

const RECURRING_POPULATE = [
  { path: 'payer', select: 'name color avatar' },
  { path: 'participants', select: 'name color avatar' },
  { path: 'createdBy', select: 'name' },
  { path: 'shares.user', select: 'name color avatar' },
];

const VALID_CATEGORIES = ['Rent', 'Groceries', 'Utilities', 'Internet', 'Food', 'Household', 'Transport', 'Other'];
const VALID_SPLIT_TYPES = ['equal', 'custom', 'exact', 'percentage', 'shares'];

export function advanceDateByFrequency(dateVal, frequency, options = {}) {
  return advanceDateByFrequencyUtil(dateVal, frequency, options);
}

export async function getRecurringExpenses(householdId) {
  const items = await RecurringExpense.find({ household: householdId })
    .populate(RECURRING_POPULATE)
    .sort({ nextDueDate: 1, createdAt: -1 });
  return items.map(formatRecurringForFrontend);
}

export async function createRecurringExpense({
  title,
  category = 'Other',
  amount,
  amountPaise: providedPaise,
  payerId,
  participantIds = [],
  splitType = 'equal',
  shares = null,
  frequency = 'monthly',
  nextDueDate,
  createdById,
  householdId,
  emitSocket,
}) {
  const amountPaise =
    providedPaise !== undefined
      ? parseInt(providedPaise, 10)
      : Math.round(Number(amount) * 100);

  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new AppError('Amount must be greater than 0.', 400);
  }

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m.toString());

  const resolvedPayerId = (payerId || createdById).toString();
  if (!memberIds.includes(resolvedPayerId)) {
    throw new AppError('Payer must be a member of this household.', 400);
  }

  let resolvedParticipants =
    Array.isArray(participantIds) && participantIds.length > 0
      ? Array.from(new Set(participantIds.map((id) => id.toString())))
      : memberIds;

  for (const pId of resolvedParticipants) {
    if (!memberIds.includes(pId)) {
      throw new AppError(`Participant ${pId} is not a member of this household.`, 400);
    }
  }

  const cleanSplitType = VALID_SPLIT_TYPES.includes(splitType) ? splitType : 'equal';
  let storedShares = [];
  if (cleanSplitType !== 'equal') {
    if (!Array.isArray(shares) || shares.length === 0) {
      throw new AppError(`${cleanSplitType} split requires valid share entries for each participant.`, 400);
    }

    // Validate share math upfront using the exact same rules as expense creation
    computeFinalShares({
      amountPaise,
      payerIdStr: resolvedPayerId,
      memberIds,
      splitType: cleanSplitType,
      participantIds: resolvedParticipants,
      shares,
    });

    storedShares = shares.map((s) => {
      const uid = (s.userId || s.user || '').toString();
      return {
        user: uid,
        amountPaise:
          s.amountPaise !== undefined
            ? parseInt(s.amountPaise, 10)
            : s.amount !== undefined
            ? Math.round(Number(s.amount) * 100)
            : null,
        percentage: s.percentage !== undefined ? Number(s.percentage) : null,
        shares: s.shares !== undefined ? Number(s.shares) : null,
      };
    });
    resolvedParticipants = Array.from(new Set(storedShares.map((s) => s.user)));
  }

  const parsedNextDue = nextDueDate ? new Date(nextDueDate) : advanceDateByFrequency(new Date(), frequency);
  if (isNaN(parsedNextDue.getTime())) {
    throw new AppError('Invalid nextDueDate.', 400);
  }
  const anchorDay = normalizeAnchorDay(null, parsedNextDue);

  const item = await RecurringExpense.create({
    household: householdId,
    title: title.trim(),
    category: VALID_CATEGORIES.includes(category) ? category : 'Other',
    amountPaise,
    payer: resolvedPayerId,
    participants: resolvedParticipants,
    splitType: cleanSplitType,
    shares: storedShares,
    frequency: ['daily', 'weekly', 'monthly', 'yearly'].includes(frequency) ? frequency : 'monthly',
    nextDueDate: parsedNextDue,
    anchorDay,
    enabled: true,
    createdBy: createdById,
  });

  const populated = await RecurringExpense.findById(item._id).populate(RECURRING_POPULATE);
  const formatted = formatRecurringForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'recurring:created', formatted, { room: true });
  }

  return formatted;
}

export async function toggleRecurringExpense(id, householdId, emitSocket) {
  const item = await RecurringExpense.findOne({ _id: id, household: householdId });
  if (!item) throw new AppError('Recurring expense not found.', 404);

  item.enabled = !item.enabled;
  await item.save();

  const populated = await RecurringExpense.findById(item._id).populate(RECURRING_POPULATE);
  const formatted = formatRecurringForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'recurring:updated', formatted, { room: true });
  }

  return formatted;
}

export async function triggerRecurringExpense(id, userId, householdId, emitSocket, options = {}) {
  const item = await RecurringExpense.findOne({ _id: id, household: householdId });
  if (!item) throw new AppError('Recurring expense not found.', 404);

  const splitType = item.splitType || 'equal';
  let sharesPayload = null;

  if (splitType !== 'equal') {
    if (!Array.isArray(item.shares) || item.shares.length === 0) {
      throw new AppError(
        `Recurring expense "${item.title}" is configured as "${splitType}" split but is missing share data.`,
        400
      );
    }
    sharesPayload = item.shares.map((s) => ({
      userId: s.user.toString(),
      ...(s.amountPaise !== null && s.amountPaise !== undefined ? { amountPaise: s.amountPaise } : {}),
      ...(s.percentage !== null && s.percentage !== undefined ? { percentage: s.percentage } : {}),
      ...(s.shares !== null && s.shares !== undefined ? { shares: s.shares } : {}),
    }));
  }

  const participantIds = (item.participants || []).map((p) => p.toString());

  const expense = await addExpense({
    title: item.title,
    description: `Recurring (${item.frequency})`,
    category: item.category || 'Other',
    amountPaise: item.amountPaise,
    payerId: item.payer,
    createdById: userId,
    splitType,
    participantIds,
    shares: sharesPayload,
    householdId,
    emitSocket,
  });

  const anchorDay = normalizeAnchorDay(item.anchorDay, item.nextDueDate);
  item.anchorDay = anchorDay;
  item.nextDueDate = advanceDateByFrequency(item.nextDueDate, item.frequency, {
    anchorDay,
    advancePastNow: Boolean(options.advancePastNow),
  });
  await item.save();

  const populated = await RecurringExpense.findById(item._id).populate(RECURRING_POPULATE);
  const formattedRecurring = formatRecurringForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'recurring:updated', formattedRecurring, { room: true });
  }

  return { expense, recurring: formattedRecurring };
}

export async function deleteRecurringExpense(id, userId, householdId, emitSocket) {
  const item = await RecurringExpense.findOne({ _id: id, household: householdId });
  if (!item) throw new AppError('Recurring expense not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);

  const userIdStr = userId.toString();
  const isAuthorized =
    actor.role === 'Admin' ||
    item.createdBy?.toString() === userIdStr ||
    item.payer?.toString() === userIdStr;

  if (!isAuthorized) {
    throw new AppError('Only the creator, payer, or a household admin can delete this recurring expense.', 403);
  }

  await RecurringExpense.deleteOne({ _id: id, household: householdId });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'recurring:deleted', { id }, { room: true });
  }

  return { deleted: true };
}

/**
 * Process all due recurring expenses whose nextDueDate <= now.
 * Triggered automatically by the background scheduler.
 */
export async function processDueRecurringExpenses(emitSocket = null) {
  const dueItems = await RecurringExpense.find({
    enabled: true,
    nextDueDate: { $lte: new Date() },
  });

  let processed = 0;
  for (const item of dueItems) {
    try {
      await triggerRecurringExpense(
        item._id,
        item.createdBy || item.payer,
        item.household,
        emitSocket,
        { advancePastNow: true }
      );
      processed += 1;
    } catch (err) {
      console.warn('[Dwellio Scheduler] Failed recurring expense trigger:', item._id?.toString(), err.message);
    }
  }
  return processed;
}

function formatRecurringForFrontend(doc) {
  const json = doc.toJSON();
  json.amount = (doc.amountPaise || 0) / 100;
  json.payer = doc.payer?.name || 'Former Member';
  json.payerId = doc.payer?._id || doc.payer;
  json.participants = (doc.participants || []).map((p) => (typeof p === 'object' ? p.name : p));
  json.participantIds = (doc.participants || []).map((p) => (typeof p === 'object' ? p._id || p.id : p));
  json.createdBy = doc.createdBy?.name || 'Former Member';
  json.createdById = doc.createdBy?._id || doc.createdBy;
  json.shares = (doc.shares || []).map((s) => ({
    userId: s.user?._id || s.user,
    user: s.user?.name || 'Member',
    amountPaise: s.amountPaise,
    percentage: s.percentage,
    shares: s.shares,
  }));
  return json;
}
