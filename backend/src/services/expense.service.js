import Expense from '../models/Expense.js';
import User from '../models/User.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { validateImageDataUrl } from '../utils/imageDataUrl.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

const EXPENSE_CATEGORIES = ['Food', 'Groceries', 'Utilities', 'Rent', 'Household', 'Transport', 'Entertainment', 'Other'];
import {
  calculateEqualSplitPaise,
  calculatePercentageSplitPaise,
  calculateSharesRatioSplitPaise,
} from './balance.service.js';

const EXPENSE_POPULATE = [
  { path: 'payer', select: 'name color avatar' },
  { path: 'createdBy', select: 'name color avatar' },
  { path: 'shares.user', select: 'name color avatar' },
  { path: 'participants', select: 'name color avatar' },
];

/**
 * Shared validation and share calculation for equal, exact, percentage, and ratio splits.
 */
function computeFinalShares({
  amountPaise,
  payerIdStr,
  memberIds,
  splitType = 'equal',
  participantIds = [],
  shares: providedShares = null,
}) {
  if (splitType === 'equal') {
    const rawIds =
      participantIds && participantIds.length > 0
        ? participantIds.map((id) => id.toString())
        : [payerIdStr];
    const targetParticipants = Array.from(new Set(rawIds));

    for (const pId of targetParticipants) {
      if (!memberIds.includes(pId)) {
        throw new AppError(`Participant ${pId} is not a member of this household.`, 400);
      }
    }

    return calculateEqualSplitPaise(amountPaise, targetParticipants);
  }

  if (splitType === 'exact' || splitType === 'custom') {
    if (!providedShares || !Array.isArray(providedShares) || providedShares.length === 0) {
      throw new AppError('Exact split requires valid amounts for each participant.', 400);
    }

    const seen = new Set();
    let sumShares = 0;
    const finalShares = providedShares.map((s) => {
      const uId = (s.userId || s.user || '').toString();
      if (!uId || !memberIds.includes(uId)) {
        throw new AppError(`Participant ${uId || 'unknown'} is not a member of this household.`, 400);
      }
      if (seen.has(uId)) {
        throw new AppError('Duplicate participant in exact split.', 400);
      }
      seen.add(uId);

      const sPaise =
        s.amountPaise !== undefined
          ? parseInt(s.amountPaise, 10)
          : Math.round(Number(s.amount) * 100);

      if (!Number.isInteger(sPaise) || sPaise <= 0) {
        throw new AppError('Each share amount must be greater than 0.', 400);
      }
      sumShares += sPaise;
      return { user: uId, amountPaise: sPaise };
    });

    if (sumShares !== amountPaise) {
      throw new AppError(
        `Sum of shares (₹${(sumShares / 100).toFixed(2)}) must exactly equal total amount (₹${(amountPaise / 100).toFixed(2)}).`,
        400
      );
    }
    return finalShares;
  }

  if (splitType === 'percentage') {
    if (!providedShares || !Array.isArray(providedShares) || providedShares.length === 0) {
      throw new AppError('Percentage split requires percentage for each participant.', 400);
    }

    const seen = new Set();
    const percentageEntries = providedShares.map((s) => {
      const uId = (s.userId || s.user || '').toString();
      if (!uId || !memberIds.includes(uId)) {
        throw new AppError(`Participant ${uId || 'unknown'} is not a member of this household.`, 400);
      }
      if (seen.has(uId)) {
        throw new AppError('Duplicate participant in percentage split.', 400);
      }
      seen.add(uId);

      const pct = parseFloat(s.percentage ?? s.value ?? s.amount);
      if (isNaN(pct) || pct <= 0) {
        throw new AppError('Each percentage must be greater than 0.', 400);
      }
      return { userId: uId, percentage: pct };
    });

    return calculatePercentageSplitPaise(amountPaise, percentageEntries);
  }

  if (splitType === 'shares') {
    if (!providedShares || !Array.isArray(providedShares) || providedShares.length === 0) {
      throw new AppError('Shares split requires share ratio count for each participant.', 400);
    }

    const seen = new Set();
    const ratioEntries = providedShares.map((s) => {
      const uId = (s.userId || s.user || '').toString();
      if (!uId || !memberIds.includes(uId)) {
        throw new AppError(`Participant ${uId || 'unknown'} is not a member of this household.`, 400);
      }
      if (seen.has(uId)) {
        throw new AppError('Duplicate participant in shares split.', 400);
      }
      seen.add(uId);

      const sharesCount = parseFloat(s.shares ?? s.value ?? s.amount ?? 1);
      if (isNaN(sharesCount) || sharesCount <= 0) {
        throw new AppError('Each participant share count must be greater than 0.', 400);
      }
      return { userId: uId, shares: sharesCount };
    });

    return calculateSharesRatioSplitPaise(amountPaise, ratioEntries);
  }

  throw new AppError(`Unsupported split type: ${splitType}`, 400);
}

