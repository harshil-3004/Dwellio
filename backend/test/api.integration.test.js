import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { initSocket } from '../src/socket/index.js';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import Expense from '../src/models/Expense.js';
import RecurringExpense from '../src/models/RecurringExpense.js';
import Settlement from '../src/models/Settlement.js';
import Bill from '../src/models/Bill.js';
import Chore from '../src/models/Chore.js';
import ShoppingItem from '../src/models/ShoppingItem.js';
import Activity from '../src/models/Activity.js';
import Announcement from '../src/models/Announcement.js';
import Notification from '../src/models/Notification.js';
import Meal from '../src/models/Meal.js';
import PushSubscription from '../src/models/PushSubscription.js';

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

async function cleanupTestData() {
  const testUsers = await User.find({
    $or: [
      { email: /@api-test\.dwellio\.dev$/ },
      { isDeleted: true, name: /^(Alice Admin|Bob Member|Charlie Member|Eve Outsider)$/ },
    ],
  }).select('_id');
  const testUserIds = testUsers.map((u) => u._id);
  const testHouseholds = await Household.find({ name: /^API Test / }).select('_id');
  const testHouseholdIds = testHouseholds.map((h) => h._id);

  await Promise.all([
    User.deleteMany({ _id: { $in: testUserIds } }),
    Household.deleteMany({ _id: { $in: testHouseholdIds } }),
    Expense.deleteMany({ household: { $in: testHouseholdIds } }),
    RecurringExpense.deleteMany({ household: { $in: testHouseholdIds } }),
    Settlement.deleteMany({ household: { $in: testHouseholdIds } }),
    Bill.deleteMany({ household: { $in: testHouseholdIds } }),
    Chore.deleteMany({ household: { $in: testHouseholdIds } }),
    ShoppingItem.deleteMany({ household: { $in: testHouseholdIds } }),
    Activity.deleteMany({ household: { $in: testHouseholdIds } }),
    Announcement.deleteMany({ household: { $in: testHouseholdIds } }),
    Meal.deleteMany({ household: { $in: testHouseholdIds } }),
    PushSubscription.deleteMany({ user: { $in: testUserIds } }),
    Notification.deleteMany({
      $or: [{ household: { $in: testHouseholdIds } }, { recipient: { $in: testUserIds } }],
    }),
  ]);
}

