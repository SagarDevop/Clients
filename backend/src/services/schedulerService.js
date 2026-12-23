import cron from 'node-cron';
import { reconcileCurrentMonthSubscriptions } from './subscriptionService.js';
import { broadcastPortalEvent } from './wsService.js';
import { getCurrentISTDateParts } from '../utils/dateUtils.js';

let scheduledTask = null;
let midnightTask = null;

/**
 * Runs at 00:05 IST on the 1st of every month (and once on startup)
 * to ensure every active client has a fresh monthly subscription.
 * Also runs daily at 00:00 IST to notify connected Admin dashboards of the new day.
 */
export function startMonthlySubscriptionScheduler() {
  if (!scheduledTask) {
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
  }

  if (!midnightTask) {
    midnightTask = cron.schedule(
      '0 0 * * *',
      () => {
        const ist = getCurrentISTDateParts();
        broadcastPortalEvent({
          clientId: null,
          event: 'planner:rollover',
          adminPayload: { ist },
          clientPayload: null,
        });
      },
      { timezone: 'Asia/Kolkata' }
    );
  }

  return scheduledTask;
}
