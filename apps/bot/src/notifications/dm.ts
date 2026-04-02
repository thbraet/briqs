import { prisma } from '@briqs/db';
import type { App } from '@microsoft/teams.apps';

/**
 * Send a DM to a user by their Teams user ID.
 * Looks up the stored conversation reference and sends a message.
 * Retries once on failure (per D-03).
 * If no conversation reference exists, queues the message for later delivery.
 * If both send attempts fail, queues the message for delivery on next interaction (D-01).
 * Never throws.
 */
export async function sendDm(app: App, userId: string, text: string): Promise<void> {
  const record = await prisma.userConversation.findUnique({ where: { userId } });
  if (!record) {
    console.warn(`No conversation reference for user ${userId} — queuing message for later delivery`);
    await prisma.pendingMessage.create({ data: { userId, text } });
    return;
  }

  try {
    await app.send(record.conversationId, { type: 'message', text });
  } catch {
    // Wait 2 seconds then retry once
    await new Promise((r) => setTimeout(r, 2000));
    try {
      await app.send(record.conversationId, { type: 'message', text });
    } catch (retryErr) {
      console.error(`DM delivery failed for ${userId}:`, retryErr);
      // Queue for delivery on next user interaction (D-01)
      await prisma.pendingMessage.create({ data: { userId, text } });
      console.warn(`DM queued for ${userId} — will deliver on next interaction`);
    }
  }
}

/**
 * Deliver all pending messages for a user, in createdAt order.
 * Deletes each message after successful delivery.
 * Stops on first failure to preserve message ordering.
 * Returns the number of messages delivered.
 */
export async function flushPendingMessages(
  app: App,
  userId: string,
  conversationId: string,
): Promise<number> {
  const pending = await prisma.pendingMessage.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
  });
  let delivered = 0;
  for (const msg of pending) {
    try {
      await app.send(conversationId, { type: 'message', text: msg.text });
      await prisma.pendingMessage.delete({ where: { id: msg.id } });
      delivered++;
    } catch {
      // Leave message in queue for next interaction attempt
      console.warn(`Failed to deliver pending message ${msg.id} for ${userId}`);
      break; // Stop flushing on first failure to preserve order
    }
  }
  return delivered;
}
