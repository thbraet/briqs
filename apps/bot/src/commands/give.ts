import type { App } from '@microsoft/teams.apps';
import { prisma } from '@briqs/db';
import { recordGive, getGiveableBalance } from '@briqs/services';
import { parseGiveCommand } from '../parsing/give-parser';
import { sendDm } from '../notifications/dm';
import { setPending, getPending, clearPending } from '../state/pending-selection';

// The SDK send() returns Promise<SentActivity>, but we only need the text-sending capability.
// Using a broad return type allows both the real SDK send and test mocks to be compatible.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SendFn = (text: string) => Promise<any>;

/**
 * Handle the /give command.
 *
 * Flow:
 * 1. Parse command text → return ONBD-02 error on failure
 * 2. Resolve recipient from mention entities → return error if not found
 * 3. Find shared groups between sender and recipient
 * 4. If zero groups → error (same as unknown recipient)
 * 5. If multiple groups → show numbered prompt + setPending (command='give')
 * 6. If single group → execute give directly
 */
export async function handleGive(app: App, activity: any, send: SendFn): Promise<void> {
  const text = (activity.text ?? '').trim();

  // Step 1: Parse command
  const parsed = parseGiveCommand(text);
  if (!parsed) {
    await send('Almost! Try: /give 3 to @person for helping out');
    return;
  }

  // Step 2: Resolve recipient from mention entities
  const entities: any[] = activity.entities ?? [];
  const mention = entities.find(
    (e) =>
      e.type === 'mention' &&
      e.mentioned?.name &&
      e.mentioned.name.toLowerCase().includes(parsed.recipientMention.toLowerCase()),
  );

  if (!mention) {
    await send(`I couldn't find @${parsed.recipientMention} in this group. Check the spelling and try again.`);
    return;
  }

  const recipientId: string = mention.mentioned.id;
  const recipientName: string = mention.mentioned.name;
  const recipientFirstName = recipientName.split(' ')[0];
  const senderId: string = activity.from.id;
  const senderName: string = activity.from.name ?? '';

  // Step 3: Find shared groups
  const allMemberships = await prisma.groupMembership.findMany({
    where: {
      userId: { in: [senderId, recipientId] },
    },
    include: { group: true },
  });

  const senderGroupIds = new Set(
    allMemberships.filter((m) => m.userId === senderId).map((m) => m.groupId),
  );
  const sharedGroups = allMemberships
    .filter((m) => m.userId === recipientId && senderGroupIds.has(m.groupId))
    .map((m) => m.group);

  // Step 4: Zero shared groups → treat as unknown recipient
  if (sharedGroups.length === 0) {
    await send(`I couldn't find @${parsed.recipientMention} in this group. Check the spelling and try again.`);
    return;
  }

  // Step 5: Multiple groups → show prompt
  if (sharedGroups.length > 1) {
    const groupsWithBalance = await Promise.all(
      sharedGroups.map(async (g) => ({
        id: g.id,
        name: g.name,
        giveable: await getGiveableBalance(senderId, g.id),
      })),
    );

    const listLines = groupsWithBalance
      .map((g, i) => `${i + 1}. ${g.name} — ${g.giveable} to give`)
      .join('\n');
    const prompt = `Which group should this come from? Reply with a number.\n\n${listLines}`;

    setPending(senderId, {
      command: 'give',
      senderId,
      recipientId,
      recipientName,
      amount: parsed.amount,
      reason: parsed.reason,
      groups: groupsWithBalance,
    });

    await send(prompt);
    return;
  }

  // Step 6: Single group → execute give
  const group = sharedGroups[0];
  await executeGive(
    app,
    send,
    senderId,
    senderName,
    recipientId,
    recipientFirstName,
    group.id,
    group.name,
    parsed.amount,
    parsed.reason,
    activity.id,
  );
}

/**
 * Handle a bare numeric reply when a pending multi-group selection exists.
 * Only processes pending selections with command='give'.
 */
