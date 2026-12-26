import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import RentConfig from '../src/models/RentConfig.js';
import RentCycle from '../src/models/RentCycle.js';
import Deposit from '../src/models/Deposit.js';
import Expense from '../src/models/Expense.js';
import Activity from '../src/models/Activity.js';
import Notification from '../src/models/Notification.js';
import {
  calculateDaysStayedInMonth,
  computeRentCyclePreview,
} from '../src/services/rent.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dwellio_test';

async function apiReq(baseUrl, path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function cleanup() {
  const users = await User.find({ email: /@p3rent\.dwellio\.dev$/ }).select('_id');
  const userIds = users.map((u) => u._id);
  const households = await Household.find({ name: /^P3 Rent Test / }).select('_id');
  const hIds = households.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: userIds } }),
    Household.deleteMany({ _id: { $in: hIds } }),
    RentConfig.deleteMany({ household: { $in: hIds } }),
    RentCycle.deleteMany({ household: { $in: hIds } }),
    Deposit.deleteMany({ household: { $in: hIds } }),
    Expense.deleteMany({ household: { $in: hIds } }),
    Activity.deleteMany({ household: { $in: hIds } }),
    Notification.deleteMany({ $or: [{ household: { $in: hIds } }, { recipient: { $in: userIds } }] }),
  ]);
}

test('calculateDaysStayedInMonth & computeRentCyclePreview - 28-day February mid-month move-in and exact paisa invariant', () => {
  // 2026-02 has 28 days. Moving in on Feb 15 -> days 15..28 inclusive = 14 days
  assert.equal(calculateDaysStayedInMonth('2026-02', '2026-02-15', null), 14);
  // Moving out on Feb 10 -> days 1..10 inclusive = 10 days
  assert.equal(calculateDaysStayedInMonth('2026-02', null, '2026-02-10'), 10);
  // Both move-in Feb 10 and move-out Feb 15 -> 6 days inclusive
  assert.equal(calculateDaysStayedInMonth('2026-02', '2026-02-10', '2026-02-15'), 6);

  const memberMetaMap = new Map([
    ['u1', { name: 'Asha', moveInDate: null, moveOutDate: null }],
    ['u2', { name: 'Bala', moveInDate: '2026-02-15', moveOutDate: null }],
  ]);

  const unalloc = computeRentCyclePreview({
    month: '2026-02',
    monthlyRentPaise: 2000000, // ₹20,000
    memberShares: [
      { userId: 'u1', sharePaise: 1000000 },
      { userId: 'u2', sharePaise: 1000000 },
    ],
    memberMetaMap,
    vacantHandling: 'unallocated',
  });
  assert.equal(unalloc.daysInMonth, 28);
  assert.equal(unalloc.entries.find((e) => e.userId === 'u1').totalPaise, 1000000);
  assert.equal(unalloc.entries.find((e) => e.userId === 'u2').totalPaise, 500000);
  assert.equal(unalloc.unallocatedPaise, 500000);
  assert.equal(unalloc.allocatedTotalPaise + unalloc.unallocatedPaise, 2000000);

  const split = computeRentCyclePreview({
    month: '2026-02',
    monthlyRentPaise: 2000000,
    memberShares: [
      { userId: 'u1', sharePaise: 1000000 },
      { userId: 'u2', sharePaise: 1000000 },
    ],
    memberMetaMap,
    vacantHandling: 'split',
  });
  assert.equal(split.unallocatedPaise, 0);
  assert.equal(split.allocatedTotalPaise, 2000000);
});

