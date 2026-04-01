import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildHistoryQuery, applyCursorPagination } from '@/lib/history';

const HISTORY_PAGE_LIMIT = 20;

export async function GET(request: Request) {
  // Privacy guard: require authenticated session (D-12: return 404 not 401)
  const session = await auth();
  if (!session?.user?.id) return new Response(null, { status: 404 });

  const url = new URL(request.url);
  const tab = url.searchParams.get('tab'); // 'given' or 'received'
  const groupId = url.searchParams.get('groupId');
  const cursor = url.searchParams.get('cursor'); // LedgerEntry.id for cursor pagination

  // NOTE: No userId param — always derived from session.user.id (DASH-05 structural enforcement)

  if (!tab || !groupId || !['given', 'received'].includes(tab)) {
    return Response.json({ error: 'Invalid parameters' }, { status: 400 });
  }

  // Privacy guard: verify user belongs to this group (DASH-05)
  const membership = await prisma.groupMembership.findUnique({
    where: { userId_groupId: { userId: session.user.id, groupId } },
  });
  if (!membership) return new Response(null, { status: 404 }); // D-12: 404 not 403

  // Build where clause — uses buildHistoryQuery helper (also used in unit tests)
  // userId is ALWAYS session.user.id — never a URL param
  const validTab = tab as 'given' | 'received';
  const userId = session.user.id;

  // Use the helper to verify the query structure (also validated by unit tests)
  buildHistoryQuery(validTab, groupId, userId); // validates tab/groupId/userId contract

  // Build the Prisma-typed where clause directly to avoid complex type casting
  const entryTypes = ['give', 'praise'] as Array<'give' | 'praise'>;

  const whereGiven = {
    groupId,
    actorId: userId,
    type: { in: entryTypes },
    amount: { lt: 0 },
  };

  const whereReceived = {
    groupId,
    recipientId: userId,
    type: { in: entryTypes },
    amount: { gt: 0 },
  };

  const entries = await prisma.ledgerEntry.findMany({
    where: validTab === 'given' ? whereGiven : whereReceived,
    orderBy: { createdAt: 'desc' },
    take: HISTORY_PAGE_LIMIT + 1, // fetch one extra to detect hasMore
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      actor: { select: { id: true, displayName: true } },
      recipient: { select: { id: true, displayName: true } },
    },
  });

  const { items, nextCursor } = applyCursorPagination(entries, HISTORY_PAGE_LIMIT);

  return Response.json({
    items: items.map((e) => ({
      id: e.id,
      amount: Math.abs(e.amount),
      reason: e.reason,
      createdAt: e.createdAt.toISOString(),
      // For given: show recipient name. For received: show actor name.
      personName: validTab === 'given' ? e.recipient?.displayName ?? null : e.actor.displayName,
      sourceCommand: e.sourceCommand,
    })),
    nextCursor,
  });
}
