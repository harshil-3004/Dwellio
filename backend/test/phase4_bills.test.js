import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import Bill from '../src/models/Bill.js';
import BillPayment from '../src/models/BillPayment.js';
import Expense from '../src/models/Expense.js';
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
  const users = await User.find({ email: /@p4bills\.dwellio\.dev$/ }).select('_id');
  const userIds = users.map((u) => u._id);
  const households = await Household.find({ name: /^P4 Bills Test / }).select('_id');
  const hIds = households.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: userIds } }),
    Household.deleteMany({ _id: { $in: hIds } }),
    Bill.deleteMany({ household: { $in: hIds } }),
    BillPayment.deleteMany({ household: { $in: hIds } }),
    Expense.deleteMany({ household: { $in: hIds } }),
    Activity.deleteMany({ household: { $in: hIds } }),
    Notification.deleteMany({ $or: [{ household: { $in: hIds } }, { recipient: { $in: userIds } }] }),
  ]);
}

test('Phase 4 Bills: variable amount gating, immutable cycle history, trends, and clean unpay revert', async () => {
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
      body: { name: 'Asha', email: 'asha@p4bills.dwellio.dev', password: 'Password123' },
    });
    const aTok = regA.json.data.token;
    const aId = regA.json.data.user.id;

    await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aTok,
      body: { name: 'P4 Bills Test Flat', shortName: 'P4B' },
    });

    // 1. Create variable recurring Electricity bill without amount
    const created = await apiReq(baseUrl, '/bills', {
      method: 'POST',
      token: aTok,
      body: {
        name: 'BESCOM Electricity',
        billingType: 'variable',
        dueDate: '2026-10-10',
        recurringFrequency: 'monthly',
        payerId: aId,
        participantIds: [aId],
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.billingType, 'variable');
    assert.equal(created.json.data.needsAmount, true);
    const bill1Id = created.json.data.id;

    // 2. Marking paid before entering amount MUST fail (400)
    const payBlocked = await apiReq(baseUrl, `/bills/${bill1Id}/toggle-paid`, {
      method: 'PATCH',
      token: aTok,
      body: { recordExpense: true },
    });
    assert.equal(payBlocked.status, 400);
    assert.match(payBlocked.json.error.message, /amount/i);

    // 3. Enter amount for October cycle (₹1,850)
    const setAmt1 = await apiReq(baseUrl, `/bills/${bill1Id}/amount`, {
      method: 'PATCH',
      token: aTok,
      body: { amountPaise: 185000 },
    });
    assert.equal(setAmt1.status, 200);
    assert.equal(setAmt1.json.data.needsAmount, false);
    assert.equal(setAmt1.json.data.amount, 1850);

    // 4. Mark October cycle paid -> creates linked Expense + BillPayment + spawns November variable bill
    const pay1 = await apiReq(baseUrl, `/bills/${bill1Id}/toggle-paid`, {
      method: 'PATCH',
      token: aTok,
      body: { recordExpense: true, note: 'BESCOM Oct receipt' },
    });
    assert.equal(pay1.status, 200);
    assert.equal(pay1.json.data.status, 'paid');
    assert.ok(pay1.json.data.linkedExpense);
    const bill2 = pay1.json.data.nextBill;
    assert.ok(bill2, 'Next variable cycle must be created');
    assert.equal(bill2.billingType, 'variable');
    assert.equal(bill2.needsAmount, true);
    assert.equal(bill2.cycleKey, '2026-11');

    // 5. Enter November amount (₹2,100) and pay
    await apiReq(baseUrl, `/bills/${bill2.id}/amount`, {
      method: 'PATCH',
      token: aTok,
      body: { amountPaise: 210000 },
    });
    const pay2 = await apiReq(baseUrl, `/bills/${bill2.id}/toggle-paid`, {
      method: 'PATCH',
      token: aTok,
      body: { recordExpense: true, note: 'BESCOM Nov receipt' },
    });
    assert.equal(pay2.status, 200);
    const linkedExp2Id = pay2.json.data.linkedExpense;

    // History contains both immutable cycles
    const history = await apiReq(baseUrl, `/bills/${bill2.id}/history`, { token: aTok });
    assert.equal(history.status, 200);
    assert.equal(history.json.data.length, 2);

    // Trends aggregates both months
    const trends = await apiReq(baseUrl, '/bills/trends', { token: aTok });
    assert.equal(trends.status, 200);
    assert.equal(trends.json.data.months.length, 2);

    // 6. Marking November unpaid cleanly reverts linked expense & marks BillPayment reverted
    const unpay2 = await apiReq(baseUrl, `/bills/${bill2.id}/toggle-paid`, {
      method: 'PATCH',
      token: aTok,
      body: { revertExpense: true },
    });
    assert.equal(unpay2.status, 200);
    assert.equal(unpay2.json.data.linkedExpense, null);
    const exp2Doc = await Expense.findById(linkedExp2Id);
    assert.equal(exp2Doc.status, 'deleted');

    const historyAfterUnpay = await apiReq(baseUrl, `/bills/${bill2.id}/history`, { token: aTok });
    const novRow = historyAfterUnpay.json.data.find((h) => h.cycleKey === '2026-11');
    assert.equal(novRow.status, 'reverted');
    const octRow = historyAfterUnpay.json.data.find((h) => h.cycleKey === '2026-10');
    assert.equal(octRow.status, 'paid');
  } finally {
    await cleanup();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
