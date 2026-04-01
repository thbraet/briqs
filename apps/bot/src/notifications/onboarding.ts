import { prisma } from '@briqs/db';
import type { App } from '@microsoft/teams.apps';

/**
 * Handle the install.add event.
 *
 * - Personal conversationType: stores conversation reference + sends welcome DM
 * - Team/channel conversationType: no-op (team-scope installs are not personal DMs)
 *
 * Per D-02 (CONTEXT.md): conversation reference stored on install, not on first interaction.
 * Per D-14 (CONTEXT.md): welcome DM with group name, daily allocation, /give example, /help pointer.
 * Per UI-SPEC surface 8 (ONBD-01).
 */
export async function handleInstall(
  app: App,
  activity: {
    conversation: { conversationType: string; id: string };
    from: { id: string; name?: string };
  },
): Promise<void> {
  // Step 1: Skip team-scope installs — not a personal DM context
  if (activity.conversation.conversationType !== 'personal') {
    return;
  }

  const userId = activity.from.id;
  const conversationId = activity.conversation.id;

  // Step 2: Upsert UserConversation record (D-02: store on install)
  await prisma.userConversation.upsert({
    where: { userId },
    update: { conversationId },
    create: { userId, conversationId },
  });

  // Step 3: Look up group memberships for welcome DM personalisation
  const memberships = await prisma.groupMembership.findMany({
    where: { userId },
    include: { group: true },
  });

  // Step 4: Build welcome DM text per UI-SPEC surface 8
  let welcomeText: string;

  if (memberships.length > 0) {
    // Use the first (most recent by joinedAt would require ordering — use first found)
    const { group } = memberships[0];
    welcomeText = [
      `Welcome to ${group.name}! 🧱`,
      '',
      `You have ${group.dailyAllocation} briqs to give today — they refresh each morning. Use them to`,
      'say thank you to someone who made your day a little better.',
      '',
      '/give 1 to @someone for helping out',
      '/help to see all commands',
    ].join('\n');
  } else {
    // Edge case: user installed but not yet added to a group
    welcomeText = [
      'Welcome to Briq!',
      '',
      "Once you're added to a group, you'll receive briqs to give each day. Use them to",
      'say thank you to someone who made your day a little better.',
      '',
      '/help to see all commands',
    ].join('\n');
  }

  // Step 5: Send welcome DM directly via conversationId (already known from install event)
  await app.send(conversationId, { type: 'message', text: welcomeText });
}
