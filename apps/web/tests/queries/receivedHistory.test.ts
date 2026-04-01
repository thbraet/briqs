import { describe, it, expect } from 'vitest';
import { buildHistoryQuery, applyCursorPagination } from '../../lib/history';

describe('received history query', () => {
  it('returns credit entries where user is recipient', () => {
    const where = buildHistoryQuery('received', 'group-1', 'user-abc');

    // DASH-05: recipientId must be the provided userId (session.user.id), never from URL
    expect(where.recipientId).toBe('user-abc');
    // No actorId filter for received (we are the recipient, not the actor)
    expect(where.actorId).toBeUndefined();
  });

  it('supports cursor pagination', () => {
    const items = [
      { id: 'entry-1' },
      { id: 'entry-2' },
      { id: 'entry-3' },
      { id: 'entry-4' },
    ];

    // With 4 items and limit=3, hasMore=true, nextCursor=entry-3
    const result = applyCursorPagination(items, 3);
    expect(result.items).toHaveLength(3);
    expect(result.nextCursor).toBe('entry-3');

    // With 3 items and limit=3, hasMore=false, nextCursor=null
    const result2 = applyCursorPagination(items.slice(0, 3), 3);
    expect(result2.items).toHaveLength(3);
    expect(result2.nextCursor).toBeNull();
  });

  it('filters by groupId', () => {
    const where = buildHistoryQuery('received', 'group-xyz', 'user-abc');
    expect(where.groupId).toBe('group-xyz');
  });

  it('never returns entries from other users', () => {
    const whereAlice = buildHistoryQuery('received', 'group-1', 'alice');
    const whereBob = buildHistoryQuery('received', 'group-1', 'bob');

    // Query for alice only matches alice's received entries
    expect(whereAlice.recipientId).toBe('alice');
    // Query for bob only matches bob's received entries
    expect(whereBob.recipientId).toBe('bob');
    // They are structurally separate — no shared recipientId
    expect(whereAlice.recipientId).not.toBe(whereBob.recipientId);
  });

  it('applies amount gt 0 filter for credit side', () => {
    const where = buildHistoryQuery('received', 'group-1', 'user-abc');
    // Received entries are credits (amount > 0) — the recipient's received balance increases
    expect(where.amount).toEqual({ gt: 0 });
  });
});
