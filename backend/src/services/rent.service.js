import RentConfig from '../models/RentConfig.js';
import RentCycle from '../models/RentCycle.js';
import Deposit from '../models/Deposit.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { addExpense } from './expense.service.js';
import { calculateEqualSplitPaise, getHouseholdDebtGraph } from './balance.service.js';
import { createActivity } from './activity.service.js';

/**
 * Pure helper: number of days in YYYY-MM (handles leap years and 28-day February).
 */
export function getDaysInMonth(monthStr) {
  if (!/^\d{4}-\d{2}$/.test(monthStr || '')) {
    throw new AppError('Month must be in YYYY-MM format.', 400);
  }
  const [year, month] = monthStr.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Pure helper: inclusive days stayed in YYYY-MM given optional moveInDate/moveOutDate (YYYY-MM-DD).
 * Counts BOTH the move-in day and move-out day.
 */
export function calculateDaysStayedInMonth(monthStr, moveInDate = null, moveOutDate = null) {
  const daysInMonth = getDaysInMonth(monthStr);
  const monthStart = `${monthStr}-01`;
  const monthEnd = `${monthStr}-${String(daysInMonth).padStart(2, '0')}`;

  const effectiveStart = moveInDate && moveInDate > monthStart ? moveInDate : monthStart;
  const effectiveEnd = moveOutDate && moveOutDate < monthEnd ? moveOutDate : monthEnd;

  if (effectiveStart > effectiveEnd) return 0;

  const startDay = parseInt(effectiveStart.split('-')[2], 10);
  const endDay = parseInt(effectiveEnd.split('-')[2], 10);
  return endDay - startDay + 1;
}

/**
 * Deterministic equal distribution of integer paise (remainder paise assigned one-by-one).
 */
function distributeEqualPaise(totalPaise, ids) {
  if (!ids.length || totalPaise <= 0) return ids.map((id) => ({ id, amountPaise: 0 }));
  const base = Math.floor(totalPaise / ids.length);
  let remainder = totalPaise % ids.length;
  return ids.map((id) => {
    const share = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    return { id, amountPaise: share };
  });
}

/**
 * Pure helper: calculate pro-rated rent preview for a YYYY-MM month.
 * Formula: share × daysStayed ÷ daysInMonth (inclusive move-in and move-out days).
 * Guarantees: sum(entries.totalPaise) + unallocatedPaise === monthlyRentPaise exactly.
 */
export function computeRentCyclePreview({
  month,
  monthlyRentPaise,
  memberShares,
  memberMetaMap,
  vacantHandling = 'unallocated',
}) {
  const daysInMonth = getDaysInMonth(month);
  const normalizedShares = [...memberShares].sort((a, b) =>
    a.userId.toString().localeCompare(b.userId.toString())
  );

  let vacantTotalPaise = 0;
  const entries = normalizedShares.map((ms) => {
    const uId = ms.userId.toString();
    const meta = memberMetaMap.get(uId) || { name: 'Member', moveInDate: null, moveOutDate: null };
    const daysStayed = calculateDaysStayedInMonth(month, meta.moveInDate, meta.moveOutDate);

    // Pro-rate in integer paise: floor(share * days / daysInMonth)
    const proratedPaise = Math.floor((ms.sharePaise * daysStayed) / daysInMonth);
    const vacantForMember = ms.sharePaise - proratedPaise;
    vacantTotalPaise += vacantForMember;

    return {
      userId: uId,
      userName: meta.name,
      moveInDate: meta.moveInDate || null,
      moveOutDate: meta.moveOutDate || null,
      daysStayed,
      baseSharePaise: ms.sharePaise,
      proratedPaise,
      vacantSharePaise: 0,
      totalPaise: proratedPaise,
    };
  });

  const activeStayers = entries.filter((e) => e.daysStayed > 0);
  let unallocatedPaise = 0;

  if (vacantHandling === 'split' && vacantTotalPaise > 0 && activeStayers.length > 0) {
    const dist = distributeEqualPaise(
      vacantTotalPaise,
      activeStayers.map((e) => e.userId)
    );
    const distMap = new Map(dist.map((d) => [d.id, d.amountPaise]));
    for (const entry of entries) {
      const add = distMap.get(entry.userId) || 0;
      entry.vacantSharePaise = add;
      entry.totalPaise = entry.proratedPaise + add;
    }
  } else {
    unallocatedPaise = vacantTotalPaise;
  }

  const allocatedTotalPaise = entries.reduce((sum, e) => sum + e.totalPaise, 0);

  return {
    month,
    daysInMonth,
    monthlyRentPaise,
    vacantHandling,
    vacantTotalPaise,
    unallocatedPaise,
    allocatedTotalPaise,
    entries,
  };
}

function assertAdmin(user) {
  if (user.role !== 'Admin') {
    throw new AppError('Only household admins can perform this action.', 403);
  }
}

export async function getRentConfig(householdId) {
  const config = await RentConfig.findOne({ household: householdId })
    .populate('payer', 'name color avatar')
    .populate('memberShares.user', 'name color avatar moveInDate moveOutDate');

  if (!config) return null;
  const json = config.toJSON();
  json.payerId = (config.payer?._id || config.payer)?.toString();
  json.payerName = config.payer?.name || 'Former Member';
  json.memberShares = (config.memberShares || []).map((ms) => ({
    userId: (ms.user?._id || ms.user)?.toString(),
    userName: ms.user?.name || 'Former Member',
    moveInDate: ms.user?.moveInDate || null,
    moveOutDate: ms.user?.moveOutDate || null,
    sharePaise: ms.sharePaise,
    share: ms.sharePaise / 100,
  }));
  return json;
}

export async function upsertRentConfig({
  householdId,
  requestingUser,
  monthlyRentPaise,
  dueDay = 1,
  payerId,
  splitMode = 'equal',
  memberShares = [],
  vacantHandling = 'unallocated',
  emitSocket,
}) {
  assertAdmin(requestingUser);

  const parsedRent = parseInt(monthlyRentPaise, 10);
  if (!Number.isInteger(parsedRent) || parsedRent <= 0) {
    throw new AppError('monthlyRentPaise must be a positive integer.', 400);
  }

  const parsedDueDay = Math.min(31, Math.max(1, parseInt(dueDay, 10) || 1));

  const household = await Household.findById(householdId).populate('members', '_id name');
  if (!household) throw new AppError('Household not found.', 404);
  const memberIds = household.members.map((m) => m._id.toString());

  const resolvedPayerId = (payerId || requestingUser._id).toString();
  if (!memberIds.includes(resolvedPayerId)) {
    throw new AppError('Rent payer must be a member of this household.', 400);
  }

  let finalShares = [];
  if (splitMode === 'custom') {
    if (!Array.isArray(memberShares) || memberShares.length === 0) {
      throw new AppError('Custom rent split requires memberShares.', 400);
    }
    const seen = new Set();
    let sum = 0;
    finalShares = memberShares.map((s) => {
      const uid = (s.userId || s.user || '').toString();
      if (!memberIds.includes(uid)) {
        throw new AppError(`Member ${uid} is not in this household.`, 400);
      }
      if (seen.has(uid)) {
        throw new AppError('Duplicate member in memberShares.', 400);
      }
      seen.add(uid);
      const sp = parseInt(s.sharePaise, 10);
      if (!Number.isInteger(sp) || sp < 0) {
        throw new AppError('Each member share must be a non-negative integer in paise.', 400);
      }
      sum += sp;
      return { user: uid, sharePaise: sp };
    });
    if (sum !== parsedRent) {
      throw new AppError(
        `Sum of shares (₹${(sum / 100).toFixed(2)}) must equal monthly rent (₹${(parsedRent / 100).toFixed(2)}).`,
        400
      );
    }
  } else {
    const equal = calculateEqualSplitPaise(parsedRent, memberIds);
    finalShares = equal.map((e) => ({ user: e.user, sharePaise: e.amountPaise }));
  }

  const cleanVacant = vacantHandling === 'split' ? 'split' : 'unallocated';

  await RentConfig.findOneAndUpdate(
    { household: householdId },
    {
      household: householdId,
      monthlyRentPaise: parsedRent,
      dueDay: parsedDueDay,
      payer: resolvedPayerId,
      splitMode: splitMode === 'custom' ? 'custom' : 'equal',
      memberShares: finalShares,
      vacantHandling: cleanVacant,
      updatedBy: requestingUser._id,
    },
    { upsert: true, new: true, runValidators: true }
  );

  const formatted = await getRentConfig(householdId);
  if (emitSocket) {
    emitSocket(householdId.toString(), 'rent:config_updated', formatted, { room: true });
  }
  return formatted;
}

export async function previewRentCycle({ householdId, month, vacantHandling }) {
  const config = await RentConfig.findOne({ household: householdId });
  if (!config) {
    throw new AppError('Configure monthly rent settings first.', 400);
  }

  const existing = await RentCycle.findOne({ household: householdId, month });
  const household = await Household.findById(householdId).populate(
    'members',
    '_id name moveInDate moveOutDate'
  );
  if (!household) throw new AppError('Household not found.', 404);

  const memberMetaMap = new Map();
  for (const m of household.members) {
    memberMetaMap.set(m._id.toString(), {
      name: m.name,
      moveInDate: m.moveInDate || null,
      moveOutDate: m.moveOutDate || null,
    });
  }

  const memberShares = (config.memberShares || []).map((ms) => ({
    userId: ms.user.toString(),
    sharePaise: ms.sharePaise,
  }));

  const preview = computeRentCyclePreview({
    month,
    monthlyRentPaise: config.monthlyRentPaise,
    memberShares,
    memberMetaMap,
    vacantHandling: vacantHandling || config.vacantHandling || 'unallocated',
  });

  return {
    ...preview,
    alreadyGenerated: Boolean(existing),
    existingCycleId: existing?._id?.toString() || null,
  };
}

export async function confirmRentCycle({
  householdId,
  requestingUser,
  month,
  vacantHandling,
  emitSocket,
}) {
  assertAdmin(requestingUser);

  const existing = await RentCycle.findOne({ household: householdId, month });
  if (existing) {
    throw new AppError(`Rent cycle for ${month} has already been generated.`, 409);
  }

  const config = await RentConfig.findOne({ household: householdId });
  if (!config) {
    throw new AppError('Configure monthly rent settings first.', 400);
  }

  const preview = await previewRentCycle({ householdId, month, vacantHandling });

  // Create one linked Expense in the ledger without double counting
  const positiveShares = preview.entries
    .filter((e) => e.totalPaise > 0)
    .map((e) => ({ userId: e.userId, amountPaise: e.totalPaise }));

  let linkedExpenseId = null;
  if (positiveShares.length > 0 && preview.allocatedTotalPaise > 0) {
    const dueStr = `${month}-${String(Math.min(config.dueDay || 1, preview.daysInMonth)).padStart(2, '0')}`;
    const exp = await addExpense({
      title: `Rent (${month})`,
      description: `Monthly rent cycle for ${month}${
        preview.unallocatedPaise > 0
          ? ` · Unallocated vacant: ₹${(preview.unallocatedPaise / 100).toFixed(2)}`
          : ''
      }`,
      category: 'Rent',
      amountPaise: preview.allocatedTotalPaise,
      payerId: config.payer,
      createdById: requestingUser._id,
      splitType: 'exact',
      participantIds: positiveShares.map((s) => s.userId),
      shares: positiveShares,
      date: dueStr,
      householdId,
      emitSocket,
    });
    linkedExpenseId = exp.id;
  }

  const cycle = await RentCycle.create({
    household: householdId,
    month,
    daysInMonth: preview.daysInMonth,
    monthlyRentPaise: preview.monthlyRentPaise,
    vacantHandling: preview.vacantHandling,
    vacantTotalPaise: preview.vacantTotalPaise,
    unallocatedPaise: preview.unallocatedPaise,
    allocatedTotalPaise: preview.allocatedTotalPaise,
    payer: config.payer,
    linkedExpense: linkedExpenseId,
    entries: preview.entries.map((e) => ({
      user: e.userId,
      moveInDate: e.moveInDate,
      moveOutDate: e.moveOutDate,
      daysStayed: e.daysStayed,
      baseSharePaise: e.baseSharePaise,
      proratedPaise: e.proratedPaise,
      vacantSharePaise: e.vacantSharePaise,
      totalPaise: e.totalPaise,
      status: e.totalPaise === 0 ? 'paid' : 'pending',
      paidAt: e.totalPaise === 0 ? new Date() : null,
    })),
    confirmedBy: requestingUser._id,
    confirmedAt: new Date(),
  });

  await createActivity({
    text: `${requestingUser.name} generated rent cycle for ${month}`,
    actorId: requestingUser._id,
    type: 'bill',
    householdId,
  });

  const formatted = await getRentCycleById(cycle._id, householdId);
  if (emitSocket) {
    emitSocket(householdId.toString(), 'rent:cycle_created', formatted, { room: true });
  }
  return formatted;
}

function formatRentCycle(doc) {
  const json = doc.toJSON();
  json.payerId = (doc.payer?._id || doc.payer)?.toString();
  json.payerName = doc.payer?.name || 'Former Member';
  json.linkedExpenseId = doc.linkedExpense ? doc.linkedExpense.toString() : null;
  json.entries = (doc.entries || []).map((e) => ({
    userId: (e.user?._id || e.user)?.toString(),
    userName: e.user?.name || 'Former Member',
    moveInDate: e.moveInDate || null,
    moveOutDate: e.moveOutDate || null,
    daysStayed: e.daysStayed,
    baseSharePaise: e.baseSharePaise,
    proratedPaise: e.proratedPaise,
    vacantSharePaise: e.vacantSharePaise,
    totalPaise: e.totalPaise,
    status: e.status,
    paidAt: e.paidAt,
  }));
  return json;
}

async function getRentCycleById(cycleId, householdId) {
  const doc = await RentCycle.findOne({ _id: cycleId, household: householdId })
    .populate('payer', 'name color avatar')
    .populate('entries.user', 'name color avatar');
  if (!doc) throw new AppError('Rent cycle not found.', 404);
  return formatRentCycle(doc);
}

export async function getRentCycles(householdId) {
  const docs = await RentCycle.find({ household: householdId })
    .populate('payer', 'name color avatar')
    .populate('entries.user', 'name color avatar')
    .sort({ month: -1 });
  return docs.map(formatRentCycle);
}

export async function toggleRentEntryStatus({
  cycleId,
  targetUserId,
  householdId,
  requestingUser,
  status,
  emitSocket,
}) {
  const isAdmin = requestingUser.role === 'Admin';
  const isSelf = requestingUser._id.toString() === targetUserId.toString();
  if (!isAdmin && !isSelf) {
    throw new AppError('Only the member or a household admin can update rent payment status.', 403);
  }

  const cycle = await RentCycle.findOne({ _id: cycleId, household: householdId });
  if (!cycle) throw new AppError('Rent cycle not found.', 404);

  const entry = cycle.entries.find((e) => e.user.toString() === targetUserId.toString());
  if (!entry) throw new AppError('Rent entry not found for this member.', 404);

  const nextStatus = status === 'paid' || status === 'pending'
    ? status
    : entry.status === 'paid'
    ? 'pending'
    : 'paid';

  entry.status = nextStatus;
  entry.paidAt = nextStatus === 'paid' ? new Date() : null;
  await cycle.save();

  const formatted = await getRentCycleById(cycleId, householdId);
  if (emitSocket) {
    emitSocket(householdId.toString(), 'rent:cycle_updated', formatted, { room: true });
  }
  return formatted;
}

// ─── DEPOSITS (separate from expense ledger) ─────────────
function formatDeposit(doc) {
  const json = doc.toJSON();
  json.memberId = (doc.member?._id || doc.member)?.toString();
  json.memberName = doc.member?.name || 'Former Member';
  return json;
}

export async function getDeposits(householdId) {
  const docs = await Deposit.find({ household: householdId })
    .populate('member', 'name color avatar')
    .sort({ createdAt: -1 });
  return docs.map(formatDeposit);
}

export async function createDeposit({
  householdId,
  requestingUser,
  memberId,
  amountPaise,
  paidDate,
  heldBy = 'Landlord',
  notes = '',
  emitSocket,
}) {
  assertAdmin(requestingUser);
  const parsedAmount = parseInt(amountPaise, 10);
  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
    throw new AppError('Deposit amountPaise must be a positive integer.', 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidDate || '')) {
    throw new AppError('paidDate must be YYYY-MM-DD.', 400);
  }

  const household = await Household.findById(householdId);
  if (!household || !household.members.some((m) => m.toString() === memberId.toString())) {
    throw new AppError('Member does not belong to this household.', 400);
  }

  const deposit = await Deposit.create({
    household: householdId,
    member: memberId,
    amountPaise: parsedAmount,
    paidDate,
    heldBy: String(heldBy || 'Landlord').trim(),
    notes: String(notes || '').trim(),
  });

  const populated = await Deposit.findById(deposit._id).populate('member', 'name color avatar');
  const formatted = formatDeposit(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'deposit:updated', formatted, { room: true });
  }
  return formatted;
}

