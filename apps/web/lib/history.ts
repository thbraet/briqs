/**
 * History query helpers — extracted for unit testability.
 * These functions build Prisma where-clauses for the history API.
 * Privacy is enforced structurally: userId always comes from session, never from URL params.
 */

export type HistoryTab = 'given' | 'received';

export interface HistoryWhereClause {
  groupId: string;
  actorId?: string;
  recipientId?: string;
  type: { in: string[] };
  amount: { lt: number } | { gt: number };
}

/**
 * Build the Prisma where-clause for a history query.
 *
 * @param tab - 'given' or 'received'
 * @param groupId - the group to query
 * @param userId - MUST be session.user.id — never a URL param
 */
export function buildHistoryQuery(
  tab: HistoryTab,
  groupId: string,
  userId: string,
): HistoryWhereClause {
  if (tab === 'given') {
    // DASH-03: debit entries where the session user is the actor
    return {
      groupId,
      actorId: userId,
      type: { in: ['give', 'praise'] },
      amount: { lt: 0 }, // debit side only
    };
  } else {
    // DASH-04: credit entries where the session user is the recipient
    return {
      groupId,
      recipientId: userId,
      type: { in: ['give', 'praise'] },
      amount: { gt: 0 }, // credit side only
    };
  }
}

/**
 * Apply cursor pagination to a query result.
 * Takes limit + 1 items, returns { items, nextCursor }.
 */
export function applyCursorPagination<T extends { id: string }>(
  entries: T[],
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const hasMore = entries.length > limit;
  const items = hasMore ? entries.slice(0, limit) : entries;
  const nextCursor = hasMore ? items[items.length - 1].id : null;
  return { items, nextCursor };
}
