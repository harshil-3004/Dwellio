import Bill from '../models/Bill.js';
import BillPayment from '../models/BillPayment.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';
import { addExpense, deleteExpense } from './expense.service.js';
import { advanceDateByFrequency, normalizeAnchorDay } from '../utils/dateRollover.js';

const BILL_POPULATE = [
  { path: 'payer', select: 'name color avatar' },
  { path: 'participants', select: 'name color avatar' },
];

const BILL_FREQUENCIES = ['none', 'weekly', 'monthly', 'quarterly', 'yearly'];

function computeDueMeta(dueDate, fallbackDaysLeft = 0) {
  if (!dueDate) {
    return { parsedDueDate: null, computedDays: fallbackDaysLeft, formattedDue: null };
  }
  const parsedDueDate = new Date(dueDate);
  if (isNaN(parsedDueDate.getTime())) {
    return { parsedDueDate: null, computedDays: fallbackDaysLeft, formattedDue: null };
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(parsedDueDate);
  target.setHours(0, 0, 0, 0);
  const computedDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  const formattedDue = target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { parsedDueDate, computedDays, formattedDue };
}

function advanceBillDueDate(dueDate, frequency, anchorDay = null) {
  const base = dueDate ? new Date(dueDate) : new Date();
  const resolvedAnchor = normalizeAnchorDay(anchorDay, base);
  const next = advanceDateByFrequency(base, frequency, { anchorDay: resolvedAnchor });
  return {
    dueDateStr: next.toISOString().split('T')[0],
    anchorDay: resolvedAnchor,
  };
}

function statusFromDays(daysLeft) {
  if (daysLeft < 0) return 'overdue';
  if (daysLeft <= 3) return 'due-soon';
  return 'upcoming';
}

/**
 * Get all bills for a household.
 */
export async function getBills(householdId) {
  const bills = await Bill.find({ household: householdId })
    .populate(BILL_POPULATE)
    .sort({ createdAt: -1 });

  return bills.map(formatBillForFrontend);
}

/**
 * Add a new bill.
 */
export async function addBill({
  name,
  amount,
  amountPaise: providedPaise,
  billingType = 'fixed',
  needsAmount = false,
  due,
  dueDate,
  daysLeft,
  status,
  payerId,
  participantIds,
  icon,
  recurringFrequency = 'none',
  anchorDay = null,
  householdId,
  actorId,
  emitSocket,
}) {
  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m.toString());

  const resolvedPayerId = (payerId || actorId).toString();
  if (!memberIds.includes(resolvedPayerId)) {
    throw new AppError('Payer must be a member of this household.', 400);
  }

  const rawParticipants =
    Array.isArray(participantIds) && participantIds.length > 0
      ? Array.from(new Set(participantIds.map((id) => id.toString())))
      : [resolvedPayerId];

  for (const pId of rawParticipants) {
    if (!memberIds.includes(pId)) {
      throw new AppError('All bill participants must be members of this household.', 400);
    }
  }

  const { parsedDueDate, computedDays, formattedDue } = computeDueMeta(
    dueDate,
    typeof daysLeft === 'number' ? daysLeft : 0
  );
  const computedDue = due || formattedDue || 'Soon';

  let billStatus = status || 'upcoming';
  if (billStatus !== 'paid' && typeof computedDays === 'number') {
    billStatus = statusFromDays(computedDays);
  }

  const cleanBillingType = billingType === 'variable' ? 'variable' : 'fixed';
  const rawPaise =
    providedPaise !== undefined && providedPaise !== null && providedPaise !== ''
      ? parseInt(providedPaise, 10)
      : amount !== undefined && amount !== null && amount !== ''
      ? Math.round(Number(amount) * 100)
      : 0;

  let resolvedAmountPaise = null;
  let cleanAmount = 0;
  let resolvedNeedsAmount = false;

  if (cleanBillingType === 'variable' && (needsAmount || !Number.isInteger(rawPaise) || rawPaise <= 0)) {
    resolvedNeedsAmount = true;
    resolvedAmountPaise = null;
    cleanAmount = 0;
  } else {
    if (!Number.isInteger(rawPaise) || rawPaise <= 0) {
      throw new AppError('Amount must be greater than 0.', 400);
    }
    resolvedAmountPaise = rawPaise;
    cleanAmount = rawPaise / 100;
    resolvedNeedsAmount = false;
  }

  const cycleKey = parsedDueDate
    ? parsedDueDate.toISOString().slice(0, 7)
    : new Date().toISOString().slice(0, 7);

  const cleanFrequency = BILL_FREQUENCIES.includes(recurringFrequency) ? recurringFrequency : 'none';
  const resolvedAnchorDay = parsedDueDate
    ? normalizeAnchorDay(anchorDay, parsedDueDate)
    : anchorDay || null;

  const bill = await Bill.create({
    name: name.trim(),
    amount: cleanAmount,
    amountPaise: resolvedAmountPaise,
    billingType: cleanBillingType,
    needsAmount: resolvedNeedsAmount,
    cycleKey,
    due: computedDue,
    dueDate: parsedDueDate,
    daysLeft: computedDays,
    status: billStatus,
    payer: resolvedPayerId,
    createdBy: actorId || resolvedPayerId,
    participants: rawParticipants,
    icon: icon || 'Zap',
    recurringFrequency: cleanFrequency,
    anchorDay: resolvedAnchorDay,
    household: householdId,
  });

  const populated = await Bill.findById(bill._id).populate(BILL_POPULATE);
  const formatted = formatBillForFrontend(populated);

  const actor = actorId ? await User.findById(actorId) : null;
  const actorName = actor?.name || populated.payer?.name || 'Someone';

  await createActivity({
    text: `${actorName} added bill: ${bill.name} (₹${cleanAmount.toLocaleString('en-IN')})`,
    actorId: actorId || resolvedPayerId,
    type: 'bill',
    householdId,
  });

  await fanOutNotification({
    actorId: actorId || resolvedPayerId,
    actorName,
    householdId,
    type: 'bill',
    title: `📄 ${actorName} added a new bill`,
    message: `${bill.name} (₹${cleanAmount.toLocaleString('en-IN')}) · due ${computedDue}`,
    entityId: bill._id.toString(),
    entityType: 'bill',
    actionUrl: '/bills',
    metadata: { billName: bill.name, amount: cleanAmount },
    emitSocket,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:created', formatted, { room: true });
  }

  return formatted;
}

/**
 * Update a bill (strictly whitelisted fields).
 */
export async function updateBill(billId, householdId, rawUpdates, emitSocket) {
  const existing = await Bill.findOne({ _id: billId, household: householdId });
  if (!existing) throw new AppError('Bill not found.', 404);

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m.toString());

  if (typeof rawUpdates.name === 'string' && rawUpdates.name.trim()) {
    existing.name = rawUpdates.name.trim();
  }

  if (rawUpdates.billingType === 'fixed' || rawUpdates.billingType === 'variable') {
    existing.billingType = rawUpdates.billingType;
  }

  if (rawUpdates.amount !== undefined || rawUpdates.amountPaise !== undefined) {
    const rawPaise =
      rawUpdates.amountPaise !== undefined && rawUpdates.amountPaise !== null && rawUpdates.amountPaise !== ''
        ? parseInt(rawUpdates.amountPaise, 10)
        : Math.round(Number(rawUpdates.amount) * 100);
    if (!Number.isInteger(rawPaise) || rawPaise <= 0) {
      throw new AppError('Amount must be greater than 0.', 400);
    }
    existing.amountPaise = rawPaise;
    existing.amount = rawPaise / 100;
    existing.needsAmount = false;
  }

  if (typeof rawUpdates.icon === 'string' && rawUpdates.icon.trim()) {
    existing.icon = rawUpdates.icon.trim();
  }

  if (rawUpdates.recurringFrequency && BILL_FREQUENCIES.includes(rawUpdates.recurringFrequency)) {
    existing.recurringFrequency = rawUpdates.recurringFrequency;
  }

  if (rawUpdates.payerId) {
    const pId = rawUpdates.payerId.toString();
    if (!memberIds.includes(pId)) {
      throw new AppError('Payer must be a member of this household.', 400);
    }
    existing.payer = pId;
  }

  if (Array.isArray(rawUpdates.participantIds) && rawUpdates.participantIds.length > 0) {
    const uniqueParticipants = Array.from(new Set(rawUpdates.participantIds.map((id) => id.toString())));
    for (const pId of uniqueParticipants) {
      if (!memberIds.includes(pId)) {
        throw new AppError('All bill participants must be members of this household.', 400);
      }
    }
    existing.participants = uniqueParticipants;
  }

  if (rawUpdates.dueDate !== undefined) {
    const { parsedDueDate, computedDays, formattedDue } = computeDueMeta(rawUpdates.dueDate, existing.daysLeft);
    if (parsedDueDate) {
      existing.dueDate = parsedDueDate;
      existing.anchorDay = parsedDueDate.getUTCDate();
      existing.daysLeft = computedDays;
      existing.due = typeof rawUpdates.due === 'string' && rawUpdates.due.trim() ? rawUpdates.due.trim() : formattedDue;
      if (existing.status !== 'paid') {
        existing.status = statusFromDays(computedDays);
      }
    }
  } else if (typeof rawUpdates.due === 'string') {
    existing.due = rawUpdates.due.trim();
  }

  if (rawUpdates.status && ['upcoming', 'due-soon', 'overdue', 'paid'].includes(rawUpdates.status)) {
    existing.status = rawUpdates.status;
  }

  await existing.save();

  const populated = await Bill.findById(existing._id).populate(BILL_POPULATE);
  const formatted = formatBillForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:updated', formatted, { room: true });
  }
  return formatted;
}

