import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';

/**
 * Deterministic equal split helper in integer paise.
 * Distributes remainder paise one-by-one so sum(shares) === totalPaise exactly.
 */
export function calculateEqualSplitPaise(totalPaise, participantIds) {
  if (!participantIds || participantIds.length === 0) return [];
  const n = participantIds.length;
  const baseShare = Math.floor(totalPaise / n);
  let remainder = totalPaise % n;

  return participantIds.map((userId) => {
    let share = baseShare;
    if (remainder > 0) {
      share += 1;
      remainder -= 1;
    }
    return {
      user: userId,
      amountPaise: share,
    };
  });
}

/**
 * Split in integer paise by percentage.
 * Distributes fractional paise using Largest Remainder (Hamilton) method.
 * Validates sum of percentages equals 100 (within 0.05 tolerance).
 * @param {number} totalPaise
 * @param {Array<{userId: string, percentage: number}>} percentageEntries
 */
export function calculatePercentageSplitPaise(totalPaise, percentageEntries) {
  if (!percentageEntries || percentageEntries.length === 0) return [];

  const sumPct = percentageEntries.reduce((acc, e) => acc + (Number(e.percentage) || 0), 0);
  if (Math.abs(sumPct - 100) > 0.05) {
    throw new AppError(`Total percentage must equal 100% (currently ${sumPct.toFixed(2)}%).`, 400);
  }

  const items = percentageEntries.map((e, idx) => {
    const rawPaise = (Number(e.percentage) * totalPaise) / 100;
    const floorPaise = Math.floor(rawPaise);
    return {
      userId: e.userId,
      percentage: Number(e.percentage),
      floorPaise,
      remainder: rawPaise - floorPaise,
      originalIdx: idx,
    };
  });

  const sumFloor = items.reduce((acc, i) => acc + i.floorPaise, 0);
  let leftover = totalPaise - sumFloor;

  items.sort((a, b) => b.remainder - a.remainder || a.originalIdx - b.originalIdx);

  for (let i = 0; i < leftover; i++) {
    items[i % items.length].floorPaise += 1;
  }

  items.sort((a, b) => a.originalIdx - b.originalIdx);

  return items.map((i) => ({
    user: i.userId,
    amountPaise: i.floorPaise,
  }));
}

/**
 * Split in integer paise by ratio/shares (e.g. 2 parts, 1 part, 1 part).
 * Distributes fractional paise using Largest Remainder (Hamilton) method.
 * @param {number} totalPaise
 * @param {Array<{userId: string, shares: number}>} ratioEntries
 */
export function calculateSharesRatioSplitPaise(totalPaise, ratioEntries) {
  if (!ratioEntries || ratioEntries.length === 0) return [];

  const totalShares = ratioEntries.reduce((acc, e) => acc + (Number(e.shares) || 0), 0);
  if (totalShares <= 0) {
    throw new AppError('Total shares count must be greater than 0.', 400);
  }

  const items = ratioEntries.map((e, idx) => {
    const shareCount = Number(e.shares) || 0;
    if (shareCount < 0) {
      throw new AppError('Share parts cannot be negative.', 400);
    }
    const rawPaise = (shareCount * totalPaise) / totalShares;
    const floorPaise = Math.floor(rawPaise);
    return {
      userId: e.userId,
      shares: shareCount,
      floorPaise,
      remainder: rawPaise - floorPaise,
      originalIdx: idx,
    };
  });

  const sumFloor = items.reduce((acc, i) => acc + i.floorPaise, 0);
  let leftover = totalPaise - sumFloor;

  items.sort((a, b) => b.remainder - a.remainder || a.originalIdx - b.originalIdx);

  for (let i = 0; i < leftover; i++) {
    items[i % items.length].floorPaise += 1;
  }

  items.sort((a, b) => a.originalIdx - b.originalIdx);

  return items.map((i) => ({
    user: i.userId,
    amountPaise: i.floorPaise,
  }));
}

/**
 * Calculate the complete household pairwise debt graph and net balances.
 * Source of truth: active expenses minus active settlements.
 */
