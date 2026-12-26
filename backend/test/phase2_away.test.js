import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import AwayPeriod from '../src/models/AwayPeriod.js';
import Chore from '../src/models/Chore.js';
import Expense from '../src/models/Expense.js';
import RecurringExpense from '../src/models/RecurringExpense.js';
import Activity from '../src/models/Activity.js';
import Notification from '../src/models/Notification.js';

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
  const users = await User.find({ email: /@p2away\.dwellio\.dev$/ }).select('_id');
  const userIds = users.map((u) => u._id);
  const households = await Household.find({ name: /^P2 Away Test / }).select('_id');
  const hIds = households.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: userIds } }),
    Household.deleteMany({ _id: { $in: hIds } }),
    AwayPeriod.deleteMany({ household: { $in: hIds } }),
    Chore.deleteMany({ household: { $in: hIds } }),
    Expense.deleteMany({ household: { $in: hIds } }),
    RecurringExpense.deleteMany({ household: { $in: hIds } }),
    Activity.deleteMany({ household: { $in: hIds } }),
    Notification.deleteMany({ $or: [{ household: { $in: hIds } }, { recipient: { $in: userIds } }] }),
  ]);
}

test('Phase 2 Away Mode: CRUD auth, chore reassignment/unassigned, recurring skip-away by category', async () => {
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
      body: { name: 'Asha', email: 'asha@p2away.dwellio.dev', password: 'Password123' },
    });
    const regB = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Bala', email: 'bala@p2away.dwellio.dev', password: 'Password123' },
    });
    const aTok = regA.json.data.token;
    const bTok = regB.json.data.token;
    const aId = regA.json.data.user.id;
    const bId = regB.json.data.user.id;

    const house = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aTok,
      body: { name: 'P2 Away Test Flat', shortName: 'P2A' },
    });
    const hId = house.json.data.id;
    await apiReq(baseUrl, '/households/join', {
      method: 'POST',
      token: bTok,
      body: { inviteCode: house.json.data.inviteCode },
    });

    // 1. Bala sets away mode for 2026-12-20 .. 2026-12-30
    const bAway = await apiReq(baseUrl, '/away', {
      method: 'POST',
      token: bTok,
      body: { startDate: '2026-12-20', endDate: '2026-12-30', note: 'Home town' },
    });
    assert.equal(bAway.status, 201);
    const bAwayId = bAway.json.data.id;

    // Non-admin cannot change category away settings
    const bSettingsForbidden = await apiReq(baseUrl, `/households/${hId}/away-settings`, {
      method: 'PATCH',
      token: bTok,
      body: { categorySkipAway: { Groceries: false } },
    });
    assert.equal(bSettingsForbidden.status, 403);

    // 2. Chore assigned to Bala due 2026-12-25 automatically goes to Asha
    const chore1 = await apiReq(baseUrl, '/chores', {
      method: 'POST',
      token: aTok,
      body: { label: 'Take out trash', assigneeId: bId, dueDate: '2026-12-25', section: 'today' },
    });
    assert.equal(chore1.status, 201);
    assert.equal(chore1.json.data.assigneeId.toString(), aId);

    // Asha also goes away overlapping 2026-12-25 -> chore must become unassigned
    const aAway = await apiReq(baseUrl, '/away', {
      method: 'POST',
      token: aTok,
      body: { startDate: '2026-12-24', endDate: '2026-12-26', note: 'Conference' },
    });
    assert.equal(aAway.status, 201);

    const choreUnassigned = await apiReq(baseUrl, '/chores', {
      method: 'POST',
      token: aTok,
      body: { label: 'Water plants', assigneeId: aId, dueDate: '2026-12-25', section: 'today' },
    });
    assert.equal(choreUnassigned.status, 201);
    assert.equal(choreUnassigned.json.data.assigneeId, null);
    assert.equal(choreUnassigned.json.data.unassigned, true);

    // Cancel Asha's away period so only Bala is away for recurring expense test
    await apiReq(baseUrl, `/away/${aAway.json.data.id}`, { method: 'DELETE', token: aTok });

    // 3. Recurring Groceries (skipAway: true by default) skips Bala on 2026-12-25
    const recGroc = await apiReq(baseUrl, '/recurring-expenses', {
      method: 'POST',
      token: aTok,
      body: {
        title: 'Weekly Veggies',
        category: 'Groceries',
        amountPaise: 50000,
        frequency: 'weekly',
        nextDueDate: '2026-12-25T00:00:00.000Z',
        payerId: aId,
        participantIds: [aId, bId],
      },
    });
    assert.equal(recGroc.status, 201);
    const trigGroc = await apiReq(baseUrl, `/recurring-expenses/${recGroc.json.data.id}/trigger`, {
      method: 'POST',
      token: aTok,
    });
    assert.equal(trigGroc.status, 201);
    assert.equal(trigGroc.json.data.expense.shares.length, 1);
    assert.equal(trigGroc.json.data.expense.shares[0].userId.toString(), aId);
    assert.match(trigGroc.json.data.expense.description, /Skipped away: Bala/i);

    // 4. Recurring Rent (skipAway: false by default) keeps Bala included
    const recRent = await apiReq(baseUrl, '/recurring-expenses', {
      method: 'POST',
      token: aTok,
      body: {
        title: 'Flat Rent',
        category: 'Rent',
        amountPaise: 2000000,
        frequency: 'monthly',
        nextDueDate: '2026-12-25T00:00:00.000Z',
        payerId: aId,
        participantIds: [aId, bId],
      },
    });
    const trigRent = await apiReq(baseUrl, `/recurring-expenses/${recRent.json.data.id}/trigger`, {
      method: 'POST',
      token: aTok,
    });
    assert.equal(trigRent.status, 201);
    assert.equal(trigRent.json.data.expense.shares.length, 2);

    // 5. Bala edits and cancels away period
    const editAway = await apiReq(baseUrl, `/away/${bAwayId}`, {
      method: 'PUT',
      token: bTok,
      body: { endDate: '2026-12-31', note: 'Extended trip' },
    });
    assert.equal(editAway.status, 200);
    assert.equal(editAway.json.data.endDate, '2026-12-31');

    const cancelAway = await apiReq(baseUrl, `/away/${bAwayId}`, { method: 'DELETE', token: bTok });
    assert.equal(cancelAway.status, 200);
    const activeList = await apiReq(baseUrl, '/away', { token: aTok });
    assert.equal(activeList.json.data.length, 0);
  } finally {
    await cleanup();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
