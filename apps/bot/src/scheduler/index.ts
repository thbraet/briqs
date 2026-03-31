import { prisma } from '@briqs/db';
import { scheduleGroupReset } from './group-reset';

export { scheduleGroupReset, removeGroupSchedule, getScheduledJobCount, stopAllJobs } from './group-reset';

/**
 * Initialize the scheduler: load all active groups from DB and register cron jobs.
 * Called once at bot startup from index.ts.
 *
 * Per Pitfall 3 from research: new groups created at runtime must call
 * scheduleGroupReset() directly — this function only handles startup.
 */
export async function initScheduler(): Promise<void> {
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