export async function addDepositDeduction({
  depositId,
  householdId,
  requestingUser,
  reason,
  amountPaise,
  emitSocket,
}) {
  assertAdmin(requestingUser);
  const parsedAmount = parseInt(amountPaise, 10);
  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
    throw new AppError('Deduction amountPaise must be a positive integer.', 400);
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (!cleanReason) throw new AppError('Deduction reason is required.', 400);

  const deposit = await Deposit.findOne({ _id: depositId, household: householdId });
  if (!deposit) throw new AppError('Deposit not found.', 404);

  const currentDeductions = deposit.deductions.reduce((s, d) => s + (d.amountPaise || 0), 0);
  if (currentDeductions + parsedAmount > deposit.amountPaise) {
    throw new AppError('Total deductions cannot exceed the original deposit amount.', 400);
  }

  deposit.deductions.push({
    reason: cleanReason,
    amountPaise: parsedAmount,
    createdBy: requestingUser._id,
  });
  await deposit.save();

  const populated = await Deposit.findById(deposit._id).populate('member', 'name color avatar');
  const formatted = formatDeposit(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'deposit:updated', formatted, { room: true });
  }
  return formatted;
}

export async function updateDepositRefund({
  depositId,
  householdId,
  requestingUser,
  refundStatus,
  refundedAmountPaise,
  emitSocket,
}) {
  assertAdmin(requestingUser);
  if (!['held', 'partially_refunded', 'refunded'].includes(refundStatus)) {
    throw new AppError('Invalid refundStatus.', 400);
  }

  const deposit = await Deposit.findOne({ _id: depositId, household: householdId });
  if (!deposit) throw new AppError('Deposit not found.', 404);

  const totalDed = deposit.deductions.reduce((s, d) => s + (d.amountPaise || 0), 0);
  const netRefundable = Math.max(0, deposit.amountPaise - totalDed);

  let refundedPaise = 0;
  if (refundStatus === 'refunded') {
    refundedPaise =
      refundedAmountPaise !== undefined ? parseInt(refundedAmountPaise, 10) : netRefundable;
  } else if (refundStatus === 'partially_refunded') {
    refundedPaise = parseInt(refundedAmountPaise, 10);
  }

  if (!Number.isInteger(refundedPaise) || refundedPaise < 0 || refundedPaise > netRefundable) {
    throw new AppError('Refunded amount cannot exceed net refundable deposit.', 400);
  }

  deposit.refundStatus = refundStatus;
  deposit.refundedAmountPaise = refundedPaise;
  deposit.refundedAt = refundStatus === 'held' ? null : new Date();
  await deposit.save();

  const populated = await Deposit.findById(deposit._id).populate('member', 'name color avatar');
  const formatted = formatDeposit(populated);

  if (emitSocket) {
    emitSocket(householdId.toString(), 'deposit:updated', formatted, { room: true });
  }
  return formatted;
}

