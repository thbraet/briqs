import { prisma } from '@briqs/db';
import type { App } from '@microsoft/teams.apps';
import { scheduleGroupReset } from './group-reset';
import { startSettlementPoller } from './praise-settlement';
import { startAllSummarySchedulers } from './community-summary';

export { scheduleGroupReset, removeGroupSchedule, getScheduledJobCount, stopAllJobs } from './group-reset';
export { startSettlementPoller } from './praise-settlement';
export { scheduleGroupSummary, startAllSummarySchedulers, stopAllSummaryJobs } from './community-summary';

/**
 * Initialize the scheduler: load all active groups from DB and register cron jobs.
 * Called once at bot startup from index.ts.
 *
 * Per Pitfall 3 from research: new groups created at runtime must call
 * scheduleGroupReset() directly — this function only handles startup.
 */
export async function initScheduler(app: App): Promise<void> {
  const MAX_RETRIES = 5;
  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      const groups = await prisma.group.findMany({
        where: { active: true },
        select: { id: true, timezone: true },
      });

      for (const group of groups) {
        scheduleGroupReset(group);
      }

      console.log(`[scheduler] Initialized ${groups.length} group reset jobs`);

      // Start praise settlement poller (runs every minute globally)
      startSettlementPoller(app);
      console.log('[scheduler] Settlement poller started');

      // Start community summary schedulers for all groups with configured summary time
      await startAllSummarySchedulers(app);
      console.log('[scheduler] Community summary schedulers started');

      return;
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES) {
        console.error(`[scheduler] Failed to initialize after ${MAX_RETRIES} attempts:`, err);
        throw err;
      }
      const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
      console.warn(`[scheduler] DB unavailable, retrying in ${delay}ms (attempt ${attempt}/${MAX_RETRIES})`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

