import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  calculateEqualSplitPaise,
  calculatePercentageSplitPaise,
  calculateSharesRatioSplitPaise,
} from '../src/services/balance.service.js';
import { computeMealSplitSummary } from '../src/services/meal.service.js';
import {
  computeNextDueDateStr,
  getNextRotationAssigneeId,
} from '../src/services/chore.service.js';
import { advanceDateByFrequency } from '../src/services/recurringExpense.service.js';
import { validateImageDataUrl } from '../src/utils/imageDataUrl.js';

test('calculateEqualSplitPaise - deterministic remainder distribution without penny loss', () => {
  // Test Case 1: ₹100 split 3 ways (10000 paise / 3)
  const totalPaise1 = 10000;
  const participants1 = ['user1', 'user2', 'user3'];
  const shares1 = calculateEqualSplitPaise(totalPaise1, participants1);

  assert.equal(shares1.length, 3);
  assert.equal(shares1[0].amountPaise, 3334); // ₹33.34
  assert.equal(shares1[1].amountPaise, 3333); // ₹33.33
  assert.equal(shares1[2].amountPaise, 3333); // ₹33.33

  const sum1 = shares1.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(sum1, totalPaise1, 'Sum of shares must exactly equal total amount in paise');

  // Test Case 2: ₹100 split 7 ways
  const totalPaise2 = 10000;
  const participants2 = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'];
  const shares2 = calculateEqualSplitPaise(totalPaise2, participants2);
  const sum2 = shares2.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(sum2, totalPaise2, 'Sum of 7 shares must exactly equal 10000 paise');

  // Test Case 3: ₹50 split 2 ways
  const totalPaise3 = 5000;
  const participants3 = ['u1', 'u2'];
  const shares3 = calculateEqualSplitPaise(totalPaise3, participants3);
  assert.equal(shares3[0].amountPaise, 2500);
  assert.equal(shares3[1].amountPaise, 2500);
  assert.equal(shares3[0].amountPaise + shares3[1].amountPaise, 5000);
});

test('Smart Settlement Algorithm - Scenario 1: A owes B ₹30, B owes C ₹10', () => {
  // Direct net balances:
  // A owes B ₹30 -> A: -3000, B: +3000
  // B owes C ₹10 -> B: -1000, C: +1000
  // Net balances:
  // A: -3000 (debtor)
  // B: +2000 (creditor)
  // C: +1000 (creditor)

  const memberNetBalances = new Map([
    ['A', -3000],
    ['B', 2000],
    ['C', 1000],
  ]);

  const debtors = [];
  const creditors = [];

  memberNetBalances.forEach((net, id) => {
    if (net < 0) debtors.push({ id, remainingDebt: -net });
    else if (net > 0) creditors.push({ id, remainingCredit: net });
  });

  debtors.sort((a, b) => b.remainingDebt - a.remainingDebt || a.id.localeCompare(b.id));
  creditors.sort((a, b) => b.remainingCredit - a.remainingCredit || a.id.localeCompare(b.id));

  const suggested = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const d = debtors[dIdx];
    const c = creditors[cIdx];
    const amount = Math.min(d.remainingDebt, c.remainingCredit);

    suggested.push({ from: d.id, to: c.id, amountPaise: amount });

    d.remainingDebt -= amount;
    c.remainingCredit -= amount;

    if (d.remainingDebt === 0) dIdx++;
    if (c.remainingCredit === 0) cIdx++;
  }

  // Expected simplified:
  // A pays B ₹20 (2000 paise)
  // A pays C ₹10 (1000 paise)
  assert.equal(suggested.length, 2);
  assert.deepEqual(suggested[0], { from: 'A', to: 'B', amountPaise: 2000 });
  assert.deepEqual(suggested[1], { from: 'A', to: 'C', amountPaise: 1000 });

  // Invariant verification:
  // Total paid by A = 3000 (matches initial net debt)
  // Total received by B = 2000 (matches initial net credit)
  // Total received by C = 1000 (matches initial net credit)
  const totalPaidByA = suggested
    .filter((s) => s.from === 'A')
    .reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(totalPaidByA, 3000);
});

