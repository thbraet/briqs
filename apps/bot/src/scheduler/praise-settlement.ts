import cron, { type ScheduledTask } from 'node-cron';
import { prisma } from '@briqs/db';
import type { App } from '@microsoft/teams.apps';
import { sendDm } from '../notifications/dm';

// Settlement poller cron task (single global task, not per-group)
let settlementTask: ScheduledTask | null = null;

/**
 * Start the praise settlement poller.
 * Runs every minute, queries for expired unsettled praises,
 * sends recipient DMs, and marks them settled.
 */
export function startSettlementPoller(app: App): void {
  if (settlementTask) {
    settlementTask.stop();
  }

  settlementTask = cron.schedule('* * * * *', async () => {
    try {
      const count = await settleExpiredPraises(app);
      if (count > 0) {
        console.log(`[settlement] Settled ${count} praise(s)`);
      }
    } catch (err) {
      console.error('[settlement] Error:', err);
      // Never rethrow — cron job must not crash the process
    }
  });
}

/**
 * Stop the settlement poller (for graceful shutdown / testing).
 */
export function stopSettlementPoller(): void {
  if (settlementTask) {
    settlementTask.stop();
    settlementTask = null;
  }
}

/**
 * Find and settle all praises whose window has closed.
 * Exported for testing.
 * Returns the number of praises settled.
 */
export async function settleExpiredPraises(app: App): Promise<number> {
  const unsettled = await prisma.praiseMessage.findMany({
    where: {
      windowClosesAt: { lte: new Date() },
      settledAt: null,
    },
    include: {
      reactions: { where: { credited: true } },
      group: { select: { customEmoji: true } },
    },
  });

  for (const praise of unsettled) {
    const initiatorUser = await prisma.user.findUnique({
      where: { id: praise.initiatorId },
      select: { displayName: true },
    });

    const emoji = praise.group.customEmoji ?? '🧱';
    const initiatorName = initiatorUser?.displayName ?? 'Someone';
    const reasonClause = praise.reason ? ` for: "${praise.reason}"` : '';
    // +1 for the initiator who gave 1 briq when creating the praise
    const totalPeople = praise.reactions.length + 1;

    let dmText: string;
    if (totalPeople <= 1) {
      // Only initiator gave — no one else reacted successfully
      dmText = `${emoji} ${initiatorName} praised you${reasonClause} — and no one else joined in time, but it still counts!`;
    } else {
      dmText = `${emoji} ${initiatorName} praised you${reasonClause}\n\n${totalPeople} people joined with a briq — including ${initiatorName}'s to start things off.`;
    }

    await sendDm(app, praise.recipientId, dmText);

    await prisma.praiseMessage.update({
      where: { id: praise.id },
      data: { settledAt: new Date() },
    });
  }

  return unsettled.length;
}
