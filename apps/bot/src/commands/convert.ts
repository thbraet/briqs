import { prisma } from '@briqs/db';
import { recordConversion, getReceivedBalance } from '@briqs/services';
import { setPending } from '../state/pending-selection';

/**
 * Execute a conversion for a specific user and group.
 * Called directly from handleConvert (single group) or from the group selection handler
 * in Plan 04 (when PendingCommand.command === 'convert').
 */
export async function executeConvert(
  send: (text: string) => void | Promise<void>,
  userId: string,
  groupId: string,
  _groupName: string,
  amount: number,
  activityId: string,
): Promise<void> {
  try {
    await recordConversion({ userId, groupId, amount }, activityId);
    await send(`Done! ${amount} received briqs converted to giveable briqs.`);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes('INSUFFICIENT_RECEIVED_BALANCE')) {
      await send(
        `You don't have enough received briqs to convert ${amount}. Try /status to check your balance.`,
      );
    } else {
      throw e;
    }
  }
}

/**
 * Handle the /convert command.
 * Parses the amount, resolves which group to convert in, then calls executeConvert.
 *
 * Single group: auto-selects and executes immediately.
 * Multiple groups: shows numbered selection list and stores PendingCommand for Plan 04 handler.
 *
 * Per UI-SPEC surface 6 and ECON-05.
 */
export async function handleConvert(
  activity: { from: { id: string }; text: string; id: string },
  send: (text: string) => void | Promise<void>,
): Promise<void> {
  // Parse amount — must be a positive integer
  const match = /^\/convert\s+(\d+)$/i.exec(activity.text.trim());
  if (!match || Number(match[1]) <= 0) {
    await send('Almost! Try: /convert 5');
    return;
  }
  const amount = Number(match[1]);
  const userId = activity.from.id;

  const memberships = await prisma.groupMembership.findMany({
    where: { userId },
    include: { group: true },
  });

  if (memberships.length === 0) {
    await send("You're not in any groups yet. Ask your admin to add you.");
    return;
  }

  if (memberships.length === 1) {
    const membership = memberships[0];
    await executeConvert(send, userId, membership.groupId, membership.group.name, amount, activity.id);
    return;
  }

  // Multiple groups — prompt user to select
  const groups: Array<{ id: string; name: string; giveable: number }> = [];
  const lines: string[] = ['Which group? Reply with a number.', ''];

  for (let i = 0; i < memberships.length; i++) {
    const m = memberships[i];
    const received = await getReceivedBalance(userId, m.groupId);
    groups.push({ id: m.groupId, name: m.group.name, giveable: received });
    lines.push(`${i + 1}. ${m.group.name} — ${received} received`);
  }

  setPending(userId, {
    command: 'convert',
    senderId: userId,
    amount,
    groups,
  });

  await send(lines.join('\n'));
}
