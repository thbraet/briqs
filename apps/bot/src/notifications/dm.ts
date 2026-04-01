import { prisma } from '@briqs/db';
import type { App } from '@microsoft/teams.apps';

/**
 * Send a DM to a user by their Teams user ID.
 * Looks up the stored conversation reference and sends a message.
 * Retries once on failure (per D-03). Never throws.
 */
export async function sendDm(app: App, userId: string, text: string): Promise<void> {
  const record = await prisma.userConversation.findUnique({ where: { userId } });
  if (!record) {
    console.warn(`No conversation reference for user ${userId}`);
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
    }
  }
}
