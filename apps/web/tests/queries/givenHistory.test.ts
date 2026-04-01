import { describe, it, expect } from 'vitest';
import { buildHistoryQuery, applyCursorPagination } from '../../lib/history';

describe('given history query', () => {
  it('returns debit entries where user is actor', () => {
    const where = buildHistoryQuery('given', 'group-1', 'user-abc');

    // DASH-05: actorId must be the provided userId (session.user.id), never from URL
    expect(where.actorId).toBe('user-abc');
    // No recipientId filter for given (we are the actor, not the recipient)
    expect(where.recipientId).toBeUndefined();
  });

  it('supports cursor pagination', () => {
    const items = [
      { id: 'entry-1' },
      { id: 'entry-2' },
      { id: 'entry-3' },
    ];

    // With 3 items and limit=2, hasMore=true, nextCursor=entry-2
    const result = applyCursorPagination(items, 2);
    expect(result.items).toHaveLength(2);
    expect(result.nextCursor).toBe('entry-2');

    // With 2 items and limit=2, hasMore=false, nextCursor=null
    const result2 = applyCursorPagination(items.slice(0, 2), 2);
    expect(result2.items).toHaveLength(2);
    expect(result2.nextCursor).toBeNull();
  });

  it('filters by groupId', () => {
    const where = buildHistoryQuery('given', 'group-xyz', 'user-abc');
    expect(where.groupId).toBe('group-xyz');
  });

  it('never returns entries from other users', () => {
    const whereAlice = buildHistoryQuery('given', 'group-1', 'alice');
    const whereBob = buildHistoryQuery('given', 'group-1', 'bob');

    // Query for alice only matches alice's entries
    expect(whereAlice.actorId).toBe('alice');
    // Query for bob only matches bob's entries
    expect(whereBob.actorId).toBe('bob');
    // They are structurally separate — no shared actorId
    expect(whereAlice.actorId).not.toBe(whereBob.actorId);
  });

  it('applies amount lt 0 filter for debit side', () => {
    const where = buildHistoryQuery('given', 'group-1', 'user-abc');
    // Given entries are debits (amount < 0) — the actor's giveable balance decreases
    expect(where.amount).toEqual({ lt: 0 });
  });
});