function assertExpensePermission(expense, user) {
  const userIdStr = user._id.toString();
  const isCreator = expense.createdBy && (expense.createdBy._id || expense.createdBy).toString() === userIdStr;
  const isPayer = expense.payer && (expense.payer._id || expense.payer).toString() === userIdStr;
  const isAdmin = user.role === 'Admin';
  if (!isCreator && !isPayer && !isAdmin) {
    throw new AppError('Only the expense creator, payer, or a household admin can modify this expense.', 403);
  }
}

/**
 * Get all active expenses for a household.
 */
export async function getExpenses(householdId) {
  const expenses = await Expense.find({
    household: householdId,
    status: { $ne: 'deleted' },
  })
    .populate(EXPENSE_POPULATE)
    .sort({ createdAt: -1 });

  return expenses.map(formatExpenseForFrontend);
}

/**
 * Get a single expense by ID.
 */
export async function getExpenseById(expenseId, householdId) {
  const expense = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  }).populate(EXPENSE_POPULATE);

  if (!expense) throw new AppError('Expense not found.', 404);
  return formatExpenseForFrontend(expense);
}

/**
 * Add a new expense and trigger activities, notifications & socket events.
 */
export async function addExpense({
  title,
  description = '',
  category = 'Other',
  amount,
  amountPaise: providedPaise,
  payerId,
  createdById,
  splitType = 'equal',
  participantIds = [],
  shares: providedShares = null,
  receipt = null,
  clientRequestId = null,
  householdId,
  emitSocket,
}) {
  // Idempotency: return existing expense if matching clientRequestId exists
  if (clientRequestId) {
    const existing = await Expense.findOne({
      household: householdId,
      clientRequestId,
      status: { $ne: 'deleted' },
    }).populate(EXPENSE_POPULATE);
    if (existing) {
      return formatExpenseForFrontend(existing);
    }
  }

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

  const payerIdStr = (payerId || createdById).toString();
  if (!memberIds.includes(payerIdStr)) {
    throw new AppError('Payer must be a member of this household.', 400);
  }

  const payer = await User.findById(payerIdStr);
  if (!payer) throw new AppError('Payer not found.', 404);

  const finalShares = computeFinalShares({
    amountPaise,
    payerIdStr,
    memberIds,
    splitType,
    participantIds,
    shares: providedShares,
  });

  const distinctParticipants = Array.from(new Set(finalShares.map((s) => s.user.toString())));
  const cleanCategory = EXPENSE_CATEGORIES.includes(category) ? category : 'Other';
  const cleanReceipt = validateImageDataUrl(receipt, {
    maxBytes: 1_500_000,
    fieldLabel: 'Receipt image',
  }) || null;

  const expense = await Expense.create({
    title: title.trim(),
    description: description ? description.trim() : '',
    category: cleanCategory,
    amountPaise,
    amount: amountPaise / 100,
    payer: payerIdStr,
    createdBy: createdById,
    splitType,
    shares: finalShares,
    participants: distinctParticipants,
    receipt: cleanReceipt,
    clientRequestId,
    status: 'active',
    household: householdId,
  });

  const formattedAmount = `₹${(amountPaise / 100).toLocaleString('en-IN')}`;

  await createActivity({
    text: `${payer.name} added ${formattedAmount} for ${title.trim()}`,
    actorId: createdById,
    type: 'expense',
    householdId,
  });

  for (const share of finalShares) {
    const participantId = share.user.toString();
    if (participantId === payerIdStr) continue;

    const shareAmount = `₹${(share.amountPaise / 100).toLocaleString('en-IN')}`;
    await fanOutNotification({
      actorId: createdById,
      actorName: payer.name,
      householdId,
      type: 'expense',
      title: `💰 ${payer.name} added an expense`,
      message: `${title.trim()} · ${formattedAmount} (Your share: ${shareAmount})`,
      entityId: expense._id.toString(),
      entityType: 'expense',
      actionUrl: '/expenses',
      targetRecipientIds: [participantId],
      metadata: {
        amountPaise,
        amount: amountPaise / 100,
        sharePaise: share.amountPaise,
        shareAmount: share.amountPaise / 100,
        title: title.trim(),
      },
      emitSocket,
    });
  }

  const populated = await Expense.findById(expense._id).populate(EXPENSE_POPULATE);
  const formatted = formatExpenseForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:created', formatted, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatted;
}