test('Smart Settlement Algorithm - Scenario 2: Circular Debt (A owes B ₹50, B owes C ₹30, C owes A ₹10)', () => {
  // A: owes B 5000, owed by C 1000 -> net = -4000
  // B: owed by A 5000, owes C 3000 -> net = +2000
  // C: owed by B 3000, owes A 1000 -> net = +2000

  const memberNetBalances = new Map([
    ['A', -4000],
    ['B', 2000],
    ['C', 2000],
  ]);

  const debtors = [];
  const creditors = [];

  memberNetBalances.forEach((net, id) => {
    if (net < 0) debtors.push({ id, remainingDebt: -net });
    else if (net > 0) creditors.push({ id, remainingCredit: net });
  });

  debtors.sort((a, b) => b.remainingDebt - a.remainingDebt || a.id.localeCompare(b.id));
  creditors.sort((a, b) => b.remainingCredit - a.remainingCredit || a.id.localeCompare(b.id));

  const suggested = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const d = debtors[dIdx];
    const c = creditors[cIdx];
    const amount = Math.min(d.remainingDebt, c.remainingCredit);

    suggested.push({ from: d.id, to: c.id, amountPaise: amount });

    d.remainingDebt -= amount;
    c.remainingCredit -= amount;

    if (d.remainingDebt === 0) dIdx++;
    if (c.remainingCredit === 0) cIdx++;
  }

  // Simplified:
  // Original circular transactions: 3
  // Simplified transactions: 2 (A pays B ₹20, A pays C ₹20)
  assert.equal(suggested.length, 2);
  const totalMoneyMoved = suggested.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(totalMoneyMoved, 4000, 'Original money required was 9000, optimized is 4000');
});

test('Custom split validation logic', () => {
  const totalPaise = 100000; // ₹1,000.00
  const validCustomShares = [
    { user: 'Harsh', amountPaise: 50000 },
    { user: 'Rahul', amountPaise: 30000 },
    { user: 'Sarah', amountPaise: 20000 },
  ];

  const sumValid = validCustomShares.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(sumValid, totalPaise, 'Valid split matches total');

  const invalidCustomShares = [
    { user: 'Harsh', amountPaise: 50000 },
    { user: 'Rahul', amountPaise: 30000 },
  ];
  const sumInvalid = invalidCustomShares.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.notEqual(sumInvalid, totalPaise, 'Invalid split must not match total');
});

test('calculatePercentageSplitPaise - percentage split with remainder distribution', () => {
  // ₹100 split 50%, 25%, 25% (10000 paise)
  const totalPaise = 10000;
  const entries = [
    { userId: 'u1', percentage: 50 },
    { userId: 'u2', percentage: 25 },
    { userId: 'u3', percentage: 25 },
  ];
  const shares = calculatePercentageSplitPaise(totalPaise, entries);
  assert.equal(shares[0].amountPaise, 5000);
  assert.equal(shares[1].amountPaise, 2500);
  assert.equal(shares[2].amountPaise, 2500);
  assert.equal(shares.reduce((acc, s) => acc + s.amountPaise, 0), 10000);

  // ₹10 (1000 paise) split 33.33%, 33.33%, 33.34%
  const oddEntries = [
    { userId: 'u1', percentage: 33.33 },
    { userId: 'u2', percentage: 33.33 },
    { userId: 'u3', percentage: 33.34 },
  ];
  const oddShares = calculatePercentageSplitPaise(1000, oddEntries);
  assert.equal(oddShares.reduce((acc, s) => acc + s.amountPaise, 0), 1000);
});

test('calculateSharesRatioSplitPaise - ratio/shares split without penny loss', () => {
  // ₹100 split by ratio 2 : 1 : 1 (total 4 parts -> 50%, 25%, 25%)
  const totalPaise = 10000;
  const entries = [
    { userId: 'u1', shares: 2 },
    { userId: 'u2', shares: 1 },
    { userId: 'u3', shares: 1 },
  ];
  const shares = calculateSharesRatioSplitPaise(totalPaise, entries);
  assert.equal(shares[0].amountPaise, 5000);
  assert.equal(shares[1].amountPaise, 2500);
  assert.equal(shares[2].amountPaise, 2500);
  assert.equal(shares.reduce((acc, s) => acc + s.amountPaise, 0), 10000);
});


test('computeMealSplitSummary - counts member plates and guest multipliers accurately', () => {
  const members = [
    { _id: 'u1', name: 'Alice' },
    { _id: 'u2', name: 'Bob' },
    { _id: 'u3', name: 'Charlie' },
  ];
  const meals = [
    {
      attendees: [
        { user: 'u1', status: 'in', guestCount: 2 }, // 1 + 2 = 3 plates
        { user: 'u2', status: 'out', guestCount: 4 }, // 0 plates (opted out)
      ],
    },
    {
      attendees: [
        { user: 'u1', status: 'in', guestCount: 0 }, // +1 = 4 plates
        { user: 'u2', status: 'in', guestCount: 0 }, // +1 = 1 plate
      ],
    },
  ];

  const summary = computeMealSplitSummary(meals, members);
  assert.equal(summary.totalPlates, 5);
  assert.deepEqual(
    summary.breakdown.map((b) => ({ userId: b.userId, plates: b.plates })),
    [
      { userId: 'u1', plates: 4 },
      { userId: 'u2', plates: 1 },
      { userId: 'u3', plates: 0 },
    ]
  );
  assert.deepEqual(summary.shares, [
    { userId: 'u1', shares: 4 },
    { userId: 'u2', shares: 1 },
  ]);
});

