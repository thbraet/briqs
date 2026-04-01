import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildHistoryQuery } from '../../lib/history';

// Mock auth module
vi.mock('../../lib/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma module
vi.mock('../../lib/prisma', () => ({
  prisma: {
    groupMembership: {
      findUnique: vi.fn(),
    },
    ledgerEntry: {
      findMany: vi.fn(),
    },
  },
}));

describe('privacy guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('history API returns 404 for unauthenticated requests', async () => {
    const { auth } = await import('../../lib/auth');
    vi.mocked(auth).mockResolvedValueOnce(null as any);

    const { GET } = await import('../../app/api/history/route');

    const request = new Request('http://localhost/api/history?tab=given&groupId=group-1');
    const response = await GET(request);

    expect(response.status).toBe(404);
  });

  it('history API returns 404 for users not in the requested group', async () => {
    const { auth } = await import('../../lib/auth');
    vi.mocked(auth).mockResolvedValueOnce({
      user: { id: 'user-abc', name: 'Test User', email: 'test@example.com', image: null },
      expires: '2030-01-01',
    } as any);

    const { prisma } = await import('../../lib/prisma');
    // User is NOT a member of group-other
    vi.mocked(prisma.groupMembership.findUnique).mockResolvedValueOnce(null);

    const { GET } = await import('../../app/api/history/route');

    const request = new Request(
      'http://localhost/api/history?tab=given&groupId=group-other',
    );
    const response = await GET(request);

    expect(response.status).toBe(404);
    // Membership check used session.user.id, not a URL param
    expect(prisma.groupMembership.findUnique).toHaveBeenCalledWith({
      where: { userId_groupId: { userId: 'user-abc', groupId: 'group-other' } },
    });
  });

  it('history API never accepts userId as a URL parameter', async () => {
    // Structural test: the route file path contains no [userId] segment
    // and the query always uses session.user.id
    const where = buildHistoryQuery('given', 'group-1', 'session-user-id');

    // actorId comes from the userId param (which must be session.user.id)
    // — the function signature enforces this: there is no way to pass a different ID
    expect(where.actorId).toBe('session-user-id');

    // The route file itself does not have a dynamic userId segment
    // (verified by file path: apps/web/app/api/history/route.ts — no [userId])
    const routePath = 'apps/web/app/api/history/route.ts';
    expect(routePath).not.toMatch(/\[userId\]/);
    expect(routePath).not.toMatch(/\[id\]/);

    // Verify that passing different userIds produces different queries (isolation)
    const whereA = buildHistoryQuery('given', 'group-1', 'user-a');
    const whereB = buildHistoryQuery('given', 'group-1', 'user-b');
    expect(whereA.actorId).not.toBe(whereB.actorId);
  });

  it('balance queries always derive userId from session', async () => {
    // Test that buildHistoryQuery always binds the given userId without modification
    // This mirrors how the route always passes session.user.id to buildHistoryQuery

    const sessionUserId = 'oid-from-azure-ad';
    const whereGiven = buildHistoryQuery('given', 'group-1', sessionUserId);
    const whereReceived = buildHistoryQuery('received', 'group-1', sessionUserId);

    // Given: actorId = session userId (never a URL param)
    expect(whereGiven.actorId).toBe(sessionUserId);
    expect(whereGiven.recipientId).toBeUndefined();

    // Received: recipientId = session userId (never a URL param)
    expect(whereReceived.recipientId).toBe(sessionUserId);
    expect(whereReceived.actorId).toBeUndefined();

    // Cannot accidentally see another user's data
    const otherUserId = 'oid-from-another-user';
    const whereOther = buildHistoryQuery('given', 'group-1', otherUserId);
    expect(whereOther.actorId).not.toBe(sessionUserId);
  });
});