/**
 * Update an existing expense with full split recalculation and ownership enforcement.
 */
export async function updateExpense(expenseId, householdId, updates, userId, emitSocket) {
  const existing = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  }).populate('payer', 'name');

  if (!existing) throw new AppError('Expense not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);
  assertExpensePermission(existing, actor);

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m.toString());

  const changes = [];

  if (typeof updates.title === 'string' && updates.title.trim() && updates.title.trim() !== existing.title) {
    changes.push(`title to "${updates.title.trim()}"`);
    existing.title = updates.title.trim();
  }

  if (typeof updates.description === 'string' && updates.description.trim() !== existing.description) {
    existing.description = updates.description.trim();
  }

  if (updates.category && EXPENSE_CATEGORIES.includes(updates.category) && updates.category !== existing.category) {
    changes.push(`category to ${updates.category}`);
    existing.category = updates.category;
  }

  if (updates.receipt !== undefined) {
    const cleanReceipt = validateImageDataUrl(updates.receipt, {
      maxBytes: 1_500_000,
      fieldLabel: 'Receipt image',
    });
    if (cleanReceipt !== undefined && cleanReceipt !== existing.receipt) {
      changes.push(cleanReceipt ? 'receipt attached' : 'receipt removed');
      existing.receipt = cleanReceipt;
    }
  }

  let nextPayerIdStr = (existing.payer?._id || existing.payer).toString();
  if (updates.payerId && updates.payerId.toString() !== nextPayerIdStr) {
    const candidatePayer = updates.payerId.toString();
    if (!memberIds.includes(candidatePayer)) {
      throw new AppError('Payer must be a member of this household.', 400);
    }
    const newPayer = await User.findById(candidatePayer);
    if (!newPayer) throw new AppError('Payer not found.', 404);
    changes.push(`payer to ${newPayer.name}`);
    existing.payer = candidatePayer;
    nextPayerIdStr = candidatePayer;
  }

  let nextAmountPaise = existing.amountPaise;
  if (updates.amountPaise !== undefined || updates.amount !== undefined) {
    const newPaise =
      updates.amountPaise !== undefined
        ? parseInt(updates.amountPaise, 10)
        : Math.round(Number(updates.amount) * 100);
    if (!Number.isInteger(newPaise) || newPaise <= 0) {
      throw new AppError('Amount must be greater than 0.', 400);
    }
    if (newPaise !== existing.amountPaise) {
      changes.push(
        `amount from ₹${(existing.amountPaise / 100).toLocaleString('en-IN')} to ₹${(newPaise / 100).toLocaleString('en-IN')}`
      );
      nextAmountPaise = newPaise;
      existing.amountPaise = newPaise;
      existing.amount = newPaise / 100;
    }
  }

  const nextSplitType = updates.splitType || existing.splitType || 'equal';
  const splitInputsProvided =
    updates.splitType !== undefined ||
    updates.participantIds !== undefined ||
    updates.shares !== undefined ||
    nextAmountPaise !== existing.amountPaise ||
    updates.amount !== undefined ||
    updates.amountPaise !== undefined;

  if (splitInputsProvided) {
    if (nextSplitType === 'equal') {
      const targetParticipants =
        Array.isArray(updates.participantIds) && updates.participantIds.length > 0
          ? updates.participantIds
          : existing.shares?.length > 0
          ? existing.shares.map((s) => s.user.toString())
          : existing.participants.map((p) => p.toString());

      const finalShares = computeFinalShares({
        amountPaise: nextAmountPaise,
        payerIdStr: nextPayerIdStr,
        memberIds,
        splitType: 'equal',
        participantIds: targetParticipants,
      });
      existing.splitType = 'equal';
      existing.shares = finalShares;
      existing.participants = Array.from(new Set(finalShares.map((s) => s.user.toString())));
    } else if (Array.isArray(updates.shares) && updates.shares.length > 0) {
      const finalShares = computeFinalShares({
        amountPaise: nextAmountPaise,
        payerIdStr: nextPayerIdStr,
        memberIds,
        splitType: nextSplitType,
        participantIds: updates.participantIds || [],
        shares: updates.shares,
      });
      existing.splitType = nextSplitType;
      existing.shares = finalShares;
      existing.participants = Array.from(new Set(finalShares.map((s) => s.user.toString())));
    } else if (nextAmountPaise !== (existing.shares || []).reduce((acc, s) => acc + s.amountPaise, 0)) {
      throw new AppError(
        'Changing amount on a custom/percentage/shares split requires updated participant shares.',
        400
      );
    }
  }

  await existing.save();

  if (changes.length > 0) {
    await createActivity({
      text: `${actor.name} edited "${existing.title}": changed ${changes.join(', ')}`,
      actorId: userId,
      type: 'expense',
      householdId,
    });
  }

  const populated = await Expense.findById(expenseId).populate(EXPENSE_POPULATE);
  const formatted = formatExpenseForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:updated', formatted, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatted;
}