test('Phase 3 Rent & Deposits API: config, confirm once, no double count, deposit isolation, move-out summary', async () => {
  process.env.DISABLE_RATE_LIMIT = 'true';
  await mongoose.connect(TEST_URI);
  await cleanup();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const regA = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Asha', email: 'asha@p3rent.dwellio.dev', password: 'Password123' },
    });
    const regB = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Bala', email: 'bala@p3rent.dwellio.dev', password: 'Password123' },
    });
    const aTok = regA.json.data.token;
    const bTok = regB.json.data.token;
    const aId = regA.json.data.user.id;
    const bId = regB.json.data.user.id;

    const house = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aTok,
      body: { name: 'P3 Rent Test Flat', shortName: 'P3R' },
    });
    const hId = house.json.data.id;
    await apiReq(baseUrl, '/households/join', {
      method: 'POST',
      token: bTok,
      body: { inviteCode: house.json.data.inviteCode },
    });

    // Non-admin cannot set rent config
    const nonAdminCfg = await apiReq(baseUrl, '/rent/config', {
      method: 'PUT',
      token: bTok,
      body: { monthlyRentPaise: 2000000, dueDay: 1 },
    });
    assert.equal(nonAdminCfg.status, 403);

    // Admin sets custom rent config (₹12,000 Asha + ₹8,000 Bala = ₹20,000)
    const cfg = await apiReq(baseUrl, '/rent/config', {
      method: 'PUT',
      token: aTok,
      body: {
        monthlyRentPaise: 2000000,
        dueDay: 5,
        payerId: aId,
        splitMode: 'custom',
        memberShares: [
          { userId: aId, sharePaise: 1200000 },
          { userId: bId, sharePaise: 800000 },
        ],
        vacantHandling: 'unallocated',
      },
    });
    assert.equal(cfg.status, 200);

    // Set Bala move-in date to 2026-02-15 (14 of 28 days)
    const moveRes = await apiReq(baseUrl, `/households/${hId}/members/${bId}/move-dates`, {
      method: 'PATCH',
      token: aTok,
      body: { moveInDate: '2026-02-15', moveOutDate: null },
    });
    assert.equal(moveRes.status, 200);

    // Confirm Feb 2026 rent cycle once
    const cyc = await apiReq(baseUrl, '/rent/cycles/confirm', {
      method: 'POST',
      token: aTok,
      body: { month: '2026-02', vacantHandling: 'unallocated' },
    });
    assert.equal(cyc.status, 201);
    assert.equal(cyc.json.data.allocatedTotalPaise, 1600000); // ₹12k + ₹4k
    assert.equal(cyc.json.data.unallocatedPaise, 400000);
    assert.ok(cyc.json.data.linkedExpenseId);

    // Duplicate confirm for same month must return 409
    const dupCyc = await apiReq(baseUrl, '/rent/cycles/confirm', {
      method: 'POST',
      token: aTok,
      body: { month: '2026-02' },
    });
    assert.equal(dupCyc.status, 409);

    // Marking Bala's rent entry as paid must NOT create another expense
    const balBefore = await apiReq(baseUrl, '/households/current/balances', { token: bTok });
    const payEntry = await apiReq(
      baseUrl,
      `/rent/cycles/${cyc.json.data.id}/entries/${bId}/pay`,
      { method: 'PATCH', token: bTok, body: { status: 'paid' } }
    );
    assert.equal(payEntry.status, 200);
    const exps = await apiReq(baseUrl, '/expenses', { token: aTok });
    assert.equal(exps.json.data.length, 1);

    // Security deposit & deduction MUST NOT affect expense balances
    const dep = await apiReq(baseUrl, '/rent/deposits', {
      method: 'POST',
      token: aTok,
      body: { memberId: bId, amountPaise: 1500000, paidDate: '2026-02-15', heldBy: 'Landlord' },
    });
    assert.equal(dep.status, 201);

    const ded = await apiReq(baseUrl, `/rent/deposits/${dep.json.data.id}/deductions`, {
      method: 'POST',
      token: aTok,
      body: { reason: 'Wall painting', amountPaise: 200000 },
    });
    assert.equal(ded.status, 200);
    assert.equal(ded.json.data.netRefundablePaise, 1300000);

    const balAfterDep = await apiReq(baseUrl, '/households/current/balances', { token: bTok });
    assert.equal(balAfterDep.json.data.netBalancePaise, balBefore.json.data.netBalancePaise);

    // Move-out summary for Bala: deposit net ₹13,000 + ledger (-₹4,000) = ₹9,000
    const summary = await apiReq(baseUrl, `/rent/move-out-summary/${bId}?month=2026-02`, { token: aTok });
    assert.equal(summary.status, 200);
    assert.equal(summary.json.data.deposit.netDepositAfterDeductionsPaise, 1300000);
    assert.equal(summary.json.data.unsettledLedgerBalancePaise, -400000);
    assert.equal(summary.json.data.finalRefundPaise, 900000);
  } finally {
    await cleanup();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