/**
 * Delete a bill (restricted to creator, payer, or Admin).
 */
export async function deleteBill(billId, userId, householdId, emitSocket) {
  const existing = await Bill.findOne({ _id: billId, household: householdId });
  if (!existing) throw new AppError('Bill not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);

  const userIdStr = userId.toString();
  const isAuthorized =
    actor.role === 'Admin' ||
    existing.payer?.toString() === userIdStr ||
    (existing.createdBy && existing.createdBy.toString() === userIdStr);

  if (!isAuthorized) {
    throw new AppError('Only the bill creator, responsible payer, or a household admin can delete this bill.', 403);
  }

  await Bill.deleteOne({ _id: billId, household: householdId });

  await createActivity({
    text: `${actor.name} deleted bill "${existing.name}"`,
    actorId: userId,
    type: 'bill',
    householdId,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:deleted', { id: billId }, { room: true });
  }

  return true;
}

/**
 * Enter or update the amount for a variable bill so it can be marked paid.
 */
export async function setBillAmount({ billId, householdId, amountPaise, amount, emitSocket }) {
  const bill = await Bill.findOne({ _id: billId, household: householdId });
  if (!bill) throw new AppError('Bill not found.', 404);

  const parsedPaise =
    amountPaise !== undefined && amountPaise !== null
      ? parseInt(amountPaise, 10)
      : Math.round(Number(amount) * 100);

  if (!Number.isInteger(parsedPaise) || parsedPaise <= 0) {
    throw new AppError('Amount must be greater than 0.', 400);
  }

  bill.amountPaise = parsedPaise;
  bill.amount = parsedPaise / 100;
  bill.needsAmount = false;
  await bill.save();

  const populated = await Bill.findById(bill._id).populate(BILL_POPULATE);
  const formatted = formatBillForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:updated', formatted, { room: true });
  }
  return formatted;
}

/**
 * Toggle a bill's paid status, recording immutable BillPayment history,
 * optionally creating/reverting linked Expense, and advancing recurring cycle.
 */
export async function toggleBillPaid(billId, userId, householdId, emitSocket, options = {}) {
  const bill = await Bill.findOne({ _id: billId, household: householdId }).populate('payer', 'name');
  if (!bill) throw new AppError('Bill not found.', 404);

  const wasPaid = bill.status === 'paid';
  const billAmountPaise = bill.amountPaise || Math.round((Number(bill.amount) || 0) * 100);

  if (!wasPaid && bill.billingType === 'variable' && (bill.needsAmount || billAmountPaise <= 0)) {
    throw new AppError('Enter the bill amount before marking this variable bill as paid.', 400);
  }

  if (wasPaid) {
    if (bill.dueDate) {
      const { computedDays } = computeDueMeta(bill.dueDate, bill.daysLeft);
      bill.daysLeft = computedDays;
    }
    bill.status = statusFromDays(typeof bill.daysLeft === 'number' ? bill.daysLeft : 0);

    // Mark latest paid BillPayment record as reverted (never deletes history)
    await BillPayment.findOneAndUpdate(
      { bill: bill._id, household: householdId, status: 'paid' },
      { status: 'reverted', revertedAt: new Date(), revertedBy: userId },
      { sort: { paidAt: -1 } }
    );

    if (options?.revertExpense !== false && bill.linkedExpense) {
      try {
        await deleteExpense(bill.linkedExpense.toString(), userId, householdId, emitSocket);
      } catch {
        // Ignore if linked expense was already deleted manually
      }
      bill.linkedExpense = null;
    }
  } else {
    bill.status = 'paid';
  }

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';

  // Optionally record paid bill into Expenses ledger once (tracked by bill.linkedExpense)
  if (!wasPaid && options?.recordExpense && !bill.linkedExpense && billAmountPaise > 0) {
    const participantIds =
      bill.participants && bill.participants.length > 0
        ? bill.participants.map((p) => p.toString())
        : [bill.payer?._id?.toString() || userId.toString()];

    const createdExpense = await addExpense({
      title: `${bill.name} Bill`,
      description: `Recorded from Bills (${bill.due || 'Settled'})`,
      category: bill.name?.toLowerCase().includes('rent') ? 'Rent' : 'Utilities',
      amountPaise: billAmountPaise,
      payerId: bill.payer?._id || bill.payer || userId,
      createdById: userId,
      splitType: 'equal',
      participantIds,
      householdId,
      emitSocket,
    });
    bill.linkedExpense = createdExpense.id;
  }

  // Record immutable cycle payment history when transitioning to paid
  if (!wasPaid && billAmountPaise > 0) {
    const cycleKey =
      bill.cycleKey ||
      (bill.dueDate ? new Date(bill.dueDate).toISOString().slice(0, 7) : new Date().toISOString().slice(0, 7));

    await BillPayment.create({
      bill: bill._id,
      billName: bill.name,
      household: householdId,
      cycleKey,
      amountPaise: billAmountPaise,
      paidBy: userId,
      paidAt: new Date(),
      note: typeof options?.note === 'string' ? options.note.trim().slice(0, 200) : '',
      linkedExpense: bill.linkedExpense || null,
      status: 'paid',
    });
  }

  // Generate next cycle automatically for recurring bills when settled
  let nextBill = null;
  if (!wasPaid && bill.recurringFrequency && bill.recurringFrequency !== 'none' && !bill.nextCycleCreated) {
    bill.nextCycleCreated = true;
    const { dueDateStr: nextDueStr, anchorDay: nextAnchorDay } = advanceBillDueDate(
      bill.dueDate,
      bill.recurringFrequency,
      bill.anchorDay
    );
    const isVariable = bill.billingType === 'variable';
    nextBill = await addBill({
      name: bill.name,
      amount: isVariable ? 0 : bill.amount,
      amountPaise: isVariable ? null : billAmountPaise,
      billingType: bill.billingType || 'fixed',
      needsAmount: isVariable,
      dueDate: nextDueStr,
      payerId: bill.payer?._id || bill.payer,
      participantIds: (bill.participants || []).map((p) => p.toString()),
      icon: bill.icon,
      recurringFrequency: bill.recurringFrequency,
      anchorDay: nextAnchorDay,
      householdId,
      actorId: userId,
      emitSocket,
    });
  }

  await bill.save();

  if (!wasPaid) {
    await createActivity({
      text: `${actorName} marked ${bill.name} bill as paid`,
      actorId: userId,
      type: 'bill',
      householdId,
    });

    const formattedAmount = `₹${Number(bill.amount).toLocaleString('en-IN')}`;
    await fanOutNotification({
      actorId: userId,
      actorName,
      householdId,
      type: 'bill',
      title: `📄 ${actorName} marked a bill as paid`,
      message: `${bill.name} (${formattedAmount}) has been marked as settled.`,
      entityId: billId,
      entityType: 'bill',
      actionUrl: '/bills',
      metadata: { billName: bill.name, amount: bill.amount },
      emitSocket,
    });
  }

  const populated = await Bill.findById(bill._id).populate(BILL_POPULATE);
  const formatted = formatBillForFrontend(populated);
  if (nextBill) {
    formatted.nextBill = nextBill;
  }

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:toggled', formatted, { room: true });
  }

  return formatted;
}