/**
 * Soft delete an expense (creator, payer, or admin only) and notify flatmates.
 */
export async function deleteExpense(expenseId, userId, householdId, emitSocket) {
  const existing = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  });
  if (!existing) throw new AppError('Expense not found or already deleted.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);
  assertExpensePermission(existing, actor);

  existing.status = 'deleted';
  existing.deletedAt = new Date();
  existing.deletedBy = userId;
  await existing.save();

  const actorName = actor.name || 'Someone';
  const formattedAmount = `₹${((existing.amountPaise || 0) / 100).toLocaleString('en-IN')}`;

  await createActivity({
    text: `${actorName} deleted expense "${existing.title}" (${formattedAmount})`,
    actorId: userId,
    type: 'expense',
    householdId,
  });

  await fanOutNotification({
    actorId: userId,
    actorName,
    householdId,
    type: 'expense',
    title: `💰 ${actorName} deleted an expense`,
    message: `"${existing.title}" (${formattedAmount}) was removed from shared expenses.`,
    entityType: 'expense',
    actionUrl: '/expenses',
    emitSocket,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:deleted', { id: expenseId }, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return { deleted: true };
}

/**
 * Legacy support: mark expense settled (retained for backward compatibility).
 */
export async function settleExpense(expenseId, userId, householdId, emitSocket) {
  const existing = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  });
  if (!existing) throw new AppError('Expense not found.', 404);

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);
  assertExpensePermission(existing, actor);

  if (!existing.settled) {
    existing.settled = true;
    await existing.save();
    await createActivity({
      text: `${actor.name} marked expense "${existing.title}" as settled`,
      actorId: userId,
      type: 'settlement',
      householdId,
    });
  }

  const populated = await Expense.findById(existing._id).populate(EXPENSE_POPULATE);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:settled', { id: expenseId }, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatExpenseForFrontend(populated);
}

/**
 * Map an expense document to the frontend's expected shape.
 */
function formatExpenseForFrontend(doc) {
  const json = doc.toJSON();
  json.amount = (doc.amountPaise || 0) / 100;
  json.payer = doc.payer?.name || 'Unknown';
  json.payerId = doc.payer?._id || doc.payer;
  json.payerColor = doc.payer?.color || null;
  json.createdBy = doc.createdBy?.name || null;
  json.createdById = doc.createdBy?._id || doc.createdBy;
  json.createdAt = doc.createdAt;
  json.date = doc.date || (doc.createdAt ? new Date(doc.createdAt).toISOString().split('T')[0] : null);
  json.time =
    doc.time ||
    (doc.createdAt
      ? new Date(doc.createdAt).toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        })
      : null);

  json.shares = (doc.shares || []).map((s) => ({
    user: s.user?.name || 'Unknown',
    userId: s.user?._id || s.user,
    userColor: s.user?.color || null,
    amountPaise: s.amountPaise,
    amount: (s.amountPaise || 0) / 100,
  }));

  if (json.shares.length > 0) {
    json.participants = json.shares.map((s) => s.user);
    json.participantIds = json.shares.map((s) => s.userId);
  } else {
    json.participants = (doc.participants || []).map((p) => (typeof p === 'object' ? p.name : p));
    json.participantIds = (doc.participants || []).map((p) => (typeof p === 'object' ? p._id : p));
  }

  return json;
}
