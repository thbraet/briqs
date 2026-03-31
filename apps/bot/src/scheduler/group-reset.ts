import cron from 'node-cron';
import { runDailyReset } from '@briqs/services';

// Map of active cron tasks keyed by groupId
const tasks = new Map<string, cron.ScheduledTask>();

/**
 * Schedule a daily reset cron job for a single group.
 * Fires at 00:00 in the group's IANA timezone (per D-01).
 * Each group resets independently (per D-02).
 */
export function scheduleGroupReset(group: { id: string; timezone: string }): void {
  // Remove existing job if re-registering
  removeGroupSchedule(group.id);

  const task = cron.schedule(
    '0 0 * * *', // midnight
    async () => {
      try {
        console.log(`[scheduler] Running daily reset for group ${group.id} (tz: ${group.timezone})`);
        await runDailyReset(group.id);
        console.log(`[scheduler] Daily reset complete for group ${group.id}`);
      } catch (err) {
        console.error(`[scheduler] Daily reset failed for group ${group.id}:`, err);
        // Do NOT rethrow — cron job must not crash the process
      }
    },
    {
      timezone: group.timezone,
      scheduled: true,
    },
  );

  tasks.set(group.id, task);
}

/**
 * Remove a group's scheduled reset job.
 * Used when a group is deactivated or deleted.
 */
export function removeGroupSchedule(groupId: string): void {
  const existing = tasks.get(groupId);
  if (existing) {
    existing.stop();
    tasks.delete(groupId);
  }
}

/**
 * Get count of currently scheduled jobs (for testing/monitoring).
 */
export function getScheduledJobCount(): number {
  return tasks.size;
}

/**
 * Stop all scheduled jobs (for graceful shutdown).
 */
export function stopAllJobs(): void {
  for (const [, task] of tasks) {
    task.stop();
  }
  tasks.clear();
}