/**
 * Sync overdue bill statuses and send reminders at most once per 24h when due today or overdue.
 */
export async function processBillDueReminders(emitSocket = null) {
  const unpaidBills = await Bill.find({ status: { $ne: 'paid' }, dueDate: { $ne: null } });
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  let reminded = 0;

  for (const bill of unpaidBills) {
    const { computedDays } = computeDueMeta(bill.dueDate, bill.daysLeft);
    const nextStatus = statusFromDays(computedDays);
    let dirty = false;

    if (bill.daysLeft !== computedDays || bill.status !== nextStatus) {
      bill.daysLeft = computedDays;
      bill.status = nextStatus;
      dirty = true;
    }

    const lastSent = bill.lastReminderSentAt ? new Date(bill.lastReminderSentAt).getTime() : 0;
    const dueForReminder = computedDays <= 0 && Date.now() - lastSent > ONE_DAY_MS;

    if (dueForReminder) {
      bill.lastReminderSentAt = new Date();
      dirty = true;
      reminded += 1;

      const label =
        computedDays === 0 ? 'due today' : `overdue by ${Math.abs(computedDays)} day${Math.abs(computedDays) === 1 ? '' : 's'}`;

      await fanOutNotification({
        actorId: bill.payer,
        actorName: 'Bill Reminder',
        householdId: bill.household,
        type: 'bill',
        title: `⚡ ${bill.name} bill ${computedDays < 0 ? 'overdue' : 'due today'}`,
        message: `₹${Number(bill.amount).toLocaleString('en-IN')} is ${label}.`,
        entityId: bill._id.toString(),
        entityType: 'bill',
        actionUrl: '/bills',
        emitSocket,
      }).catch(() => {});
    }

    if (dirty) {
      await bill.save().catch(() => {});
    }
  }

  return reminded;
}

