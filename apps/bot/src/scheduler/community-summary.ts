import cron, { type ScheduledTask } from 'node-cron';
import { prisma } from '@briqs/db';
import type { App } from '@microsoft/teams.apps';

export type SummaryGroupData = {
  id: string;
  timezone: string;
  summaryTime: string | null;
  minSummaryThreshold: number;
  summaryChannelConversationId: string | null;
};

// Map of active summary cron tasks keyed by groupId
const summaryTasks = new Map<string, ScheduledTask>();

/**
 * Remove a group's summary schedule (stops and deletes the task).
 */
export function removeGroupSummarySchedule(groupId: string): void {
  const existing = summaryTasks.get(groupId);
  if (existing) {
    existing.stop();
    summaryTasks.delete(groupId);
  }
}

/**
 * Stop all summary cron jobs (for graceful shutdown).
 */
export function stopAllSummaryJobs(): void {
  for (const [, task] of summaryTasks) {
    task.stop();
  }
  summaryTasks.clear();
}

/**
 * Schedule a daily community summary for a single group.
 * Fires at summaryTime (HH:mm) in the group's IANA timezone.
 * Guards: no-op if summaryTime or summaryChannelConversationId are missing.
 */
export function scheduleGroupSummary(group: SummaryGroupData, app: App): void {
  if (!group.summaryTime || !group.summaryChannelConversationId) {
    return;
  }

  // Remove existing job if re-registering
  removeGroupSummarySchedule(group.id);

  const [hour, minute] = group.summaryTime.split(':');
  // Parse to integers to strip leading zeros (e.g. "00" → 0, "17" → 17)
  const cronExpression = `${parseInt(minute!, 10)} ${parseInt(hour!, 10)} * * *`;

  const task = cron.schedule(
    cronExpression,
    async () => {
      try {
        await postCommunitySummary(group, app);
      } catch (err) {
        console.error(`[community-summary] Error posting summary for group ${group.id}:`, err);
        // Never rethrow — cron job must not crash the process
      }
    },
    {
      timezone: group.timezone,
    },
  );

  summaryTasks.set(group.id, task);
}

/**
 * Strip member display names and @mention patterns from a reason string.
 */
function stripNames(reason: string, names: string[]): string {
  // Remove XML @mention patterns from Teams message content
  let stripped = reason.replace(/<at>[^<]*<\/at>/g, '').replace(/@\S+/g, '');

  // Case-insensitive removal of each member's display name
  for (const name of names) {
    if (!name) continue;
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    stripped = stripped.replace(new RegExp(escapedName, 'gi'), '');
  }

  return stripped.trim();
}

/**
 * Post a community summary to the group's configured channel.
 * Exported for testing.
 *
 * Guards:
 * - Double-post: if a SummaryLog exists within the last 23 hours, skip
 * - Threshold: if total briqs < minSummaryThreshold, skip
 */
export async function postCommunitySummary(group: SummaryGroupData, app: App): Promise<void> {
  // Double-post guard (Pitfall 7): check for recent summary in last 23 hours
  const recentSummary = await prisma.summaryLog.findFirst({
    where: {
      groupId: group.id,
      postedAt: { gte: new Date(Date.now() - 23 * 60 * 60 * 1000) },
    },
    orderBy: { postedAt: 'desc' },
  });
  if (recentSummary) return;

  // Query total briqs since last 24 hours (recentSummary is null here — we returned above if it was set)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const briqsAgg = await prisma.ledgerEntry.aggregate({
    where: {
      groupId: group.id,
      type: { in: ['give', 'praise'] },
      amount: { gt: 0 }, // Only credit entries (positive amounts = briqs received)
      createdAt: { gt: since },
    },
    _sum: { amount: true },
  });
  const totalBriqs = briqsAgg._sum.amount ?? 0;

  // Threshold guard (COMM-04, D-13)
  if (totalBriqs < group.minSummaryThreshold) return;

  // Collect reasons and anonymise (D-12, COMM-02)
  const entries = await prisma.ledgerEntry.findMany({
    where: {
      groupId: group.id,
      type: { in: ['give', 'praise'] },
      amount: { gt: 0 },
      createdAt: { gt: since },
      reason: { not: null },
    },
    select: { reason: true },
  });

  // Get all member display names for name stripping
  const members = await prisma.groupMembership.findMany({
    where: { groupId: group.id },
    include: { user: { select: { displayName: true } } },
  });
  const memberNames = members.map((m: { user: { displayName: string } }) => m.user.displayName).filter(Boolean);

  // Anonymise reasons: strip member names, trim to 50 chars, filter empties
  const anonymisedReasons = entries
    .map((e: { reason: string | null }) => e.reason!)
    .map((reason: string) => stripNames(reason, memberNames))
    .filter((reason: string) => reason.trim().length > 0)
    .map((reason: string) => (reason.length > 50 ? reason.slice(0, 50) + '...' : reason));

  // Deduplicate reasons
  const uniqueReasons = [...new Set(anonymisedReasons)];

  // Compose summary text per UI-SPEC template
  let text = `Today, ${totalBriqs} briqs were shared across the team.`;
  if (uniqueReasons.length > 0) {
    text += ` Reasons included: ${uniqueReasons.join(', ')}.`;
  }
  text += '\n\nKeep it going!';

  // Post to channel
  await app.send(group.summaryChannelConversationId!, { type: 'message', text });

  // Record in SummaryLog
  await prisma.summaryLog.create({
    data: { groupId: group.id, totalBriqs },
  });
}

/**
 * Initialize summary schedulers for all active groups with summaryTime configured.
 * Called at bot startup from initScheduler.
 */
export async function startAllSummarySchedulers(app: App): Promise<void> {
  const groups = await prisma.group.findMany({
    where: {
      active: true,
      summaryTime: { not: null },
      summaryChannelConversationId: { not: null },
    },
    select: {
      id: true,
      timezone: true,
      summaryTime: true,
      minSummaryThreshold: true,
      summaryChannelConversationId: true,
    },
  });

  for (const group of groups) {
    scheduleGroupSummary(group as SummaryGroupData, app);
  }

  console.log(`[community-summary] Initialized ${groups.length} summary scheduler(s)`);
}