export async function handleGroupSelection(app: App, activity: any, send: SendFn): Promise<void> {
  const pending = getPending(activity.from.id);

  if (!pending) {
    await send('That selection timed out. Try your /give command again.');
    return;
  }

  // Only handle give commands — convert has its own handler (Plan 02-03)
  if (pending.command !== 'give') {
    return;
  }

  const text = (activity.text ?? '').trim();
  const index = parseInt(text, 10);

  if (isNaN(index) || index < 1 || index > pending.groups.length) {
    await send('Reply with just the number — 1, 2, 3... — to pick a group.');
    return;
  }

  const selectedGroup = pending.groups[index - 1];
  clearPending(activity.from.id);

  const recipientFirstName = (pending.recipientName ?? '').split(' ')[0];
  const senderName = activity.from.name ?? '';

  await executeGive(
    app,
    send,
    pending.senderId,
    senderName,
    pending.recipientId!,
    recipientFirstName,
    selectedGroup.id,
    selectedGroup.name,
    pending.amount,
    pending.reason,
    activity.id,
  );
}

/**
 * Core give execution: call recordGive, send sender confirmation, then send recipient DM.
 * Handles INSUFFICIENT_BALANCE error, idempotent null return, and first-briq flow.
 */
async function executeGive(
  app: App,
  send: SendFn,
  senderId: string,
  senderName: string,
  recipientId: string,
  recipientFirstName: string,
  groupId: string,
  groupName: string,
  amount: number,
  reason: string | undefined,
  activityId: string,
): Promise<void> {
  // Attempt to record the give
  let result: { debit: object; credit: object } | null;
  try {
    result = await recordGive({ senderId, recipientId, groupId, amount, reason }, activityId);
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'INSUFFICIENT_BALANCE') {
      await send("You've used all your briqs for today — they refresh at midnight!");
      return;
    }
    throw e;
  }

  // result === null means idempotent duplicate (Teams retry) — still confirm
  const confirmText =
    reason
      ? `Done! ${recipientFirstName} got ${amount} briqs.\n"${reason}"`
      : `Done! ${recipientFirstName} got ${amount} briqs.`;

  await send(confirmText);

  // Send recipient DM — check for first-briq flag
  await sendRecipientNotification(
    app,
    senderId,
    senderName,
    recipientId,
    groupId,
    groupName,
    amount,
    reason,
  );
}

/**
 * Send the appropriate DM to the recipient.
 * - First-briq: distinct warm message + schedules 30-second nudge
 * - Regular: standard notification
 */
async function sendRecipientNotification(
  app: App,
  senderId: string,
  senderName: string,
  recipientId: string,
  groupId: string,
  groupName: string,
  amount: number,
  reason: string | undefined,
): Promise<void> {
  const senderFirstName = senderName.split(' ')[0];

  const membership = await prisma.groupMembership.findUnique({
    where: { userId_groupId: { userId: recipientId, groupId } },
  });

  const isFirstBriq = !membership?.hasReceivedFirstBriq;

  if (isFirstBriq) {
    // Mark first briq received
    await prisma.groupMembership.update({
      where: { userId_groupId: { userId: recipientId, groupId } },
      data: { hasReceivedFirstBriq: true },
    });

    // Send first-briq DM (UI-SPEC surface 9)
    const firstBriqText = reason
      ? `Your first briq! 🧱\n\n${senderFirstName} just sent you ${amount} — and left a note:\n"${reason}"\n\nYou're part of ${groupName} now. People notice each other here.`
      : `Your first briq! 🧱\n\n${senderFirstName} just sent you ${amount}.\n\nYou're part of ${groupName} now. People notice each other here.`;

    await sendDm(app, recipientId, firstBriqText);

    // Schedule 30-second nudge (UI-SPEC surface 10) — fires once per user lifetime
    setTimeout(async () => {
      try {
        // Guard: check nudgeSentAt is still null (prevent race conditions)
        const current = await prisma.groupMembership.findUnique({
          where: { userId_groupId: { userId: recipientId, groupId } },
        });
        if (current?.nudgeSentAt != null) {
          return; // Nudge already sent — do not repeat
        }

        await prisma.groupMembership.update({
          where: { userId_groupId: { userId: recipientId, groupId } },
          data: { nudgeSentAt: new Date() },
        });

        const recipientBalance = await getGiveableBalance(recipientId, groupId);
        const nudgeText = `Psst — you have ${recipientBalance} briqs to give today. Who deserves a thank you?\n\n/give [number] to @person for [reason]`;
        await sendDm(app, recipientId, nudgeText);
      } catch (err) {
        console.error('Failed to send first-briq nudge:', err);
      }
    }, 30_000);
  } else {
    // Regular DM (UI-SPEC surface 2)
    const dmText = reason
      ? `${senderFirstName} just sent you ${amount} briqs 🧱\n"${reason}"`
      : `${senderFirstName} just sent you ${amount} briqs 🧱`;

    await sendDm(app, recipientId, dmText);
  }
}
