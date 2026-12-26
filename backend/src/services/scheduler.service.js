import { processDueRecurringExpenses } from './recurringExpense.service.js';
import { processBillDueReminders } from './bill.service.js';

const SCHEDULER_INTERVAL_MS = 15 * 60 * 1000;
let intervalHandle = null;

/**
 * Run recurring expense triggers and bill reminder checks once safely.
 */
export async function runSchedulerTick(emitSocket = null) {
  try {
    const [triggeredCount, remindedCount] = await Promise.all([
      processDueRecurringExpenses(emitSocket),
      processBillDueReminders(emitSocket),
    ]);
    if (triggeredCount > 0 || remindedCount > 0) {
      console.log(
        `[Dwellio Scheduler] Triggered ${triggeredCount} recurring expense(s), sent ${remindedCount} bill reminder(s)`
      );
    }
  } catch (err) {
    console.warn('[Dwellio Scheduler] Tick failed:', err.message);
  }
}

/**
 * Start periodic background tasks for automated recurring expenses & bill due reminders.
 */
export function startScheduler(emitSocket = null) {
  if (process.env.NODE_ENV === 'test' || intervalHandle) return;

  // Run initial catch-up shortly after boot
  const bootTimer = setTimeout(() => {
    runSchedulerTick(emitSocket);
  }, 5000);
  if (bootTimer.unref) bootTimer.unref();

  intervalHandle = setInterval(() => {
    runSchedulerTick(emitSocket);
  }, SCHEDULER_INTERVAL_MS);
  if (intervalHandle.unref) intervalHandle.unref();
}
