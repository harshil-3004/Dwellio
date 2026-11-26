import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import Expense from '../src/models/Expense.js';
import Settlement from '../src/models/Settlement.js';
import { addExpense, getExpenses, deleteExpense } from '../src/services/expense.service.js';
import { recordSettlement, getSettlements } from '../src/services/settlement.service.js';
import { calculateHouseholdBalances, calculateSmartSettlementPlan } from '../src/services/balance.service.js';

test('Integration Test: Complete Household Ledger, Balances, Partial Settlements, and Caps', async (t) => {
  try {
    const TEST_URI = 'mongodb://127.0.0.1:27017/dwellio_test';
    await mongoose.connect(TEST_URI);

  // Clean test collections
  await Promise.all([
    User.deleteMany({ email: /@dwellio-test\.com$/ }),
    Household.deleteMany({ name: 'Ledger Test Flat' }),
    Expense.deleteMany({ title: /^Test / }),
    Settlement.deleteMany({ note: /^Test / }),
  ]);

  // Create test household
  const household = await Household.create({
    name: 'Ledger Test Flat',
    shortName: 'LT',
    smartSettlementEnabled: true,
  });

  // Create 3 test users
  const userA = await User.create({
    name: 'Alice',
    email: 'alice@dwellio-test.com',
    password: 'password123',
    household: household._id,
  });

  const userB = await User.create({
    name: 'Bob',
    email: 'bob@dwellio-test.com',
    password: 'password123',
    household: household._id,
  });

  const userC = await User.create({
    name: 'Charlie',
    email: 'charlie@dwellio-test.com',
    password: 'password123',
    household: household._id,
  });

  household.members = [userA._id, userB._id, userC._id];
  await household.save();

  // 1. Alice adds ₹600 expense split equally between Alice, Bob, Charlie (₹200 each)
  const exp1 = await addExpense({
    title: 'Test Groceries',
    amount: 600,
    payerId: userA._id,
    createdById: userA._id,
    splitType: 'equal',
    participantIds: [userA._id.toString(), userB._id.toString(), userC._id.toString()],
    householdId: household._id,
  });

  assert.equal(exp1.amount, 600);
  assert.equal(exp1.shares.length, 3);
  assert.equal(exp1.shares[0].amountPaise, 20000); // ₹200
  assert.equal(exp1.shares[1].amountPaise, 20000);
  assert.equal(exp1.shares[2].amountPaise, 20000);

  // Check balances for Alice
  const balancesAlice = await calculateHouseholdBalances(household._id, userA._id);
  assert.equal(balancesAlice.youOwe, 0);
  assert.equal(balancesAlice.owedToYou, 400); // Bob owes 200, Charlie owes 200
  assert.equal(balancesAlice.netBalance, 400);

  // Check balances for Bob
  const balancesBob = await calculateHouseholdBalances(household._id, userB._id);
  assert.equal(balancesBob.youOwe, 200); // Bob owes Alice 200
  assert.equal(balancesBob.owedToYou, 0);
  assert.equal(balancesBob.netBalance, -200);

  // 2. Bob adds ₹300 expense split equally between Alice, Bob, Charlie (₹100 each)
  await addExpense({
    title: 'Test Electricity',
    amount: 300,
    payerId: userB._id,
    createdById: userB._id,
    splitType: 'equal',
    participantIds: [userA._id.toString(), userB._id.toString(), userC._id.toString()],
    householdId: household._id,
  });

  // Net balances now:
  // Alice: owed 400 by others, owes 100 to Bob -> net = +300
  // Bob: owed 200 by others, owes 200 to Alice -> net = 0 (Bob owes Alice 100 net, Charlie owes Bob 100 net)
  // Charlie: owes 200 to Alice, owes 100 to Bob -> net = -300
  const balancesBobAfter = await calculateHouseholdBalances(household._id, userB._id);
  assert.equal(balancesBobAfter.youOwe, 100); // owes Alice 100
  assert.equal(balancesBobAfter.owedToYou, 100); // Charlie owes Bob 100
  assert.equal(balancesBobAfter.netBalance, 0);

  // 3. Test Partial Settlement: Bob pays Alice ₹60 via UPI
  const st1 = await recordSettlement({
    fromId: userB._id,
    toId: userA._id,
    amountPaise: 6000, // ₹60.00
    paymentMethod: 'UPI',
    note: 'Test partial settlement',
    householdId: household._id,
    createdById: userB._id,
  });

  assert.equal(st1.amount, 60);

  // After ₹60 payment, Bob owes Alice ₹40:
  const balancesBobAfterPartial = await calculateHouseholdBalances(household._id, userB._id);
  assert.equal(balancesBobAfterPartial.youOwe, 40);

  // 4. Test Over-Settlement Protection:
  // Bob attempting to settle ₹100 with Alice when he only owes ₹40 must be rejected
  await assert.rejects(
    async () => {
      await recordSettlement({
        fromId: userB._id,
        toId: userA._id,
        amountPaise: 10000, // ₹100
        paymentMethod: 'UPI',
        householdId: household._id,
        createdById: userB._id,
      });
    },
    {
      name: 'AppError',
      message: /cannot exceed outstanding debt/,
    }
  );

  // 5. Verify Original Expenses Remained Unchanged
  const allExpenses = await getExpenses(household._id);
  assert.equal(allExpenses.length, 2);
  const groceryExp = allExpenses.find((e) => e.title === 'Test Groceries');
  assert.equal(groceryExp.amount, 600); // Untouched!

  // 6. Test Smart Settlement Plan
  const plan = await calculateSmartSettlementPlan(household._id);
  assert.equal(plan.enabled, true);
  // Verify plan preserves exact net balances (Alice is owed 300 initial - 60 received = 240)
  const netAliceFromPlan = plan.transactions
    .filter((t) => t.to.id === userA._id.toString())
    .reduce((acc, t) => acc + t.amount, 0) -
    plan.transactions
      .filter((t) => t.from.id === userA._id.toString())
      .reduce((acc, t) => acc + t.amount, 0);
  assert.equal(netAliceFromPlan, 240);

  // Cleanup test documents
  await Promise.all([
    User.deleteMany({ email: /@dwellio-test\.com$/ }),
    Household.deleteMany({ name: 'Ledger Test Flat' }),
    Expense.deleteMany({ title: /^Test / }),
    Settlement.deleteMany({ note: /^Test / }),
  ]);
  } catch (err) {
    console.error('=== TEST FAILURE TRACE ===', err);
    throw err;
  } finally {
    await mongoose.disconnect();
  }
});
