/**
 * Idempotent Phase 1 migration script.
 * Backfills:
 *  - User.tokenVersion (0) & User.isDeleted (false)
 *  - RecurringExpense.anchorDay (from nextDueDate UTC day-of-month)
 *  - Bill.anchorDay (from dueDate UTC day-of-month)
 *
 * Usage:
 *   node scripts/migrate-phase1.js
 *   node scripts/migrate-phase1.js --dry-run
 */
import mongoose from 'mongoose';
import env from '../src/config/env.js';
import User from '../src/models/User.js';
import RecurringExpense from '../src/models/RecurringExpense.js';
import Bill from '../src/models/Bill.js';

const dryRun = process.argv.includes('--dry-run');

async function run() {
  await mongoose.connect(env.MONGODB_URI);
  console.log(`[migrate-phase1] Connected (${dryRun ? 'DRY RUN' : 'LIVE'})`);

  const usersMissingFields = await User.find({
    $or: [
      { tokenVersion: { $exists: false } },
      { isDeleted: { $exists: false } },
    ],
  }).select('_id tokenVersion isDeleted');

  console.log(`[migrate-phase1] Users to backfill: ${usersMissingFields.length}`);
  if (!dryRun && usersMissingFields.length > 0) {
    for (const u of usersMissingFields) {
      const patch = {};
      if (u.tokenVersion === undefined) patch.tokenVersion = 0;
      if (u.isDeleted === undefined) patch.isDeleted = false;
      await User.updateOne({ _id: u._id }, { $set: patch });
    }
  }

  const recurringMissingAnchor = await RecurringExpense.find({
    $or: [{ anchorDay: { $exists: false } }, { anchorDay: null }],
    nextDueDate: { $ne: null },
  }).select('_id nextDueDate');

  console.log(`[migrate-phase1] RecurringExpenses to backfill anchorDay: ${recurringMissingAnchor.length}`);
  if (!dryRun && recurringMissingAnchor.length > 0) {
    for (const rec of recurringMissingAnchor) {
      const d = new Date(rec.nextDueDate);
      if (!isNaN(d.getTime())) {
        await RecurringExpense.updateOne({ _id: rec._id }, { $set: { anchorDay: d.getUTCDate() } });
      }
    }
  }

  const billsMissingAnchor = await Bill.find({
    $or: [{ anchorDay: { $exists: false } }, { anchorDay: null }],
    dueDate: { $ne: null },
  }).select('_id dueDate');

  console.log(`[migrate-phase1] Bills to backfill anchorDay: ${billsMissingAnchor.length}`);
  if (!dryRun && billsMissingAnchor.length > 0) {
    for (const b of billsMissingAnchor) {
      const d = new Date(b.dueDate);
      if (!isNaN(d.getTime())) {
        await Bill.updateOne({ _id: b._id }, { $set: { anchorDay: d.getUTCDate() } });
      }
    }
  }

  console.log('[migrate-phase1] Done.');
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[migrate-phase1] Failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
