import Expense from '../models/Expense.js';
import User from '../models/User.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';
import {
  calculateEqualSplitPaise,
  calculatePercentageSplitPaise,
  calculateSharesRatioSplitPaise,
} from './balance.service.js';

/**
 * Get all active expenses for a household.
 */
export async function getExpenses(householdId) {
  const expenses = await Expense.find({
    household: householdId,
    status: { $ne: 'deleted' },
  })
    .populate('payer', 'name color avatar')
    .populate('createdBy', 'name color avatar')
    .populate('shares.user', 'name color avatar')
    .populate('participants', 'name color avatar')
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
  })
    .populate('payer', 'name color avatar')
    .populate('createdBy', 'name color avatar')
    .populate('shares.user', 'name color avatar')
    .populate('participants', 'name color avatar');

  if (!expense) throw new AppError('Expense not found.', 404);
  return formatExpenseForFrontend(expense);
}

/**
 * Add a new expense and trigger activities, notifications & socket events.
 */
export async function addExpense({
  title,
  description = '',
  amount,
  amountPaise: providedPaise,
  payerId,
  createdById,
  splitType = 'equal',
  participantIds = [],
  shares: providedShares = null,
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
    })
      .populate('payer', 'name color avatar')
      .populate('createdBy', 'name color avatar')
      .populate('shares.user', 'name color avatar')
      .populate('participants', 'name color avatar');
    if (existing) {
      return formatExpenseForFrontend(existing);
    }
  }

  // Calculate amount in integer paise
  const amountPaise =
    providedPaise !== undefined
      ? parseInt(providedPaise, 10)
      : Math.round(Number(amount) * 100);

  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new AppError('Amount must be greater than 0.', 400);
  }

  // Validate household
  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  const memberIds = household.members.map((m) => m.toString());

  // Validate payer
  const payerIdStr = (payerId || createdById).toString();
  if (!memberIds.includes(payerIdStr)) {
    throw new AppError('Payer must be a member of this household.', 400);
  }

  const payer = await User.findById(payerIdStr);
  if (!payer) throw new AppError('Payer not found.', 404);

  // Validate participants / shares
  let finalShares = [];

  if (splitType === 'equal') {
    const targetParticipants =
      participantIds && participantIds.length > 0
        ? participantIds.map((id) => id.toString())
        : [payerIdStr];

    // Ensure all participants belong to household
    for (const pId of targetParticipants) {
      if (!memberIds.includes(pId)) {
        throw new AppError(`Participant ${pId} is not a member of this household.`, 400);
      }
    }

    finalShares = calculateEqualSplitPaise(amountPaise, targetParticipants);
  } else if (splitType === 'exact' || splitType === 'custom') {
    if (!providedShares || !Array.isArray(providedShares) || providedShares.length === 0) {
      throw new AppError('Exact split requires valid amounts for each participant.', 400);
    }

    let sumShares = 0;
    finalShares = providedShares.map((s) => {
      const uId = (s.userId || s.user).toString();
      if (!memberIds.includes(uId)) {
        throw new AppError(`Participant ${uId} is not a member of this household.`, 400);
      }
      const sPaise =
        s.amountPaise !== undefined
          ? parseInt(s.amountPaise, 10)
          : Math.round(Number(s.amount) * 100);

      if (!Number.isInteger(sPaise) || sPaise <= 0) {
        throw new AppError('Each share amount must be greater than 0.', 400);
      }
      sumShares += sPaise;
      return {
        user: uId,
        amountPaise: sPaise,
      };
    });

    if (sumShares !== amountPaise) {
      throw new AppError(
        `Sum of shares (₹${(sumShares / 100).toFixed(2)}) must exactly equal total amount (₹${(amountPaise / 100).toFixed(2)}).`,
        400
      );
    }
  } else if (splitType === 'percentage') {
    if (!providedShares || !Array.isArray(providedShares) || providedShares.length === 0) {
      throw new AppError('Percentage split requires percentage for each participant.', 400);
    }

    const percentageEntries = providedShares.map((s) => {
      const uId = (s.userId || s.user).toString();
      if (!memberIds.includes(uId)) {
        throw new AppError(`Participant ${uId} is not a member of this household.`, 400);
      }
      const pct = parseFloat(s.percentage ?? s.value ?? s.amount);
      if (isNaN(pct) || pct <= 0) {
        throw new AppError('Each percentage must be greater than 0.', 400);
      }
      return { userId: uId, percentage: pct };
    });

    finalShares = calculatePercentageSplitPaise(amountPaise, percentageEntries);
  } else if (splitType === 'shares') {
    if (!providedShares || !Array.isArray(providedShares) || providedShares.length === 0) {
      throw new AppError('Shares split requires share ratio count for each participant.', 400);
    }

    const ratioEntries = providedShares.map((s) => {
      const uId = (s.userId || s.user).toString();
      if (!memberIds.includes(uId)) {
        throw new AppError(`Participant ${uId} is not a member of this household.`, 400);
      }
      const sharesCount = parseFloat(s.shares ?? s.value ?? s.amount ?? 1);
      if (isNaN(sharesCount) || sharesCount <= 0) {
        throw new AppError('Each participant share count must be greater than 0.', 400);
      }
      return { userId: uId, shares: sharesCount };
    });

    finalShares = calculateSharesRatioSplitPaise(amountPaise, ratioEntries);
  } else {
    throw new AppError(`Unsupported split type: ${splitType}`, 400);
  }

  const distinctParticipants = Array.from(new Set(finalShares.map((s) => s.user.toString())));

  // Create Expense record
  const expense = await Expense.create({
    title: title.trim(),
    description: description ? description.trim() : '',
    amountPaise,
    amount: amountPaise / 100,
    payer: payerIdStr,
    createdBy: createdById,
    splitType,
    shares: finalShares,
    participants: distinctParticipants,
    clientRequestId,
    status: 'active',
    household: householdId,
  });

  const formattedAmount = `₹${(amountPaise / 100).toLocaleString('en-IN')}`;

  // Create Activity entry
  await createActivity({
    text: `${payer.name} added ${formattedAmount} for ${title.trim()}`,
    actorId: createdById,
    type: 'expense',
    householdId,
  });

  // Fan out notification to each participant (except payer)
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
      message: `${title} · ${formattedAmount} (Your share: ${shareAmount})`,
      entityId: expense._id.toString(),
      entityType: 'expense',
      actionUrl: '/expenses',
      targetRecipientIds: [participantId],
      metadata: {
        amountPaise,
        amount: amountPaise / 100,
        sharePaise: share.amountPaise,
        shareAmount: share.amountPaise / 100,
        title,
      },
      emitSocket,
    });
  }

  const populated = await Expense.findById(expense._id)
    .populate('payer', 'name color avatar')
    .populate('createdBy', 'name color avatar')
    .populate('shares.user', 'name color avatar')
    .populate('participants', 'name color avatar');

  const formatted = formatExpenseForFrontend(populated);

  // Emit real-time events to all clients in household room
  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:created', formatted, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatted;
}