export async function getHouseholdDebtGraph(householdId) {
  const household = await Household.findById(householdId).populate('members', '_id name avatar color');
  if (!household) throw new AppError('Household not found.', 404);

  // Map of userId -> User details
  const memberMap = new Map();
  household.members.forEach((m) => {
    memberMap.set(m._id.toString(), {
      id: m._id.toString(),
      name: m.name,
      avatar: m.avatar,
      color: m.color,
    });
  });

  // Query active expenses
  const expenses = await Expense.find({
    household: householdId,
    status: { $ne: 'deleted' },
    // If a legacy expense was marked settled, respect historical settlement
    settled: { $ne: true },
  });

  // Query active settlements
  const settlements = await Settlement.find({
    household: householdId,
    status: { $ne: 'deleted' },
  });

  // Ensure any non-member / former-member user IDs referenced in active ledger entries are included
  const extraUserIds = new Set();
  for (const exp of expenses) {
    if (exp.payer) extraUserIds.add(exp.payer.toString());
    for (const s of exp.shares || []) {
      if (s.user) extraUserIds.add(s.user.toString());
    }
    for (const p of exp.participants || []) {
      if (p) extraUserIds.add(p.toString());
    }
  }
  for (const st of settlements) {
    if (st.from) extraUserIds.add(st.from.toString());
    if (st.to) extraUserIds.add(st.to.toString());
  }

  const missingIds = Array.from(extraUserIds).filter((id) => !memberMap.has(id));
  if (missingIds.length > 0) {
    const extraUsers = await User.find({ _id: { $in: missingIds } }).select('_id name avatar color');
    const foundSet = new Set();
    extraUsers.forEach((u) => {
      const id = u._id.toString();
      foundSet.add(id);
      memberMap.set(id, {
        id,
        name: u.name,
        avatar: u.avatar,
        color: u.color,
      });
    });
    for (const id of missingIds) {
      if (!foundSet.has(id)) {
        memberMap.set(id, { id, name: 'Former Member', avatar: null, color: '#7C817B' });
      }
    }
  }

  // grossDebt[debtorId][creditorId] = amount in paise that debtorId owes creditorId
  const grossDebt = new Map();

  function addGrossDebt(debtorId, creditorId, paise) {
    if (!debtorId || !creditorId || debtorId === creditorId || paise <= 0) return;
    if (!grossDebt.has(debtorId)) {
      grossDebt.set(debtorId, new Map());
    }
    const debtorMap = grossDebt.get(debtorId);
    debtorMap.set(creditorId, (debtorMap.get(creditorId) || 0) + paise);
  }

  // 1. Process Expense shares
  for (const exp of expenses) {
    const payerId = (exp.payer?._id || exp.payer).toString();
    const amountPaise = exp.amountPaise || Math.round((exp.amount || 0) * 100);
    if (!amountPaise || amountPaise <= 0) continue;

    let shares = exp.shares;
    if (!shares || shares.length === 0) {
      // Legacy fallback
      const participantIds = (exp.participants || []).map((p) => (p._id || p).toString());
      if (participantIds.length > 0) {
        shares = calculateEqualSplitPaise(amountPaise, participantIds);
      } else {
        continue;
      }
    }

    for (const share of shares) {
      const participantId = (share.user?._id || share.user).toString();
      const sharePaise = share.amountPaise;
      if (participantId !== payerId && sharePaise > 0) {
        addGrossDebt(participantId, payerId, sharePaise);
      }
    }
  }

  // 2. Process Settlements
  // A settlement from `from` to `to` reduces what `from` owes `to`
  // (effectively adding debt from `to` to `from`)
  for (const st of settlements) {
    const fromId = (st.from?._id || st.from).toString();
    const toId = (st.to?._id || st.to).toString();
    const stPaise = st.amountPaise || Math.round((st.amount || 0) * 100);
    if (!fromId || !toId || fromId === toId || stPaise <= 0) continue;

    // A payment from `from` to `to` offsets debt:
    addGrossDebt(toId, fromId, stPaise);
  }

  // 3. Compute net pairwise debts
  const userIds = Array.from(memberMap.keys());
  const netPairwiseDebts = []; // { from, to, amountPaise, amount }
  const memberNetBalances = new Map(); // userId -> overall net paise

  userIds.forEach((u) => memberNetBalances.set(u, 0));

  for (let i = 0; i < userIds.length; i++) {
    for (let j = i + 1; j < userIds.length; j++) {
      const u1 = userIds[i];
      const u2 = userIds[j];

      const u1OwesU2 = grossDebt.get(u1)?.get(u2) || 0;
      const u2OwesU1 = grossDebt.get(u2)?.get(u1) || 0;

      const diff = u1OwesU2 - u2OwesU1;

      if (diff > 0) {
        // u1 owes u2 net diff
        netPairwiseDebts.push({
          from: memberMap.get(u1) || { id: u1, name: 'Roommate' },
          to: memberMap.get(u2) || { id: u2, name: 'Roommate' },
          amountPaise: diff,
          amount: diff / 100,
        });
        memberNetBalances.set(u1, (memberNetBalances.get(u1) || 0) - diff);
        memberNetBalances.set(u2, (memberNetBalances.get(u2) || 0) + diff);
      } else if (diff < 0) {
        // u2 owes u1 net -diff
        const absDiff = -diff;
        netPairwiseDebts.push({
          from: memberMap.get(u2) || { id: u2, name: 'Roommate' },
          to: memberMap.get(u1) || { id: u1, name: 'Roommate' },
          amountPaise: absDiff,
          amount: absDiff / 100,
        });
        memberNetBalances.set(u2, (memberNetBalances.get(u2) || 0) - absDiff);
        memberNetBalances.set(u1, (memberNetBalances.get(u1) || 0) + absDiff);
      }
    }
  }

  return {
    household,
    memberMap,
    netPairwiseDebts,
    memberNetBalances,
  };
}