// ─── MOVE-OUT SUMMARY ────────────────────────────────────
export async function getMoveOutSummary({ householdId, targetUserId, month = null }) {
  const member = await User.findById(targetUserId).select('name moveInDate moveOutDate household');
  if (!member || !member.household?.equals(householdId)) {
    throw new AppError('Member not found in this household.', 404);
  }

  const targetMonth =
    month && /^\d{4}-\d{2}$/.test(month)
      ? month
      : member.moveOutDate
      ? member.moveOutDate.slice(0, 7)
      : new Date().toISOString().slice(0, 7);

  let proratedRent = null;
  const confirmedCycle = await RentCycle.findOne({ household: householdId, month: targetMonth });
  if (confirmedCycle) {
    const entry = confirmedCycle.entries.find((e) => e.user.toString() === targetUserId.toString());
    if (entry) {
      proratedRent = {
        month: targetMonth,
        confirmed: true,
        daysInMonth: confirmedCycle.daysInMonth,
        daysStayed: entry.daysStayed,
        baseSharePaise: entry.baseSharePaise,
        proratedPaise: entry.proratedPaise,
        vacantSharePaise: entry.vacantSharePaise,
        totalPaise: entry.totalPaise,
        status: entry.status,
      };
    }
  } else {
    try {
      const preview = await previewRentCycle({ householdId, month: targetMonth });
      const entry = preview.entries.find((e) => e.userId === targetUserId.toString());
      if (entry) {
        proratedRent = {
          month: targetMonth,
          confirmed: false,
          daysInMonth: preview.daysInMonth,
          daysStayed: entry.daysStayed,
          baseSharePaise: entry.baseSharePaise,
          proratedPaise: entry.proratedPaise,
          vacantSharePaise: entry.vacantSharePaise,
          totalPaise: entry.totalPaise,
          status: 'pending',
        };
      }
    } catch {
      // No rent config yet
    }
  }

  const { memberNetBalances } = await getHouseholdDebtGraph(householdId);
  const unsettledLedgerBalancePaise = memberNetBalances.get(targetUserId.toString()) || 0;

  const deposits = await Deposit.find({ household: householdId, member: targetUserId });
  const depositTotalPaise = deposits.reduce((s, d) => s + (d.amountPaise || 0), 0);
  const allDeductions = deposits.flatMap((d) =>
    (d.deductions || []).map((ded) => ({
      reason: ded.reason,
      amountPaise: ded.amountPaise,
      createdAt: ded.createdAt,
    }))
  );
  const totalDeductionsPaise = allDeductions.reduce((s, d) => s + (d.amountPaise || 0), 0);
  const refundedSoFarPaise = deposits.reduce((s, d) => s + (d.refundedAmountPaise || 0), 0);
  const netDepositAfterDeductionsPaise = Math.max(0, depositTotalPaise - totalDeductionsPaise);

  const pendingRentPaise =
    proratedRent && !proratedRent.confirmed ? proratedRent.totalPaise : 0;
  // Positive ledger balance means flatmates owe member; negative means member owes flatmates
  const finalRefundPaise =
    netDepositAfterDeductionsPaise - refundedSoFarPaise - pendingRentPaise + unsettledLedgerBalancePaise;

  return {
    member: {
      id: member._id.toString(),
      name: member.name,
      moveInDate: member.moveInDate || null,
      moveOutDate: member.moveOutDate || null,
    },
    month: targetMonth,
    proratedRent,
    unsettledLedgerBalancePaise,
    deposit: {
      totalPaidPaise: depositTotalPaise,
      totalDeductionsPaise,
      deductions: allDeductions,
      refundedSoFarPaise,
      netDepositAfterDeductionsPaise,
    },
    finalRefundPaise,
  };
}
