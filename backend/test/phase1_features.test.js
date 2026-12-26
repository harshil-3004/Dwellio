import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import Expense from '../src/models/Expense.js';
import ExpenseComment from '../src/models/ExpenseComment.js';
import RecurringExpense from '../src/models/RecurringExpense.js';
import Settlement from '../src/models/Settlement.js';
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
  const users = await User.find({ email: /@p1feat\.dwellio\.dev$/ }).select('_id');
  const userIds = users.map((u) => u._id);
  const households = await Household.find({ name: /^P1 Features Test / }).select('_id');
  const hIds = households.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: userIds } }),
    Household.deleteMany({ _id: { $in: hIds } }),
    Expense.deleteMany({ household: { $in: hIds } }),
    ExpenseComment.deleteMany({ household: { $in: hIds } }),
    RecurringExpense.deleteMany({ household: { $in: hIds } }),
    Settlement.deleteMany({ household: { $in: hIds } }),
    Activity.deleteMany({ household: { $in: hIds } }),
    Notification.deleteMany({ $or: [{ household: { $in: hIds } }, { recipient: { $in: userIds } }] }),
  ]);
}

test('Phase 1 Features: Internet category, server filters/pagination, comments, dispute flag, and balance explanation', async () => {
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
      body: { name: 'Asha', email: 'asha@p1feat.dwellio.dev', password: 'Password123' },
    });
    const regB = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Bala', email: 'bala@p1feat.dwellio.dev', password: 'Password123' },
    });
    const regC = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Cira', email: 'cira@p1feat.dwellio.dev', password: 'Password123' },
    });

    const aTok = regA.json.data.token;
    const bTok = regB.json.data.token;
    const cTok = regC.json.data.token;
    const aId = regA.json.data.user.id;
    const bId = regB.json.data.user.id;
    const cId = regC.json.data.user.id;

    const house = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aTok,
      body: { name: 'P1 Features Test Flat', shortName: 'P1F' },
    });
    const code = house.json.data.inviteCode;
    await apiReq(baseUrl, '/households/join', { method: 'POST', token: bTok, body: { inviteCode: code } });
    await apiReq(baseUrl, '/households/join', { method: 'POST', token: cTok, body: { inviteCode: code } });

    // Enable smart settlement
    await apiReq(baseUrl, '/households/current/smart-settlement-toggle', {
      method: 'PATCH',
      token: aTok,
      body: { enabled: true },
    });

    // 1. Internet category on expense + recurring expense
    const expInternet = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: aTok,
      body: {
        title: 'ACT Fiber',
        category: 'Internet',
        amountPaise: 100000, // ₹1000
        payerId: aId,
        splitType: 'equal',
        participantIds: [aId, bId],
      },
    });
    assert.equal(expInternet.status, 201);
    assert.equal(expInternet.json.data.category, 'Internet');

    // Second expense: B pays for C only -> creates chain A <- B <- C (A and C never shared an expense)
    const expGroceries = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: bTok,
      body: {
        title: 'Fresh Veggies',
        category: 'Groceries',
        amountPaise: 100000, // ₹1000
        payerId: bId,
        splitType: 'equal',
        participantIds: [bId, cId],
      },
    });
    assert.equal(expGroceries.status, 201);

    const recInternet = await apiReq(baseUrl, '/recurring-expenses', {
      method: 'POST',
      token: aTok,
      body: {
        title: 'Monthly Fiber',
        category: 'Internet',
        amountPaise: 99900,
        frequency: 'monthly',
        payerId: aId,
        participantIds: [aId, bId],
      },
    });
    assert.equal(recInternet.status, 201);
    assert.equal(recInternet.json.data.category, 'Internet');

    // Set specific dates for date-range filter verification
    await Expense.findByIdAndUpdate(expInternet.json.data.id, { date: '2026-11-10' });
    await Expense.findByIdAndUpdate(expGroceries.json.data.id, { date: '2026-12-05' });

    // 2. Server-side filters & pagination
    const catFilter = await apiReq(baseUrl, '/expenses?category=Internet&paginated=1', { token: aTok });
    assert.equal(catFilter.status, 200);
    assert.equal(catFilter.json.data.totalCount, 1);
    assert.equal(catFilter.json.data.totalAmountPaise, 100000);
    assert.equal(catFilter.json.data.items[0].title, 'ACT Fiber');

    const dateFilter = await apiReq(
      baseUrl,
      '/expenses?from=2026-12-01&to=2026-12-31&paginated=1',
      { token: aTok }
    );
    assert.equal(dateFilter.status, 200);
    assert.equal(dateFilter.json.data.totalCount, 1);
    assert.equal(dateFilter.json.data.items[0].title, 'Fresh Veggies');

    const payerFilter = await apiReq(baseUrl, `/expenses?payerId=${bId}&q=Veggies&paginated=1`, { token: aTok });
    assert.equal(payerFilter.status, 200);
    assert.equal(payerFilter.json.data.totalCount, 1);

    const paged = await apiReq(baseUrl, '/expenses?paginated=1&page=1&limit=1', { token: aTok });
    assert.equal(paged.status, 200);
    assert.equal(paged.json.data.items.length, 1);
    assert.equal(paged.json.data.totalCount, 2);
    assert.equal(paged.json.data.hasMore, true);

    // 3. Comments & Dispute flag
    const expId = expInternet.json.data.id;
    const balBeforeDispute = await apiReq(baseUrl, '/households/current/balances', { token: bTok });

    // B comments on ACT Fiber
    const commentCreate = await apiReq(baseUrl, `/expenses/${expId}/comments`, {
      method: 'POST',
      token: bTok,
      body: { body: 'Was this for November or December?' },
    });
    assert.equal(commentCreate.status, 201);
    const commentId = commentCreate.json.data.id;

    // C cannot edit or delete B's comment
    const cEdit = await apiReq(baseUrl, `/expenses/${expId}/comments/${commentId}`, {
      method: 'PUT',
      token: cTok,
      body: { body: 'Hijacked' },
    });
    assert.equal(cEdit.status, 403);
    const cDel = await apiReq(baseUrl, `/expenses/${expId}/comments/${commentId}`, {
      method: 'DELETE',
      token: cTok,
    });
    assert.equal(cDel.status, 403);

    // B edits own comment
    const bEdit = await apiReq(baseUrl, `/expenses/${expId}/comments/${commentId}`, {
      method: 'PUT',
      token: bTok,
      body: { body: 'Confirmed, please share receipt.' },
    });
    assert.equal(bEdit.status, 200);
    assert.ok(bEdit.json.data.editedAt);

    // B flags expense as disputed -> balances must NOT change
    const disputeFlag = await apiReq(baseUrl, `/expenses/${expId}/dispute`, {
      method: 'PATCH',
      token: bTok,
      body: { disputed: true, reason: 'Checking billing cycle' },
    });
    assert.equal(disputeFlag.status, 200);
    assert.equal(disputeFlag.json.data.disputed, true);

    const balDuringDispute = await apiReq(baseUrl, '/households/current/balances', { token: bTok });
    assert.equal(balDuringDispute.json.data.netBalancePaise, balBeforeDispute.json.data.netBalancePaise);

    // C (uninvolved member) cannot resolve the dispute
    const cResolve = await apiReq(baseUrl, `/expenses/${expId}/dispute`, {
      method: 'PATCH',
      token: cTok,
      body: { disputed: false },
    });
    assert.equal(cResolve.status, 403);

    // A (payer/creator/admin) resolves dispute
    const aResolve = await apiReq(baseUrl, `/expenses/${expId}/dispute`, {
      method: 'PATCH',
      token: aTok,
      body: { disputed: false },
    });
    assert.equal(aResolve.status, 200);
    assert.equal(aResolve.json.data.disputed, false);

    // B deletes own comment
    const bDel = await apiReq(baseUrl, `/expenses/${expId}/comments/${commentId}`, {
      method: 'DELETE',
      token: bTok,
    });
    assert.equal(bDel.status, 200);
    const listAfterDel = await apiReq(baseUrl, `/expenses/${expId}/comments`, { token: aTok });
    assert.equal(listAfterDel.json.data.length, 0);

    // 4. Why do I owe this? Balance explanation
    // Direct pair: B owes A ₹500 (50000 paise)
    const explainBA = await apiReq(
      baseUrl,
      `/households/current/balances/explain?counterpartyId=${aId}`,
      { token: bTok }
    );
    assert.equal(explainBA.status, 200);
    assert.equal(explainBA.json.data.directNetPaise, -50000);
    assert.equal(explainBA.json.data.runningTotalPaise, -50000);
    assert.equal(explainBA.json.data.matchesExact, true);
    assert.equal(explainBA.json.data.timeline.length, 1);

    // Indirect smart settlement pair: C owes A ₹500 via netting even though C & A share 0 expenses
    const explainCA = await apiReq(
      baseUrl,
      `/households/current/balances/explain?counterpartyId=${aId}`,
      { token: cTok }
    );
    assert.equal(explainCA.status, 200);
    assert.equal(explainCA.json.data.directNetPaise, 0);
    assert.equal(explainCA.json.data.timeline.length, 0);
    assert.equal(explainCA.json.data.smartContext.enabled, true);
    assert.equal(explainCA.json.data.smartContext.differsFromDirect, true);
    assert.equal(explainCA.json.data.smartContext.smartNetPaise, -50000);
    assert.ok(explainCA.json.data.smartContext.relatedDirectDebts.length >= 2);
  } finally {
    await cleanup();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