/**
 * Calculate user-centric balances for a specific user within a household.
 */
export async function calculateHouseholdBalances(householdId, targetUserId) {
  const { memberMap, netPairwiseDebts, memberNetBalances, household } =
    await getHouseholdDebtGraph(householdId);

  const targetIdStr = targetUserId.toString();

  const youOweList = [];
  const owedToYouList = [];
  let youOwePaise = 0;
  let owedToYouPaise = 0;

  for (const debt of netPairwiseDebts) {
    if (debt.from.id === targetIdStr) {
      youOweList.push({
        user: debt.to,
        amountPaise: debt.amountPaise,
        amount: debt.amount,
      });
      youOwePaise += debt.amountPaise;
    } else if (debt.to.id === targetIdStr) {
      owedToYouList.push({
        user: debt.from,
        amountPaise: debt.amountPaise,
        amount: debt.amount,
      });
      owedToYouPaise += debt.amountPaise;
    }
  }

  const netBalancePaise = owedToYouPaise - youOwePaise;

  // Build member summary list
  const memberSummaries = [];
  memberMap.forEach((user, id) => {
    const net = memberNetBalances.get(id) || 0;
    memberSummaries.push({
      user,
      netBalancePaise: net,
      netBalance: net / 100,
    });
  });

  return {
    youOwePaise,
    youOwe: youOwePaise / 100,
    owedToYouPaise,
    owedToYou: owedToYouPaise / 100,
    netBalancePaise,
    netBalance: netBalancePaise / 100,
    youOweList,
    owedToYouList,
    allDebts: netPairwiseDebts,
    memberSummaries,
    smartSettlementEnabled: !!household.smartSettlementEnabled,
  };
}

/**
 * Calculate the mathematically simplified settlement plan for the household.
 * Preserves exact member net balances while minimizing total payments.
 * Does NOT alter historical expenses or record actual payments.
 */
export async function calculateSmartSettlementPlan(householdId) {
  const { memberMap, netPairwiseDebts, memberNetBalances, household } =
    await getHouseholdDebtGraph(householdId);

  const debtors = [];
  const creditors = [];

  memberNetBalances.forEach((netPaise, userId) => {
    if (netPaise < 0) {
      debtors.push({
        userId,
        user: memberMap.get(userId) || { id: userId, name: 'Roommate' },
        remainingDebt: -netPaise,
      });
    } else if (netPaise > 0) {
      creditors.push({
        userId,
        user: memberMap.get(userId) || { id: userId, name: 'Roommate' },
        remainingCredit: netPaise,
      });
    }
  });

  // Sort deterministically (largest first, then by userId)
  debtors.sort((a, b) => b.remainingDebt - a.remainingDebt || a.userId.localeCompare(b.userId));
  creditors.sort((a, b) => b.remainingCredit - a.remainingCredit || a.userId.localeCompare(b.userId));

  const suggestedTransactions = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const amountPaise = Math.min(debtor.remainingDebt, creditor.remainingCredit);

    if (amountPaise > 0) {
      suggestedTransactions.push({
        from: debtor.user,
        to: creditor.user,
        amountPaise,
        amount: amountPaise / 100,
      });

      debtor.remainingDebt -= amountPaise;
      creditor.remainingCredit -= amountPaise;
    }

    if (debtor.remainingDebt === 0) dIdx++;
    if (creditor.remainingCredit === 0) cIdx++;
  }

  const originalCount = netPairwiseDebts.length;
  const optimizedCount = suggestedTransactions.length;
  const savings = Math.max(0, originalCount - optimizedCount);

  return {
    enabled: !!household.smartSettlementEnabled,
    originalTransactionsCount: originalCount,
    optimizedTransactionsCount: optimizedCount,
    paymentsSaved: savings,
    transactions: suggestedTransactions,
    originalDebts: netPairwiseDebts,
  };
}
