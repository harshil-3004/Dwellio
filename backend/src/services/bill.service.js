import Bill from '../models/Bill.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

/**
 * Get all bills for a household.
 */
export async function getBills(householdId) {
  const bills = await Bill.find({ household: householdId })
    .populate('payer', 'name color avatar')
    .populate('participants', 'name color avatar')
    .sort({ createdAt: -1 });

  return bills.map(formatBillForFrontend);
}

/**
 * Add a new bill.
 */
export async function addBill({ name, amount, due, dueDate, daysLeft, status, payerId, participantIds, icon, householdId, actorId, emitSocket }) {
  let computedDue = due;
  let parsedDueDate = dueDate ? new Date(dueDate) : null;
  let computedDays = typeof daysLeft === 'number' ? daysLeft : 0;

  if (parsedDueDate && !isNaN(parsedDueDate.getTime())) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(parsedDueDate);
    target.setHours(0, 0, 0, 0);
    computedDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
    if (!computedDue) {
      computedDue = target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  }

  let billStatus = status || 'upcoming';
  if (billStatus !== 'paid' && typeof computedDays === 'number') {
    if (computedDays < 0) billStatus = 'overdue';
    else if (computedDays <= 3) billStatus = 'due-soon';
    else billStatus = 'upcoming';
  }

  const bill = await Bill.create({
    name,
    amount: Number(amount),
    due: computedDue || 'Soon',
    dueDate: parsedDueDate,
    daysLeft: computedDays,
    status: billStatus,
    payer: payerId,
    participants: participantIds && participantIds.length > 0 ? participantIds : [payerId],
    icon: icon || 'Zap',
    household: householdId,
  });

  const populated = await Bill.findById(bill._id)
    .populate('payer', 'name color avatar')
    .populate('participants', 'name color avatar');

  const formatted = formatBillForFrontend(populated);

  const actor = actorId ? await User.findById(actorId) : null;
  const actorName = actor?.name || populated.payer?.name || 'Someone';

  await createActivity({
    text: `${actorName} added bill: ${name} (₹${Number(amount).toLocaleString('en-IN')})`,
    actorId: actorId || payerId,
    type: 'bill',
    householdId,
  });

  await fanOutNotification({
    actorId: actorId || payerId,
    actorName,
    householdId,
    type: 'bill',
    title: `📄 ${actorName} added a new bill`,
    message: `${name} (₹${Number(amount).toLocaleString('en-IN')}) · due ${computedDue || 'Soon'}`,
    entityId: bill._id.toString(),
    entityType: 'bill',
    actionUrl: '/bills',
    metadata: { billName: name, amount },
    emitSocket,
  });

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:created', formatted, { room: true });
  }

  return formatted;
}

/**
 * Update a bill.
 */
export async function updateBill(billId, householdId, updates, emitSocket) {
  let parsedDueDate = updates.dueDate ? new Date(updates.dueDate) : undefined;
  if (parsedDueDate && !isNaN(parsedDueDate.getTime())) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(parsedDueDate);
    target.setHours(0, 0, 0, 0);
    updates.daysLeft = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
    if (!updates.due) {
      updates.due = target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    if (updates.status !== 'paid') {
      updates.status = updates.daysLeft < 0 ? 'overdue' : (updates.daysLeft <= 3 ? 'due-soon' : 'upcoming');
    }
  }

  if (updates.payerId) {
    updates.payer = updates.payerId;
    delete updates.payerId;
  }
  if (updates.participantIds) {
    updates.participants = updates.participantIds;
    delete updates.participantIds;
  }

  const bill = await Bill.findOneAndUpdate(
    { _id: billId, household: householdId },
    updates,
    { new: true, runValidators: true }
  )
    .populate('payer', 'name color avatar')
    .populate('participants', 'name color avatar');

  if (!bill) throw new AppError('Bill not found.', 404);

  const formatted = formatBillForFrontend(bill);
  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:updated', formatted, { room: true });
  }
  return formatted;
}

/**
 * Delete a bill.
 */
export async function deleteBill(billId, userId, householdId, emitSocket) {
  const bill = await Bill.findOneAndDelete({ _id: billId, household: householdId });
  if (!bill) throw new AppError('Bill not found.', 404);

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';

  await createActivity({
    text: `${actorName} deleted bill "${bill.name}"`,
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
 * Toggle a bill's paid status and notify.
 */
export async function toggleBillPaid(billId, userId, householdId, emitSocket) {
  const bill = await Bill.findOne({ _id: billId, household: householdId })
    .populate('payer', 'name');
  if (!bill) throw new AppError('Bill not found.', 404);

  const wasPaid = bill.status === 'paid';
  if (wasPaid) {
    bill.status = (typeof bill.daysLeft === 'number' && bill.daysLeft <= 3 && bill.daysLeft >= 0) 
      ? 'due-soon' 
      : (bill.daysLeft < 0 ? 'overdue' : 'upcoming');
  } else {
    bill.status = 'paid';
  }
  await bill.save();

  const actor = await User.findById(userId);
  const actorName = actor?.name || 'Someone';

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

  const populated = await Bill.findById(bill._id)
    .populate('payer', 'name color avatar')
    .populate('participants', 'name color avatar');
  
  const formatted = formatBillForFrontend(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'bill:toggled', formatted, { room: true });
  }

  return formatted;
}

function formatBillForFrontend(doc) {
  const json = doc.toJSON();
  json.payer = doc.payer?.name || 'Unknown';
  json.payerId = doc.payer?._id || doc.payer;
  json.participants = (doc.participants || []).map((p) =>
    typeof p === 'object' ? p.name : p
  );
  json.participantIds = (doc.participants || []).map((p) =>
    typeof p === 'object' ? (p._id || p.id) : p
  );

  // Recalculate dynamic daysLeft if dueDate exists
  if (doc.dueDate && json.status !== 'paid') {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(doc.dueDate);
    target.setHours(0, 0, 0, 0);
    json.daysLeft = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
    json.status = json.daysLeft < 0 ? 'overdue' : (json.daysLeft <= 3 ? 'due-soon' : 'upcoming');
  }

  return json;
}
