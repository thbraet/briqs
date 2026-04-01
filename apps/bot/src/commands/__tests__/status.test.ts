import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock @briqs/db (prisma)
vi.mock('@briqs/db', () => ({
  prisma: {
    groupMembership: {
      findMany: vi.fn(),
    },
  },
}));

// Mock @briqs/services (getBalance)
vi.mock('@briqs/services', () => ({
  getBalance: vi.fn(),
}));

import { prisma } from '@briqs/db';
import { getBalance } from '@briqs/services';
import { handleStatus } from '../status';

describe('handleStatus', () => {
  let mockSend: ReturnType<typeof vi.fn>;
  let mockActivity: { from: { id: string } };

  beforeEach(() => {
    mockSend = vi.fn();
    mockActivity = { from: { id: 'user-1' } };
    vi.clearAllMocks();
  });

  it('replies with single group balance in correct format', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      { id: 'm-1', userId: 'user-1', groupId: 'grp-1', group: { id: 'grp-1', name: 'Design Team', dailyAllocation: 5, createdAt: new Date(), updatedAt: new Date() }, hasReceivedFirstBriq: false, nudgeSentAt: null, createdAt: new Date(), updatedAt: new Date() } as any,
    ]);
    vi.mocked(getBalance).mockResolvedValue({ giveable: 7, received: 12 });

    await handleStatus(mockActivity as any, mockSend);

    expect(mockSend).toHaveBeenCalledOnce();
    expect(mockSend).toHaveBeenCalledWith('Design Team\n7 to give · 12 received');
  });

  it('replies with multiple group blocks separated by blank line', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      { id: 'm-1', userId: 'user-1', groupId: 'grp-1', group: { id: 'grp-1', name: 'Design Team', dailyAllocation: 5, createdAt: new Date(), updatedAt: new Date() }, hasReceivedFirstBriq: false, nudgeSentAt: null, createdAt: new Date(), updatedAt: new Date() } as any,
      { id: 'm-2', userId: 'user-1', groupId: 'grp-2', group: { id: 'grp-2', name: 'Eng Squad', dailyAllocation: 5, createdAt: new Date(), updatedAt: new Date() }, hasReceivedFirstBriq: false, nudgeSentAt: null, createdAt: new Date(), updatedAt: new Date() } as any,
    ]);
    vi.mocked(getBalance)
      .mockResolvedValueOnce({ giveable: 7, received: 12 })
      .mockResolvedValueOnce({ giveable: 0, received: 3 });

    await handleStatus(mockActivity as any, mockSend);

    expect(mockSend).toHaveBeenCalledOnce();
    const text: string = mockSend.mock.calls[0][0];
    expect(text).toContain('Design Team\n7 to give · 12 received');
    expect(text).toContain('Eng Squad\n0 to give · 3 received');
    expect(text).toContain('\n\n');
  });

  it('replies with no-groups message when user has no memberships', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([]);

    await handleStatus(mockActivity as any, mockSend);

    expect(mockSend).toHaveBeenCalledOnce();
    expect(mockSend).toHaveBeenCalledWith(
      "You're not in any groups yet. Ask your admin to add you.",
    );
  });

  it('inserts correct balance values into the reply', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      { id: 'm-1', userId: 'user-1', groupId: 'grp-1', group: { id: 'grp-1', name: 'Alpha', dailyAllocation: 5, createdAt: new Date(), updatedAt: new Date() }, hasReceivedFirstBriq: false, nudgeSentAt: null, createdAt: new Date(), updatedAt: new Date() } as any,
    ]);
    vi.mocked(getBalance).mockResolvedValue({ giveable: 3, received: 99 });

    await handleStatus(mockActivity as any, mockSend);

    expect(mockSend).toHaveBeenCalledWith('Alpha\n3 to give · 99 received');
  });

  it('calls prisma.groupMembership.findMany with the user ID', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([]);

    await handleStatus(mockActivity as any, mockSend);

    expect(prisma.groupMembership.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' } }),
    );
  });
});