/**
 * Update an existing expense and log audit activity.
 */
export async function updateExpense(expenseId, householdId, updates, userId, emitSocket) {
  const existing = await Expense.findOne({
    _id: expenseId,
    household: householdId,
    status: { $ne: 'deleted' },
  }).populate('payer', 'name');

  if (!existing) throw new AppError('Expense not found.', 404);

  const actor = await User.findById(userId);
  const changes = [];

  if (updates.title && updates.title !== existing.title) {
    changes.push(`title to "${updates.title}"`);
    existing.title = updates.title.trim();
  }

  if (updates.amount !== undefined) {
    const newPaise = Math.round(Number(updates.amount) * 100);
    if (newPaise !== existing.amountPaise) {
      changes.push(
        `amount from ₹${(existing.amountPaise / 100).toLocaleString('en-IN')} to ₹${(newPaise / 100).toLocaleString('en-IN')}`
      );
      existing.amountPaise = newPaise;
      existing.amount = newPaise / 100;

      // Re-split shares equally if equal split
      if (existing.splitType === 'equal') {
        const participantIds = existing.shares.map((s) => s.user.toString());
        existing.shares = calculateEqualSplitPaise(newPaise, participantIds);
      }
    }
  }

  await existing.save();

  if (changes.length > 0) {
    await createActivity({
      text: `${actor?.name || 'Someone'} edited "${existing.title}": changed ${changes.join(', ')}`,
      actorId: userId,
      type: 'expense',
      householdId,
    });
  }

  const populated = await Expense.findById(expenseId)
    .populate('payer', 'name color avatar')
    .populate('createdBy', 'name color avatar')
    .populate('shares.user', 'name color avatar')
    .populate('participants', 'name color avatar');

  const formatted = formatExpenseForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:updated', formatted, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatted;
}

/**
 * Soft delete an expense and notify flatmates.
 */
export async function deleteExpense(expenseId, userId, householdId, emitSocket) {
  const expense = await Expense.findOneAndUpdate(
    { _id: expenseId, household: householdId, status: { $ne: 'deleted' } },
    {
      status: 'deleted',
      deletedAt: new Date(),
      deletedBy: userId,
    },
    { new: true }
  ).populate('payer', 'name');

  if (!expense) throw new AppError('Expense not found or already deleted.', 404);

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';
  const formattedAmount = `₹${((expense.amountPaise || 0) / 100).toLocaleString('en-IN')}`;

  await createActivity({
    text: `${actorName} deleted expense "${expense.title}" (${formattedAmount})`,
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
    message: `"${expense.title}" (${formattedAmount}) was removed from shared expenses.`,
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
  const expense = await Expense.findOneAndUpdate(
    { _id: expenseId, household: householdId },
    { settled: true },
    { new: true }
  ).populate('payer', 'name');

  if (!expense) throw new AppError('Expense not found.', 404);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'expense:settled', { id: expenseId }, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatExpenseForFrontend(expense);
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
  json.time = doc.time || (doc.createdAt ? new Date(doc.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }) : null);

  // Format shares
  json.shares = (doc.shares || []).map((s) => ({
    user: s.user?.name || 'Unknown',
    userId: s.user?._id || s.user,
    userColor: s.user?.color || null,
    amountPaise: s.amountPaise,
    amount: (s.amountPaise || 0) / 100,
  }));

  // Map participants array of names & IDs for frontend display
  if (json.shares.length > 0) {
    json.participants = json.shares.map((s) => s.user);
    json.participantIds = json.shares.map((s) => s.userId);
  } else {
    json.participants = (doc.participants || []).map((p) =>
      typeof p === 'object' ? p.name : p
    );
    json.participantIds = (doc.participants || []).map((p) =>
      typeof p === 'object' ? p._id : p
    );
  }

  return json;
}
