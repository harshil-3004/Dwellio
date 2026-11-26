import RecurringExpense from '../models/RecurringExpense.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { addExpense } from './expense.service.js';

const RECURRING_POPULATE = [
  { path: 'payer', select: 'name color avatar' },
  { path: 'participants', select: 'name color avatar' },
  { path: 'createdBy', select: 'name' },
];

function advanceDateByFrequency(dateVal, frequency) {
  const d = new Date(dateVal || Date.now());
  if (frequency === 'daily') d.setDate(d.getDate() + 1);
  else if (frequency === 'weekly') d.setDate(d.getDate() + 7);
  else if (frequency === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

export async function getRecurringExpenses(householdId) {
  const items = await RecurringExpense.find({ household: householdId })
    .populate(RECURRING_POPULATE)
    .sort({ nextDueDate: 1, createdAt: -1 });
  return items.map(formatRecurringForFrontend);
}

export async function createRecurringExpense({
  title,
  amount,
  amountPaise: providedPaise,
  payerId,
  participantIds = [],
  splitType = 'equal',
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

  const resolvedParticipants =
    Array.isArray(participantIds) && participantIds.length > 0
      ? Array.from(new Set(participantIds.map((id) => id.toString())))
      : memberIds;

  for (const pId of resolvedParticipants) {
    if (!memberIds.includes(pId)) {
      throw new AppError(`Participant ${pId} is not a member of this household.`, 400);
    }
  }

  const parsedNextDue = nextDueDate ? new Date(nextDueDate) : advanceDateByFrequency(new Date(), frequency);
  if (isNaN(parsedNextDue.getTime())) {
    throw new AppError('Invalid nextDueDate.', 400);
  }

  const item = await RecurringExpense.create({
    household: householdId,
    title: title.trim(),
    amountPaise,
    payer: resolvedPayerId,
    participants: resolvedParticipants,
    splitType: ['equal', 'custom', 'percentage'].includes(splitType) ? splitType : 'equal',
    frequency: ['daily', 'weekly', 'monthly', 'yearly'].includes(frequency) ? frequency : 'monthly',
    nextDueDate: parsedNextDue,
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

export async function triggerRecurringExpense(id, userId, householdId, emitSocket) {
  const item = await RecurringExpense.findOne({ _id: id, household: householdId });
  if (!item) throw new AppError('Recurring expense not found.', 404);

  const expense = await addExpense({
    title: item.title,
    description: `Recurring (${item.frequency})`,
    amountPaise: item.amountPaise,
    payerId: item.payer,
    createdById: userId,
    splitType: 'equal',
    participantIds: item.participants.map((p) => p.toString()),
    householdId,
    emitSocket,
  });

  item.nextDueDate = advanceDateByFrequency(item.nextDueDate, item.frequency);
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

function formatRecurringForFrontend(doc) {
  const json = doc.toJSON();
  json.amount = (doc.amountPaise || 0) / 100;
  json.payer = doc.payer?.name || 'Unknown';
  json.payerId = doc.payer?._id || doc.payer;
  json.participants = (doc.participants || []).map((p) => (typeof p === 'object' ? p.name : p));
  json.participantIds = (doc.participants || []).map((p) => (typeof p === 'object' ? p._id || p.id : p));
  json.createdBy = doc.createdBy?.name || 'Unknown';
  json.createdById = doc.createdBy?._id || doc.createdBy;
  return json;
}