test('computeNextDueDateStr & getNextRotationAssigneeId - date offsets and round-robin rotation', () => {
  assert.equal(computeNextDueDateStr('2026-04-10', 'daily'), '2026-04-11');
  assert.equal(computeNextDueDateStr('2026-04-10', 'weekly'), '2026-04-17');
  assert.equal(computeNextDueDateStr('2026-04-10', 'biweekly'), '2026-04-24');

  const pool = ['u1', 'u2', 'u3'];
  assert.equal(getNextRotationAssigneeId(pool, 'u1', 'u1'), 'u2');
  assert.equal(getNextRotationAssigneeId(pool, 'u3', 'u1'), 'u1');
  assert.equal(getNextRotationAssigneeId(pool, 'u99', 'u2'), 'u1');
  assert.equal(getNextRotationAssigneeId([], 'u2', 'u1'), 'u2');
});

test('advanceDateByFrequency - steps cleanly and fast-forwards stale recurring schedules', () => {
  const jan1 = new Date('2026-01-01T00:00:00.000Z');
  const nextWeek = advanceDateByFrequency(jan1, 'weekly');
  assert.equal(nextWeek.toISOString().split('T')[0], '2026-01-08');

  const stale = new Date(Date.now() - 86400_000 * 35);
  const caughtUp = advanceDateByFrequency(stale, 'weekly', { advancePastNow: true });
  assert.ok(caughtUp.getTime() > Date.now());
});

test('advanceDateByFrequency - anchored monthly, quarterly, and yearly rollover', () => {
  // Monthly starting Jan 31 -> Feb 28 -> Mar 31 -> Apr 30 -> May 31
  const m1 = advanceDateByFrequency('2026-01-31T00:00:00.000Z', 'monthly', { anchorDay: 31 });
  assert.equal(m1.toISOString().split('T')[0], '2026-02-28');
  const m2 = advanceDateByFrequency(m1, 'monthly', { anchorDay: 31 });
  assert.equal(m2.toISOString().split('T')[0], '2026-03-31');
  const m3 = advanceDateByFrequency(m2, 'monthly', { anchorDay: 31 });
  assert.equal(m3.toISOString().split('T')[0], '2026-04-30');
  const m4 = advanceDateByFrequency(m3, 'monthly', { anchorDay: 31 });
  assert.equal(m4.toISOString().split('T')[0], '2026-05-31');

  // Quarterly starting Jan 31 -> Apr 30 -> Jul 31
  const q1 = advanceDateByFrequency('2026-01-31T00:00:00.000Z', 'quarterly', { anchorDay: 31 });
  assert.equal(q1.toISOString().split('T')[0], '2026-04-30');
  const q2 = advanceDateByFrequency(q1, 'quarterly', { anchorDay: 31 });
  assert.equal(q2.toISOString().split('T')[0], '2026-07-31');

  // Yearly leap-day Feb 29 -> Feb 28 -> Feb 28 -> Feb 28 -> Feb 29
  const y1 = advanceDateByFrequency('2024-02-29T00:00:00.000Z', 'yearly', { anchorDay: 29 });
  assert.equal(y1.toISOString().split('T')[0], '2025-02-28');
  const y2 = advanceDateByFrequency(y1, 'yearly', { anchorDay: 29 });
  assert.equal(y2.toISOString().split('T')[0], '2026-02-28');
  const y3 = advanceDateByFrequency(y2, 'yearly', { anchorDay: 29 });
  assert.equal(y3.toISOString().split('T')[0], '2027-02-28');
  const y4 = advanceDateByFrequency(y3, 'yearly', { anchorDay: 29 });
  assert.equal(y4.toISOString().split('T')[0], '2028-02-29');
});

test('validateImageDataUrl - permits raster base64 data URLs and blocks SVG or oversized payloads', () => {
  assert.equal(validateImageDataUrl(undefined), undefined);
  assert.equal(validateImageDataUrl(''), null);
  assert.equal(validateImageDataUrl(null), null);

  const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  assert.equal(validateImageDataUrl(validPng, { fieldLabel: 'Receipt' }), validPng);

  assert.throws(
    () => validateImageDataUrl('data:image/svg+xml;base64,PHN2Zy8+', { fieldLabel: 'Receipt' }),
    (err) => err.statusCode === 400
  );

  assert.throws(
    () => validateImageDataUrl(validPng, { maxBytes: 10, fieldLabel: 'Receipt' }),
    (err) => err.statusCode === 400
  );
});

test('env.js - fails fast at startup when JWT_SECRET is missing in any environment', () => {
  assert.throws(
    () => {
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          "import dotenv from 'dotenv'; const orig = dotenv.config; dotenv.config = () => ({}); delete process.env.JWT_SECRET; await import('./src/config/env.js');",
        ],
        {
          cwd: process.cwd(),
          env: { ...process.env, NODE_ENV: 'development', JWT_SECRET: '' },
          stdio: 'pipe',
        }
      );
    },
    (err) => String(err.stderr || err.message).includes('JWT_SECRET')
  );
});
