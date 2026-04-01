import { prisma } from '@briqs/db';
import { getBalance } from '@briqs/services';

/**
 * Handle the /status command.
 * Shows the user's giveable and received briq balance per group.
 *
 * Single group:  "{GroupName}\n{N} to give · {N} received"
 * Multiple groups: same per-group format, separated by blank lines
 * Zero groups: informational message to contact admin
 */
export async function handleStatus(
  activity: { from: { id: string } },
  send: (text: string) => void | Promise<void>,
): Promise<void> {
  const userId = activity.from.id;

  const memberships = await prisma.groupMembership.findMany({
    where: { userId },
    include: { group: true },
  });

  if (memberships.length === 0) {
    await send("You're not in any groups yet. Ask your admin to add you.");
    return;
  }

  const blocks: string[] = [];
  for (const membership of memberships) {
    const balance = await getBalance(userId, membership.groupId);
    blocks.push(`${membership.group.name}\n${balance.giveable} to give · ${balance.received} received`);
  }

  await send(blocks.join('\n\n'));
}
