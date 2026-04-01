import type { App } from '@microsoft/teams.apps';
import type { IMessageReactionActivity } from '@microsoft/teams.api';
import { MessageActivity } from '@microsoft/teams.api';
import { AdaptiveCard, TextBlock, ColumnSet, Column } from '@microsoft/teams.cards';
import { prisma } from '@briqs/db';
import { recordPraiseGive, recordReactionBriq, getGiveableBalance } from '@briqs/services';
import { parsePraiseCommand } from '../parsing/praise-parser';
import { sendDm } from '../notifications/dm';

// The SDK send() returns Promise<SentActivity>, but we only need the text-sending capability.
// Using a broad return type allows both the real SDK send and test mocks to be compatible.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SendFn = (text: string) => Promise<any>;

/**
 * Handle the /praise command.
 *
 * Flow:
 * 1. Guard: DM context rejected
 * 2. Parse command text
 * 3. Resolve recipient from mention entities
 * 4. Find shared groups between sender and recipient
 * 5. Check giveable balance
 * 6. Record praise give (debit 1 briq)
 * 7. Build and post Adaptive Card to channel
 * 8. Create PraiseMessage record
 * 9. Seed summaryChannelConversationId if not yet set
 * 10. Reply to initiator
 */
export async function handlePraise(app: App, activity: any, send: SendFn): Promise<void> {
  // Step 1: Guard — DM context rejected (D-04, PRSE-08)
  if (activity.conversation?.conversationType === 'personal') {
    await send('Praise is meant for the group! Head to a channel where the bot is active and try again.');
    return;
  }

  const text = (activity.text ?? '').trim();

  // Step 2: Parse command
  const parsed = parsePraiseCommand(text);
  if (!parsed) {
    await send('Try: `/praise @Alice for [reason]` — the `for` and a reason are required.');
    return;
  }

  // Step 3: Resolve recipient from mention entities
  const entities: any[] = activity.entities ?? [];
  const mention = entities.find(
    (e) =>
      e.type === 'mention' &&
      e.mentioned?.name &&
      e.mentioned.name.toLowerCase().includes(parsed.recipientMention.toLowerCase()),
  );

  if (!mention) {
    await send(`Can't find ${parsed.recipientMention} in this group. Try their @mention or check they're in the channel.`);
    return;
  }

  const recipientId: string = mention.mentioned.id;
  const recipientName: string = mention.mentioned.name;
  const recipientFirstName = recipientName.split(' ')[0];
  const senderId: string = activity.from.id;
  const initiatorName: string = activity.from.name ?? '';

  // Step 4: Find shared groups
  const allMemberships = await prisma.groupMembership.findMany({
    where: {
      userId: { in: [senderId, recipientId] },
    },
    include: { group: true },
  });

  const senderGroupIds = new Set(
    allMemberships.filter((m: any) => m.userId === senderId).map((m: any) => m.groupId),
  );
  const sharedGroups = allMemberships
    .filter((m: any) => m.userId === recipientId && senderGroupIds.has(m.groupId))
    .map((m: any) => m.group);

  if (sharedGroups.length === 0) {
    await send(`Can't find ${parsed.recipientMention} in this group. Try their @mention or check they're in the channel.`);
    return;
  }

  // Use first shared group (channel context is the natural disambiguator)
  const group = sharedGroups[0];
  const groupId: string = group.id;

  // Step 5: Check giveable balance
  const balance = await getGiveableBalance(senderId, groupId);
  if (balance < 1) {
    await send("You've used all your briqs for today — they refresh at midnight! Consider saving one for a praise tomorrow.");
    return;
  }

  // Step 6: Record praise give (debit 1 briq from initiator)
  try {
    await recordPraiseGive({ senderId, recipientId, groupId, reason: parsed.reason }, activity.id);
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'INSUFFICIENT_BALANCE') {
      await send("You've used all your briqs for today — they refresh at midnight! Consider saving one for a praise tomorrow.");
      return;
    }
    throw e;
  }
  // If recordPraiseGive returns null (idempotent retry), we continue to post card

  // Step 7: Build Adaptive Card per UI-SPEC card schema
  const emoji = group.customEmoji ?? '🧱';

  const card = new AdaptiveCard(
    new ColumnSet(
      new Column(
        new TextBlock(`${emoji} ${recipientName} received praise`, {
          size: 'Large',
          weight: 'Bolder',
          color: 'Accent',
          wrap: true,
        }),
        new TextBlock(parsed.reason, {
          size: 'Default',
          weight: 'Default',
          color: 'Default',
          wrap: true,
          spacing: 'Small',
        }),
        new TextBlock(`— from ${initiatorName}`, {
          size: 'Small',
          weight: 'Default',
          color: 'Subtle',
          spacing: 'Small',
        }),
      ),
    ),
    new TextBlock(`React to give ${recipientName} a briq ${emoji}`, {
      size: 'Small',
      color: 'Subtle',
      wrap: true,
      spacing: 'Default',
      separator: true,
    }),
  );

  // Set card version to 1.5 for Teams compatibility
  card.version = '1.5';

  // Step 8: Post card to channel
  const sent = await app.send(
    activity.conversation.id,
    new MessageActivity().addCard('adaptive', card),
  );

  // Step 9: Create PraiseMessage record
  await prisma.praiseMessage.create({
    data: {
      teamsMessageId: (sent as any).id,
      groupId,
      initiatorId: senderId,
      recipientId,
      reason: parsed.reason,
      channelConversationId: activity.conversation.id,
      windowClosesAt: new Date(Date.now() + group.praiseWindowMinutes * 60 * 1000),
    },
  });

  // Step 10: Seed summaryChannelConversationId if not yet set (Pitfall 8)
  if (!group.summaryChannelConversationId) {
    await prisma.group.update({
      where: { id: groupId },
      data: { summaryChannelConversationId: activity.conversation.id },
    });
  }

  // Step 11: Reply to initiator
  await send(`Done! Your praise for ${recipientFirstName} is live in the channel. React to join in!`);
}