/**
 * Return immutable cycle-by-cycle payment history for a bill (grouped by billName within household).
 */
export async function getBillHistory(billId, householdId) {
  const bill = await Bill.findOne({ _id: billId, household: householdId }).select('name');
  if (!bill) throw new AppError('Bill not found.', 404);

  const payments = await BillPayment.find({
    household: householdId,
    billName: bill.name,
  })
    .populate('paidBy', 'name color avatar')
    .sort({ paidAt: -1 });

  return payments.map((p) => {
    const json = p.toJSON();
    json.paidByName = p.paidBy?.name || 'Former Member';
    json.paidById = (p.paidBy?._id || p.paidBy)?.toString();
    json.linkedExpenseId = p.linkedExpense ? p.linkedExpense.toString() : null;
    return json;
  });
}

/**
 * Compute monthly bill spend trend from paid (non-reverted) BillPayment history.
 */
export async function getBillTrends(householdId) {
  const payments = await BillPayment.find({
    household: householdId,
    status: 'paid',
  }).sort({ cycleKey: 1 });

  const byMonth = new Map();
  for (const p of payments) {
    const entry = byMonth.get(p.cycleKey) || { cycleKey: p.cycleKey, totalPaise: 0, count: 0 };
    entry.totalPaise += p.amountPaise || 0;
    entry.count += 1;
    byMonth.set(p.cycleKey, entry);
  }

  const months = Array.from(byMonth.values()).map((m) => ({
    ...m,
    total: m.totalPaise / 100,
  }));

  return { months };
}

function formatBillForFrontend(doc) {
  const json = doc.toJSON();
  json.payer = doc.payer?.name || 'Former Member';
  json.payerId = doc.payer?._id || doc.payer;
  json.createdById = doc.createdBy?._id || doc.createdBy || null;
  json.billingType = doc.billingType || 'fixed';
  json.needsAmount = Boolean(doc.needsAmount);
  json.amountPaise =
    doc.amountPaise !== undefined && doc.amountPaise !== null
      ? doc.amountPaise
      : doc.amount
      ? Math.round(Number(doc.amount) * 100)
      : null;
  json.participants = (doc.participants || []).map((p) => (typeof p === 'object' ? p.name : p));
  json.participantIds = (doc.participants || []).map((p) => (typeof p === 'object' ? p._id || p.id : p));

  if (doc.dueDate && json.status !== 'paid') {
    const { computedDays } = computeDueMeta(doc.dueDate, json.daysLeft);
    json.daysLeft = computedDays;
    json.status = statusFromDays(computedDays);
  }

  return json;
}
