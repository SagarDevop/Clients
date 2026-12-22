import cron from 'node-cron';
import { reconcileCurrentMonthSubscriptions } from './subscriptionService.js';

let scheduledTask = null;

/**
 * Runs at 00:05 IST on the 1st of every month (and once on startup)
 * to ensure every active client has a fresh monthly subscription.
 */
export function startMonthlySubscriptionScheduler() {
  if (scheduledTask) return scheduledTask;

  // Run reconciliation on server boot (idempotent)
  reconcileCurrentMonthSubscriptions().catch((err) => {
    console.error('[Scheduler] Initial monthly reconciliation failed:', err.message);
  });

  scheduledTask = cron.schedule(
    '5 0 1 * *',
    async () => {
      try {
        const result = await reconcileCurrentMonthSubscriptions();
        console.log('[Scheduler] Monthly subscription reconciliation:', result);
      } catch (err) {
        console.error('[Scheduler] Monthly reconciliation error:', err.message);
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  return scheduledTask;
}