/**
 * Handle a Teams emoji reaction on a praise card message.
 *
 * This is called from the catch-all activity handler in index.ts (wired in Plan 04).
 *
 * Flow:
 * 1. Guard: required fields present
 * 2. Look up PraiseMessage by replyToId
 * 3. Guard: reaction window still open
 * 4. Guard: reactor is not the initiator (self-reaction = silent duplicate)
 * 5. Call recordReactionBriq
 * 6. Handle result: duplicate → silent; credited:false → DM warning; credited:true → silent
 */
export async function handlePraiseReaction(app: App, activity: IMessageReactionActivity): Promise<void> {
  const replyToId = (activity as any).replyToId;
  const reactorId = (activity as any).from?.id;
  const reactionsAdded: any[] = (activity as any).reactionsAdded ?? [];

  // Step 1: Guard — required fields
  if (!replyToId || !reactorId || reactionsAdded.length === 0) {
    return;
  }

  // Step 2: Look up PraiseMessage
  const praise = await prisma.praiseMessage.findUnique({
    where: { teamsMessageId: replyToId },
    include: { group: true },
  });

  if (!praise) {
    // Not a praise card — silently ignore
    return;
  }

  // Step 3: Guard — reaction window
  if (praise.windowClosesAt <= new Date()) {
    // Window closed — silently ignore (D-06)
    return;
  }

  // Step 4: Guard — self-reaction (initiator already gave via D-07)
  if (reactorId === praise.initiatorId) {
    // Treat as duplicate — silently ignore (Pitfall 4)
    return;
  }

  // Step 5: Call recordReactionBriq
  const result = await recordReactionBriq({
    praiseId: praise.id,
    reactorId,
    recipientId: praise.recipientId,
    groupId: praise.groupId,
  });

  // Step 6: Handle result
  if ('duplicate' in result && result.duplicate) {
    // Duplicate reaction — silently ignore (D-08)
    return;
  }

  if ('credited' in result && !result.credited) {
    // Exhausted allocation — send private DM warning (D-09)
    await sendDm(
      app,
      reactorId,
      "You're out of briqs for today — they refresh at midnight! Your reaction shows support even without a briq.",
    );
    return;
  }

  // credited: true — return silently (PRSE-06: no confirmation message)
}
