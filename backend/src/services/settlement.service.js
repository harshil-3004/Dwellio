import Settlement from '../models/Settlement.js';
import User from '../models/User.js';
import Household from '../models/Household.js';
import AppError from '../utils/AppError.js';
import { validateImageDataUrl } from '../utils/imageDataUrl.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';
import { getHouseholdDebtGraph } from './balance.service.js';

/**
 * Record a peer-to-peer settlement payment.
 */
export async function recordSettlement({
  fromId,
  toId,
  amountPaise,
  paymentMethod = 'UPI',
  note = '',
  proof = null,
  householdId,
  createdById,
  clientRequestId = null,
  emitSocket = null,
}) {
  if (!fromId || !toId) {
    throw new AppError('Both payer (from) and recipient (to) are required.', 400);
  }
  if (fromId.toString() === toId.toString()) {
    throw new AppError('Payer and recipient cannot be the same person.', 400);
  }
  if (!amountPaise || !Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new AppError('Settlement amount must be a positive integer in paise.', 400);
  }

  // Idempotency check: if clientRequestId already processed, return existing record
  if (clientRequestId) {
    const existing = await Settlement.findOne({
      household: householdId,
      clientRequestId,
      status: { $ne: 'deleted' },
    })
      .populate('from', 'name avatar color')
      .populate('to', 'name avatar color')
      .populate('createdBy', 'name');
    if (existing) {
      return formatSettlementForFrontend(existing);
    }
  }

  // Validate household membership
  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  const memberIds = household.members.map((m) => m.toString());
  if (!memberIds.includes(fromId.toString())) {
    throw new AppError('Payer is not a member of this household.', 400);
  }
  if (!memberIds.includes(toId.toString())) {
    throw new AppError('Recipient is not a member of this household.', 400);
  }

  // Authorization: only payer, recipient, or household Admin may record a settlement
  const actor = await User.findById(createdById);
  if (!actor || actor.isDeleted) {
    throw new AppError('Acting user not found.', 404);
  }
  const actorIdStr = createdById.toString();
  const isAuthorizedActor =
    actor.role === 'Admin' ||
    actorIdStr === fromId.toString() ||
    actorIdStr === toId.toString();
  if (!isAuthorizedActor) {
    throw new AppError('Only the payer, the recipient, or a household admin can record this settlement.', 403);
  }

  // Validate that settlement amount does not exceed outstanding debt
  const { netPairwiseDebts, memberNetBalances } = await getHouseholdDebtGraph(householdId);
  const directDebt = netPairwiseDebts.find(
    (d) => d.from.id === fromId.toString() && d.to.id === toId.toString()
  );

  const directDebtPaise = directDebt ? directDebt.amountPaise : 0;
  const debtorNetDebt = Math.max(0, -(memberNetBalances.get(fromId.toString()) || 0));
  const creditorNetCredit = Math.max(0, memberNetBalances.get(toId.toString()) || 0);

  // Maximum allowable amount is either direct debt or simplified debt (if debtor owes & creditor is owed)
  const maxAllowable = Math.max(
    directDebtPaise,
    Math.min(debtorNetDebt, creditorNetCredit)
  );

  if (maxAllowable <= 0) {
    throw new AppError('There is no outstanding debt between these members to settle.', 400);
  }

  if (amountPaise > maxAllowable) {
    const formattedMax = `₹${(maxAllowable / 100).toLocaleString('en-IN')}`;
    const formattedAttempt = `₹${(amountPaise / 100).toLocaleString('en-IN')}`;
    throw new AppError(
      `Settlement amount (${formattedAttempt}) cannot exceed outstanding debt of ${formattedMax}.`,
      400
    );
  }

  const fromUser = await User.findById(fromId);
  const toUser = await User.findById(toId);
  if (!fromUser || !toUser) {
    throw new AppError('Payer or recipient account was not found.', 404);
  }

  const validatedProof = validateImageDataUrl(proof, {
    maxBytes: 1_500_000,
    fieldLabel: 'Payment proof image',
  }) || null;

  // Create the settlement record
  const settlement = await Settlement.create({
    household: householdId,
    from: fromId,
    to: toId,
    amountPaise,
    paymentMethod,
    note: note || '',
    proof: validatedProof,
    createdBy: createdById,
    clientRequestId,
    status: 'active',
  });

  const formattedAmount = `₹${(amountPaise / 100).toLocaleString('en-IN')}`;

  // Log activity
  await createActivity({
    text: `${fromUser.name} paid ${toUser.name} ${formattedAmount} via ${paymentMethod}`,
    actorId: createdById,
    type: 'settlement',
    householdId,
  });

  // Notify recipient
  await fanOutNotification({
    actorId: fromId,
    actorName: fromUser.name,
    householdId,
    type: 'settlement',
    title: `💰 ${fromUser.name} sent a payment`,
    message: `${formattedAmount} paid via ${paymentMethod}${note ? ` · "${note}"` : ''}`,
    entityId: settlement._id.toString(),
    entityType: 'settlement',
    actionUrl: '/expenses',
    targetRecipientIds: [toId],
    metadata: {
      amountPaise,
      amount: amountPaise / 100,
      paymentMethod,
      fromName: fromUser.name,
      toName: toUser.name,
    },
    emitSocket,
  });

  const populated = await Settlement.findById(settlement._id)
    .populate('from', 'name avatar color')
    .populate('to', 'name avatar color')
    .populate('createdBy', 'name');

  const formatted = formatSettlementForFrontend(populated);

  // Emit Socket.IO events to all clients in household room
  if (emitSocket) {
    emitSocket(householdId.toString(), 'settlement:created', formatted, { room: true });
    // Also notify connected clients that balances have updated
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return formatted;
}

/**
 * Get all active settlements for a household.
 */
export async function getSettlements(householdId) {
  const settlements = await Settlement.find({
    household: householdId,
    status: { $ne: 'deleted' },
  })
    .populate('from', 'name avatar color')
    .populate('to', 'name avatar color')
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 });

  return settlements.map(formatSettlementForFrontend);
}