test('End-to-End API Audit Suite: Auth, IDOR Security, CRUD, Splits, Settlements, Recurring, and Leaves', async () => {
  process.env.DISABLE_RATE_LIMIT = 'true';
  await mongoose.connect(TEST_URI);
  await cleanupTestData();

  const app = createApp();
  const server = http.createServer(app);
  const io = initSocket(server);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Health check
    const health = await apiReq(baseUrl, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.status, 'ok');

    // 2. Auth Registration & Validation
    const regAlice = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Alice Admin', email: 'alice@api-test.dwellio.dev', password: 'Password123' },
    });
    assert.equal(regAlice.status, 201);
    assert.ok(regAlice.json.data.token);
    const aliceToken = regAlice.json.data.token;
    const aliceId = regAlice.json.data.user.id;

    // Duplicate email rejected
    const dupReg = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Alice Dup', email: 'alice@api-test.dwellio.dev', password: 'Password123' },
    });
    assert.equal(dupReg.status, 409);

    // NoSQL object injection on login rejected cleanly with 400
    const nosqlLogin = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: { $ne: '' }, password: 'Password123' },
    });
    assert.equal(nosqlLogin.status, 400);

    // Protected route rejects unauthenticated access
    const unauthMe = await apiReq(baseUrl, '/auth/me');
    assert.equal(unauthMe.status, 401);

    // Register Bob, Charlie, and Eve (outsider in separate household)
    const regBob = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Bob Member', email: 'bob@api-test.dwellio.dev', password: 'Password123' },
    });
    const bobToken = regBob.json.data.token;
    const bobId = regBob.json.data.user.id;

    const regCharlie = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Charlie Member', email: 'charlie@api-test.dwellio.dev', password: 'Password123' },
    });
    let charlieToken = regCharlie.json.data.token;
    const charlieId = regCharlie.json.data.user.id;

    const regEve = await apiReq(baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Eve Outsider', email: 'eve@api-test.dwellio.dev', password: 'Password123' },
    });
    const eveToken = regEve.json.data.token;

    // 3. Profile Update, Change Password & Reset Password
    const profRes = await apiReq(baseUrl, '/auth/profile', {
      method: 'PUT',
      token: aliceToken,
      body: { theme: 'dark', notificationPreferences: { chore: false } },
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.json.data.theme, 'dark');
    assert.equal(profRes.json.data.notificationPreferences.chore, false);

    const pwdRes = await apiReq(baseUrl, '/auth/password', {
      method: 'PUT',
      token: charlieToken,
      body: { currentPassword: 'Password123', newPassword: 'NewPassword456' },
    });
    assert.equal(pwdRes.status, 200);
    assert.ok(pwdRes.json.data.token, 'Password change must return a fresh token');

    // Old token must be invalidated immediately after password change
    const oldCharlieMe = await apiReq(baseUrl, '/auth/me', { token: charlieToken });
    assert.equal(oldCharlieMe.status, 401);

    // Fresh token from changePassword response must still work
    const newCharlieMe = await apiReq(baseUrl, '/auth/me', { token: pwdRes.json.data.token });
    assert.equal(newCharlieMe.status, 200);

    const reLoginCharlie = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'charlie@api-test.dwellio.dev', password: 'NewPassword456' },
    });
    assert.equal(reLoginCharlie.status, 200);
    const charlieAfterPwdToken = reLoginCharlie.json.data.token;

    // Password reset token flow also invalidates previous tokens
    const rawResetToken = crypto.randomBytes(16).toString('hex');
    const hashedResetToken = crypto.createHash('sha256').update(rawResetToken).digest('hex');
    await User.findByIdAndUpdate(charlieId, {
      resetPasswordToken: hashedResetToken,
      resetPasswordExpires: new Date(Date.now() + 60_000),
    });
    const resetRes = await apiReq(baseUrl, '/auth/reset-password', {
      method: 'POST',
      body: { token: rawResetToken, newPassword: 'ResetPassword789' },
    });
    assert.equal(resetRes.status, 200);

    const postResetOldTokenMe = await apiReq(baseUrl, '/auth/me', { token: charlieAfterPwdToken });
    assert.equal(postResetOldTokenMe.status, 401);

    // Re-authenticate Charlie with the new password after reset
    const postResetLoginCharlie = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'charlie@api-test.dwellio.dev', password: 'ResetPassword789' },
    });
    assert.equal(postResetLoginCharlie.status, 200);
    charlieToken = postResetLoginCharlie.json.data.token;

    // 4. Household Creation & Join (by inviteCode and uppercase/lowercase inviteToken)
    const createHouse = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: aliceToken,
      body: { name: 'API Test Flat', shortName: 'ATF', location: 'Mumbai' },
    });
    assert.equal(createHouse.status, 201);
    const houseId = createHouse.json.data.id;
    const inviteCode = createHouse.json.data.inviteCode;
    const inviteToken = createHouse.json.data.inviteToken;
    assert.ok(inviteCode);
    assert.ok(inviteToken);

    // Bob joins using uppercase inviteToken (testing case-insensitive token fix)
    const bobJoin = await apiReq(baseUrl, '/households/join', {
      method: 'POST',
      token: bobToken,
      body: { inviteCode: inviteToken.toUpperCase() },
    });
    assert.equal(bobJoin.status, 200);

    // Charlie joins using inviteCode
    const charlieJoin = await apiReq(baseUrl, '/households/join', {
      method: 'POST',
      token: charlieToken,
      body: { inviteCode },
    });
    assert.equal(charlieJoin.status, 200);

    // Eve creates her own separate household
    const eveHouse = await apiReq(baseUrl, '/households', {
      method: 'POST',
      token: eveToken,
      body: { name: 'API Test Outsider Flat', shortName: 'EOF' },
    });
    assert.equal(eveHouse.status, 201);

    // 5. IDOR Security Verification: Eve MUST NOT access Alice's household balances/plan/toggle
    const idorBal = await apiReq(baseUrl, `/households/${houseId}/balances`, { token: eveToken });
    assert.equal(idorBal.status, 403);

    const idorPlan = await apiReq(baseUrl, `/households/${houseId}/settlement-plan`, { token: eveToken });
    assert.equal(idorPlan.status, 403);

    const idorToggle = await apiReq(baseUrl, `/households/${houseId}/smart-settlement-toggle`, {
      method: 'PATCH',
      token: eveToken,
      body: { enabled: true },
    });
    assert.equal(idorToggle.status, 403);

    // 6. Expense CRUD, Ownership & Splits
    const expCreate = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'API Groceries',
        amount: 300,
        payerId: aliceId,
        splitType: 'equal',
        participantIds: [aliceId, bobId, charlieId],
      },
    });
    assert.equal(expCreate.status, 201);
    const expId = expCreate.json.data.id;
    assert.equal(expCreate.json.data.amount, 300);

    // Charlie (neither creator, payer, nor admin) MUST NOT edit or delete Alice's expense
    const charlieEdit = await apiReq(baseUrl, `/expenses/${expId}`, {
      method: 'PUT',
      token: charlieToken,
      body: { title: 'Hacked Title', amount: 999 },
    });
    assert.equal(charlieEdit.status, 403);

    const charlieDel = await apiReq(baseUrl, `/expenses/${expId}`, {
      method: 'DELETE',
      token: charlieToken,
    });
    assert.equal(charlieDel.status, 403);

    // Alice edits her expense amount to ₹600 -> shares must recalculate to ₹200 each
    const aliceEdit = await apiReq(baseUrl, `/expenses/${expId}`, {
      method: 'PUT',
      token: aliceToken,
      body: { title: 'API Groceries Updated', amount: 600 },
    });
    assert.equal(aliceEdit.status, 200);
    assert.equal(aliceEdit.json.data.amount, 600);
    assert.equal(aliceEdit.json.data.shares[0].amount, 200);

    // Bob adds ₹300 expense paid by Bob
    const exp2 = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: bobToken,
      body: {
        title: 'API Wi-Fi',
        amount: 300,
        payerId: bobId,
        splitType: 'equal',
        participantIds: [aliceId, bobId, charlieId],
      },
    });
    assert.equal(exp2.status, 201);

    // Check Smart Settlement Plan
    const toggleSmart = await apiReq(baseUrl, '/households/current/smart-settlement-toggle', {
      method: 'PATCH',
      token: aliceToken,
      body: { enabled: true },
    });
    assert.equal(toggleSmart.status, 200);
    assert.equal(toggleSmart.json.data.smartSettlementEnabled, true);

    const planRes = await apiReq(baseUrl, '/households/current/settlement-plan', { token: aliceToken });
    assert.equal(planRes.status, 200);
    assert.equal(planRes.json.data.optimizedTransactionsCount, 1); // Charlie pays Alice ₹300
    assert.equal(planRes.json.data.transactions[0].amount, 300);

    // Execute smart settlement plan
    const execPlan = await apiReq(baseUrl, '/households/current/smart-settle', {
      method: 'POST',
      token: aliceToken,
      body: { transactions: planRes.json.data.transactions, paymentMethod: 'UPI' },
    });
    assert.equal(execPlan.status, 201);
    assert.equal(execPlan.json.data.length, 1);

    // After smart settlement, Alice's net balance must be 0
    const balAfter = await apiReq(baseUrl, '/households/current/balances', { token: aliceToken });
    assert.equal(balAfter.status, 200);
    assert.equal(balAfter.json.data.netBalance, 0);

    // 7. Bills Mass Assignment Protection & Toggle Paid -> Linked Expense
    const billRes = await apiReq(baseUrl, '/bills', {
      method: 'POST',
      token: aliceToken,
      body: {
        name: 'API Electricity',
        amount: 900,
        dueDate: new Date(Date.now() + 86400_000 * 2).toISOString().split('T')[0],
        payerId: aliceId,
        participantIds: [aliceId, bobId, charlieId],
      },
    });
    assert.equal(billRes.status, 201);
    const billId = billRes.json.data.id;

    // Attempt mass assignment hijack of household field
    const billUpdate = await apiReq(baseUrl, `/bills/${billId}`, {
      method: 'PUT',
      token: aliceToken,
      body: { name: 'API Power', household: eveHouse.json.data.id },
    });
    assert.equal(billUpdate.status, 200);
    const billInDb = await Bill.findById(billId);
    assert.equal(billInDb.household.toString(), houseId);

    // Mark bill paid with recordExpense: true -> creates linked Expense
    const billPay = await apiReq(baseUrl, `/bills/${billId}/toggle-paid`, {
      method: 'PATCH',
      token: aliceToken,
      body: { recordExpense: true },
    });
    assert.equal(billPay.status, 200);
    assert.equal(billPay.json.data.status, 'paid');
    assert.ok(billPay.json.data.linkedExpense);

    // 8. Chores, Shopping & Recurring Expenses
    const choreRes = await apiReq(baseUrl, '/chores', {
      method: 'POST',
      token: aliceToken,
      body: { label: 'Take out recycling', assigneeId: bobId, section: 'today' },
    });
    assert.equal(choreRes.status, 201);
    const choreToggle = await apiReq(baseUrl, `/chores/${choreRes.json.data.id}/toggle`, {
      method: 'PATCH',
      token: bobToken,
    });
    assert.equal(choreToggle.status, 200);
    assert.equal(choreToggle.json.data.done, true);
    assert.equal(typeof choreToggle.json.data.assignee, 'string'); // Formatted string, not object

    const shopRes = await apiReq(baseUrl, '/shopping', {
      method: 'POST',
      token: bobToken,
      body: { label: 'Oat Milk', quantity: '× 2', category: 'Dairy' },
    });
    assert.equal(shopRes.status, 201);
    const shopToggle = await apiReq(baseUrl, `/shopping/${shopRes.json.data.id}/toggle`, {
      method: 'PATCH',
      token: aliceToken,
    });
    assert.equal(shopToggle.status, 200);
    assert.equal(shopToggle.json.data.done, true);
    assert.equal(typeof shopToggle.json.data.addedBy, 'string');

    const recRes = await apiReq(baseUrl, '/recurring-expenses', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'House Maid', amount: 3000, frequency: 'monthly', participantIds: [aliceId, bobId, charlieId] },
    });
    assert.equal(recRes.status, 201);
    const recTrigger = await apiReq(baseUrl, `/recurring-expenses/${recRes.json.data.id}/trigger`, {
      method: 'POST',
      token: aliceToken,
    });
    assert.equal(recTrigger.status, 201);
    assert.equal(recTrigger.json.data.expense.amount, 3000);

    // 8b. Audit Fixes & New Modules (Receipts, Settle Auth, Unpay Revert, Recurring Shares, Chore Rotation, Polls, Meals, Roles, WebPush)
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    const svgReceiptAttempt = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Bad Receipt',
        amount: 100,
        category: 'Groceries',
        receipt: 'data:image/svg+xml;base64,PHN2Zy8+',
        payerId: aliceId,
        participantIds: [aliceId, bobId],
      },
    });
    assert.equal(svgReceiptAttempt.status, 400);

    const catExp = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Weekly Veggies',
        amount: 150,
        category: 'Groceries',
        receipt: tinyPng,
        payerId: aliceId,
        splitType: 'equal',
        participantIds: [aliceId, bobId],
      },
    });
    assert.equal(catExp.status, 201);
    assert.equal(catExp.json.data.category, 'Groceries');
    assert.equal(catExp.json.data.receipt, tinyPng);

    // Charlie (uninvolved member) cannot call removed PATCH /expenses/:id/settle route
    const settleRouteRemoved = await apiReq(baseUrl, `/expenses/${catExp.json.data.id}/settle`, {
      method: 'PATCH',
      token: aliceToken,
    });
    assert.equal(settleRouteRemoved.status, 404);

    // Legacy settled: true expenses in DB are still ignored by balance calculations
    const balWithCatExp = await apiReq(baseUrl, '/households/current/balances', { token: aliceToken });
    assert.equal(balWithCatExp.status, 200);
    assert.equal(balWithCatExp.json.data.netBalance, 2675);
    await Expense.findByIdAndUpdate(catExp.json.data.id, { settled: true });
    const balWithLegacySettled = await apiReq(baseUrl, '/households/current/balances', { token: aliceToken });
    assert.equal(balWithLegacySettled.status, 200);
    assert.equal(balWithLegacySettled.json.data.netBalance, 2600);

    // Phase 1: Settlement authorization & smart settle non-admin scoping
    const authExp = await apiReq(baseUrl, '/expenses', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Auth Check Expense',
        amount: 200,
        payerId: aliceId,
        splitType: 'equal',
        participantIds: [aliceId, bobId],
      },
    });
    assert.equal(authExp.status, 201);

    // Charlie (uninvolved non-admin) MUST NOT record a settlement between Bob and Alice
    const thirdPartySettle = await apiReq(baseUrl, '/settlements', {
      method: 'POST',
      token: charlieToken,
      body: { fromId: bobId, toId: aliceId, amountPaise: 5000, paymentMethod: 'UPI' },
    });
    assert.equal(thirdPartySettle.status, 403);

    // Charlie MUST NOT execute a smart settlement transaction between Bob and Alice
    const thirdPartySmart = await apiReq(baseUrl, '/households/current/smart-settle', {
      method: 'POST',
      token: charlieToken,
      body: {
        transactions: [{ from: { id: bobId }, to: { id: aliceId }, amountPaise: 5000 }],
      },
    });
    assert.equal(thirdPartySmart.status, 403);

    // Leaving, removing, and deleting account MUST be blocked while balance != 0
    const bobLeaveBlocked = await apiReq(baseUrl, `/households/${houseId}/members/${bobId}`, {
      method: 'DELETE',
      token: bobToken,
    });
    assert.equal(bobLeaveBlocked.status, 400);
    assert.match(bobLeaveBlocked.json.error.message, /unsettled balance/i);

    const adminRemoveBlocked = await apiReq(baseUrl, `/households/${houseId}/members/${bobId}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    assert.equal(adminRemoveBlocked.status, 400);

    const deleteAccBlocked = await apiReq(baseUrl, '/auth/account', {
      method: 'DELETE',
      token: bobToken,
      body: { password: 'Password123' },
    });
    assert.equal(deleteAccBlocked.status, 400);
    assert.match(deleteAccBlocked.json.error.message, /unsettled balance/i);

    // Bob (involved payer) CAN execute his own smart settle transaction to bring balance to 0
    const bobSmartSelf = await apiReq(baseUrl, '/households/current/smart-settle', {
      method: 'POST',
      token: bobToken,
      body: {
        transactions: [{ from: { id: bobId }, to: { id: aliceId }, amountPaise: 10000 }],
      },
    });
    assert.equal(bobSmartSelf.status, 201);

    // Bill unpay with revertExpense removes linkedExpense document
    const linkedExpId = billPay.json.data.linkedExpense;
    const billUnpay = await apiReq(baseUrl, `/bills/${billId}/toggle-paid`, {
      method: 'PATCH',
      token: aliceToken,
      body: { revertExpense: true },
    });
    assert.equal(billUnpay.status, 200);
    assert.equal(billUnpay.json.data.status, 'due-soon');
    assert.equal(billUnpay.json.data.linkedExpense, null);
    const revertedExp = await Expense.findById(linkedExpId);
    assert.equal(revertedExp?.status, 'deleted');

    // Recurring monthly bill anchored to Jan 31 rolls over Feb 28 -> Mar 31 when paid
    const recBillCreate = await apiReq(baseUrl, '/bills', {
      method: 'POST',
      token: aliceToken,
      body: {
        name: 'API Fiber Internet',
        amount: 1100,
        dueDate: '2026-01-31',
        recurringFrequency: 'monthly',
        payerId: aliceId,
        participantIds: [aliceId, bobId, charlieId],
      },
    });
    assert.equal(recBillCreate.status, 201);
    const recBillPay = await apiReq(baseUrl, `/bills/${recBillCreate.json.data.id}/toggle-paid`, {
      method: 'PATCH',
      token: aliceToken,
      body: { recordExpense: false },
    });
    assert.equal(recBillPay.status, 200);
    const billsAfterPay = await apiReq(baseUrl, '/bills', { token: aliceToken });
    const nextCycleBill = billsAfterPay.json.data.find(
      (b) => b.name === 'API Fiber Internet' && b.status !== 'paid'
    );
    assert.ok(nextCycleBill, 'Paying a recurring bill must generate the next cycle bill');
    assert.equal(nextCycleBill.recurringFrequency, 'monthly');
    assert.equal(new Date(nextCycleBill.dueDate).toISOString().split('T')[0], '2026-02-28');
    const recBillPay2 = await apiReq(baseUrl, `/bills/${nextCycleBill.id}/toggle-paid`, {
      method: 'PATCH',
      token: aliceToken,
      body: { recordExpense: false },
    });
    assert.equal(recBillPay2.status, 200);
    assert.equal(new Date(recBillPay2.json.data.nextBill.dueDate).toISOString().split('T')[0], '2026-03-31');

    // Recurring expense rejects non-equal split without shares
    const badRec = await apiReq(baseUrl, '/recurring-expenses', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Bad Weighted Rent',
        amount: 1000,
        frequency: 'monthly',
        splitType: 'percentage',
        payerId: aliceId,
        participantIds: [aliceId, bobId],
      },
    });
    assert.equal(badRec.status, 400);

    // Recurring expense preserves shares splitType, per-member weights, and Jan 31 -> Feb 28 -> Mar 31 rollover
    const recShares = await apiReq(baseUrl, '/recurring-expenses', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'API Weighted Rent',
        amount: 1000,
        category: 'Rent',
        frequency: 'monthly',
        nextDueDate: '2026-01-31T00:00:00.000Z',
        splitType: 'shares',
        payerId: aliceId,
        participantIds: [aliceId, bobId],
        shares: [
          { userId: aliceId, shares: 3 },
          { userId: bobId, shares: 1 },
        ],
      },
    });
    assert.equal(recShares.status, 201);
    const recSharesTrig = await apiReq(baseUrl, `/recurring-expenses/${recShares.json.data.id}/trigger`, {
      method: 'POST',
      token: aliceToken,
    });
    assert.equal(recSharesTrig.status, 201);
    assert.equal(recSharesTrig.json.data.recurring.nextDueDate.split('T')[0], '2026-02-28');
    const recSharesTrig2 = await apiReq(baseUrl, `/recurring-expenses/${recShares.json.data.id}/trigger`, {
      method: 'POST',
      token: aliceToken,
    });
    assert.equal(recSharesTrig2.status, 201);
    assert.equal(recSharesTrig2.json.data.recurring.nextDueDate.split('T')[0], '2026-03-31');
    const aliceShareObj = recSharesTrig.json.data.expense.shares.find(
      (s) => s.userId.toString() === aliceId
    );
    const bobShareObj = recSharesTrig.json.data.expense.shares.find(
      (s) => s.userId.toString() === bobId
    );
    assert.equal(aliceShareObj.amount, 750);
    assert.equal(bobShareObj.amount, 250);

    // Clean up both weighted rent expenses before the leave/delete balance checks below
    await apiReq(baseUrl, `/expenses/${recSharesTrig.json.data.expense.id}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    await apiReq(baseUrl, `/expenses/${recSharesTrig2.json.data.expense.id}`, {
      method: 'DELETE',
      token: aliceToken,
    });

    // Chore edit + recurring round-robin rotation spawn on toggle
    const rotChore = await apiReq(baseUrl, '/chores', {
      method: 'POST',
      token: aliceToken,
      body: {
        label: 'Clean Kitchen',
        assigneeId: aliceId,
        section: 'today',
        dueDate: '2026-05-01',
        frequency: 'weekly',
        rotate: true,
        rotationPool: [aliceId, bobId, charlieId],
      },
    });
    assert.equal(rotChore.status, 201);
    const rotChoreEdit = await apiReq(baseUrl, `/chores/${rotChore.json.data.id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { label: 'Clean Kitchen Deep' },
    });
    assert.equal(rotChoreEdit.status, 200);
    assert.equal(rotChoreEdit.json.data.label, 'Clean Kitchen Deep');
    const rotChoreToggle = await apiReq(baseUrl, `/chores/${rotChore.json.data.id}/toggle`, {
      method: 'PATCH',
      token: aliceToken,
    });
    assert.equal(rotChoreToggle.status, 200);
    assert.equal(rotChoreToggle.json.data.done, true);
    const choresList = await apiReq(baseUrl, '/chores', { token: aliceToken });
    const nextChore = choresList.json.data.find(
      (c) => c.label === 'Clean Kitchen Deep' && c.done === false
    );
    assert.ok(nextChore, 'Completing a rotating recurring chore must spawn the next instance');
    assert.equal(nextChore.assigneeId.toString(), bobId);
    assert.equal(nextChore.dueDate, '2026-05-08');

    // Announcements: Pin, Poll Vote, & Delete
    const annCreate = await apiReq(baseUrl, '/announcements', {
      method: 'POST',
      token: aliceToken,
      body: {
        text: 'Sunday cook menu poll',
        pinned: true,
        poll: { question: 'Dinner choice?', options: ['Paneer', 'Chole'] },
      },
    });
    assert.equal(annCreate.status, 201);
    assert.equal(annCreate.json.data.pinned, true);
    assert.equal(annCreate.json.data.poll.options.length, 2);
    const annId = annCreate.json.data.id;
    const optId = annCreate.json.data.poll.options[0].id;

    const bobVote = await apiReq(baseUrl, `/announcements/${annId}/vote`, {
      method: 'POST',
      token: bobToken,
      body: { optionId: optId },
    });
    assert.equal(bobVote.status, 200);
    assert.equal(bobVote.json.data.poll.options[0].votes.length, 1);

    const unpinRes = await apiReq(baseUrl, `/announcements/${annId}/pin`, {
      method: 'PATCH',
      token: aliceToken,
    });
    assert.equal(unpinRes.status, 200);
    assert.equal(unpinRes.json.data.pinned, false);

    const charlieDelAnn = await apiReq(baseUrl, `/announcements/${annId}`, {
      method: 'DELETE',
      token: charlieToken,
    });
    assert.equal(charlieDelAnn.status, 403);

    const aliceDelAnn = await apiReq(baseUrl, `/announcements/${annId}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    assert.equal(aliceDelAnn.status, 200);

    // Meals: Slot RSVP + Menu + Summary + Proportional Plate Split Expense
    const aliceMeal = await apiReq(baseUrl, '/meals/slot', {
      method: 'PUT',
      token: aliceToken,
      body: { date: '2026-05-10', mealType: 'dinner', status: 'in', guestCount: 1 },
    });
    assert.equal(aliceMeal.status, 200);
    const bobMeal = await apiReq(baseUrl, '/meals/slot', {
      method: 'PUT',
      token: bobToken,
      body: { date: '2026-05-10', mealType: 'dinner', status: 'in', guestCount: 0 },
    });
    assert.equal(bobMeal.status, 200);
    const menuRes = await apiReq(baseUrl, '/meals/menu', {
      method: 'PATCH',
      token: aliceToken,
      body: { date: '2026-05-10', mealType: 'dinner', menu: 'Dal Tadka & Rice', cookNote: 'Low oil' },
    });
    assert.equal(menuRes.status, 200);
    assert.equal(menuRes.json.data.menu, 'Dal Tadka & Rice');

    const mealSummaryRes = await apiReq(baseUrl, '/meals/summary?from=2026-05-10&to=2026-05-10', {
      token: aliceToken,
    });
    assert.equal(mealSummaryRes.status, 200);
    assert.equal(mealSummaryRes.json.data.totalPlates, 3);

    const mealSplitRes = await apiReq(baseUrl, '/meals/split-expense', {
      method: 'POST',
      token: aliceToken,
      body: {
        amount: 300,
        title: 'Cook Bill May 10',
        payerId: aliceId,
        from: '2026-05-10',
        to: '2026-05-10',
      },
    });
    assert.equal(mealSplitRes.status, 201);
    const mealAliceShare = mealSplitRes.json.data.expense.shares.find(
      (s) => s.userId.toString() === aliceId
    );
    const mealBobShare = mealSplitRes.json.data.expense.shares.find(
      (s) => s.userId.toString() === bobId
    );
    assert.equal(mealAliceShare.amount, 200);
    assert.equal(mealBobShare.amount, 100);

    // Member Role Management & Zero-Admin Guard
    const selfDemote = await apiReq(baseUrl, `/households/${houseId}/members/${aliceId}/role`, {
      method: 'PATCH',
      token: aliceToken,
      body: { role: 'Member' },
    });
    assert.equal(selfDemote.status, 400);

    const promoteBob = await apiReq(baseUrl, `/households/${houseId}/members/${bobId}/role`, {
      method: 'PATCH',
      token: aliceToken,
      body: { role: 'Admin' },
    });
    assert.equal(promoteBob.status, 200);

    const demoteBob = await apiReq(baseUrl, `/households/${houseId}/members/${bobId}/role`, {
      method: 'PATCH',
      token: aliceToken,
      body: { role: 'Member' },
    });
    assert.equal(demoteBob.status, 200);

    // Web Push VAPID public key + Profile upiId / notification preferences
    const vapidRes = await apiReq(baseUrl, '/notifications/vapid-public-key', { token: aliceToken });
    assert.equal(vapidRes.status, 200);
    assert.ok(vapidRes.json.data.publicKey && typeof vapidRes.json.data.publicKey === 'string');

    const profileUpd = await apiReq(baseUrl, '/auth/profile', {
      method: 'PUT',
      token: aliceToken,
      body: { upiId: 'alice@okicici', notificationPreferences: { shopping: true, meal: false } },
    });
    assert.equal(profileUpd.status, 200);
    assert.equal(profileUpd.json.data.upiId, 'alice@okicici');
    assert.equal(profileUpd.json.data.notificationPreferences.meal, false);

    // Clean up recurring and meal-split test expenses so balances return to 0 for leave/delete tests
    await apiReq(baseUrl, `/expenses/${recTrigger.json.data.expense.id}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    await apiReq(baseUrl, `/expenses/${mealSplitRes.json.data.expense.id}`, {
      method: 'DELETE',
      token: aliceToken,
    });

    // 9. Self-Leave Household & Admin Succession (now that balances are settled to 0)
    // Alice (the sole Admin) leaves -> Bob or Charlie must automatically be promoted to Admin
    const aliceLeave = await apiReq(baseUrl, `/households/${houseId}/members/${aliceId}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    assert.equal(aliceLeave.status, 200);

    const remainingMembers = await User.find({ _id: { $in: [bobId, charlieId] } });
    assert.ok(remainingMembers.some((m) => m.role === 'Admin'), 'A remaining member must be promoted to Admin');

    // Bob soft-deletes his account (balance is 0) -> name must be preserved in expense history, login blocked
    const bobDeleteAcc = await apiReq(baseUrl, '/auth/account', {
      method: 'DELETE',
      token: bobToken,
      body: { password: 'Password123' },
    });
    assert.equal(bobDeleteAcc.status, 200);

    const bobDoc = await User.findById(bobId);
    assert.ok(bobDoc, 'Soft-deleted user document must remain in DB');
    assert.equal(bobDoc.isDeleted, true);
    assert.equal(bobDoc.name, 'Bob Member');
    assert.match(bobDoc.email, /@deleted\.dwellio\.local$/);

    const bobLoginAfterDelete = await apiReq(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'bob@api-test.dwellio.dev', password: 'Password123' },
    });
    assert.equal(bobLoginAfterDelete.status, 401);

    const bobMeAfterDelete = await apiReq(baseUrl, '/auth/me', { token: bobToken });
    assert.equal(bobMeAfterDelete.status, 401);

    // Expenses paid by Bob must still display "Bob Member", never "Unknown"
    const charlieExpenses = await apiReq(baseUrl, '/expenses', { token: charlieToken });
    const bobWifi = charlieExpenses.json.data.find((e) => e.title === 'API Wi-Fi');
    assert.ok(bobWifi);
    assert.equal(bobWifi.payer, 'Bob Member');

    // Explicitly delete soft-deleted test user doc during cleanup
    await User.deleteOne({ _id: bobId });
  } finally {
    await cleanupTestData();
    io?.close();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