/**
 * Soft delete/revert a settlement (restricted to involved parties, creator, or Admin).
 */
export async function deleteSettlement(settlementId, userId, householdId, emitSocket) {
  const existing = await Settlement.findOne({
    _id: settlementId,
    household: householdId,
    status: { $ne: 'deleted' },
  });

  if (!existing) {
    throw new AppError('Settlement not found or already deleted.', 404);
  }

  const actor = await User.findById(userId);
  if (!actor) throw new AppError('User not found.', 404);

  const userIdStr = userId.toString();
  const isAuthorized =
    actor.role === 'Admin' ||
    existing.createdBy?.toString() === userIdStr ||
    existing.from?.toString() === userIdStr ||
    existing.to?.toString() === userIdStr;

  if (!isAuthorized) {
    throw new AppError('Only involved members, the creator, or a household admin can delete this settlement.', 403);
  }

  existing.status = 'deleted';
  existing.deletedAt = new Date();
  existing.deletedBy = userId;
  await existing.save();

  const settlement = await Settlement.findById(existing._id)
    .populate('from', 'name')
    .populate('to', 'name');

  const formattedAmount = `₹${(settlement.amountPaise / 100).toLocaleString('en-IN')}`;

  await createActivity({
    text: `${actor?.name || 'Someone'} deleted settlement of ${formattedAmount} between ${settlement.from?.name || 'Member'} and ${settlement.to?.name || 'Member'}`,
    actorId: userId,
    type: 'settlement',
    householdId,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'settlement:deleted', { id: settlementId }, { room: true });
    emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
  }

  return { deleted: true };
}

/**
 * Execute multiple confirmed smart settlements in sequence with rollback on partial failure.
 */
export async function executeSmartSettlementPlan({
  householdId,
  createdById,
  transactions,
  paymentMethod = 'UPI',
  note = 'Smart settlement plan',
  batchClientRequestId = null,
  emitSocket = null,
}) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    throw new AppError('No transactions provided in settlement plan.', 400);
  }

  // Validate caller authorization for every transaction upfront before mutating the ledger
  const actor = await User.findById(createdById);
  if (!actor || actor.isDeleted) {
    throw new AppError('Acting user not found.', 404);
  }
  const actorIdStr = createdById.toString();
  const isAdmin = actor.role === 'Admin';
  if (!isAdmin) {
    for (const tx of transactions) {
      const fromId = (tx.from?.id || tx.fromId || tx.from || '').toString();
      const toId = (tx.to?.id || tx.toId || tx.to || '').toString();
      if (actorIdStr !== fromId && actorIdStr !== toId) {
        throw new AppError(
          'Only a household admin can record settlements between two other members. Please execute only your own transactions.',
          403
        );
      }
    }
  }

  const createdSettlements = [];
  try {
    for (let idx = 0; idx < transactions.length; idx++) {
      const tx = transactions[idx];
      const fromId = tx.from?.id || tx.fromId || tx.from;
      const toId = tx.to?.id || tx.toId || tx.to;
      const amountPaise = tx.amountPaise || Math.round((tx.amount || 0) * 100);
      const itemClientRequestId = batchClientRequestId ? `${batchClientRequestId}_${idx}` : null;

      const st = await recordSettlement({
        fromId,
        toId,
        amountPaise,
        paymentMethod: tx.paymentMethod || paymentMethod,
        note: tx.note || note,
        householdId,
        createdById,
        clientRequestId: itemClientRequestId,
        emitSocket,
      });
      createdSettlements.push(st);
    }
  } catch (err) {
    // Roll back already-created batch settlements if a subsequent item fails
    if (createdSettlements.length > 0) {
      const idsToRollback = createdSettlements.map((s) => s.id || s._id);
      await Settlement.updateMany(
        { _id: { $in: idsToRollback } },
        { status: 'deleted', deletedAt: new Date(), deletedBy: createdById }
      );
      if (emitSocket) {
        emitSocket(householdId.toString(), 'balance:updated', { householdId }, { room: true });
      }
    }
    throw err;
  }

  return createdSettlements;
}

function formatSettlementForFrontend(doc) {
  const json = doc.toJSON();
  json.amount = (doc.amountPaise || 0) / 100;
  return json;
}
