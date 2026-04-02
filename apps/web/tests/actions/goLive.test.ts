import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock next-auth auth()
vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    groupMembership: {
      findFirst: vi.fn(),
    },
    group: {
      update: vi.fn(),
    },
  },
}));

// Mock next/navigation redirect
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { goLive } from '@/app/admin/wizard/actions';

const mockAuth = vi.mocked(auth);
const mockRedirect = vi.mocked(redirect);
const mockPrisma = prisma as unknown as {
  groupMembership: { findFirst: ReturnType<typeof vi.fn> };
  group: { update: ReturnType<typeof vi.fn> };
};

describe('goLive server action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default authenticated session
    mockAuth.mockResolvedValue({
      user: { id: 'admin-001', name: 'Admin User', email: 'admin@example.com' },
      expires: '2099-01-01',
    } as any);
    // redirect is mocked — make it throw to simulate redirect behavior
    mockRedirect.mockImplementation(() => { throw new Error('NEXT_REDIRECT'); });
  });

  it('sets group.active to true', async () => {
    // Admin membership found
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce({ id: 'mem-admin', role: 'admin' });
    mockPrisma.group.update.mockResolvedValue({ id: 'group-001', active: true });

    // goLive calls redirect which throws — catch it
    await expect(goLive('group-001')).rejects.toThrow('NEXT_REDIRECT');

    expect(mockPrisma.group.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ active: true }),
      })
    );
  });

  it('rejects non-admin callers', async () => {
    // No admin membership
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce(null);

    await expect(goLive('group-001')).rejects.toThrow('Not found');
    expect(mockPrisma.group.update).not.toHaveBeenCalled();
  });

  it('only activates draft groups owned by the caller', async () => {
    // Admin check passes
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce({ id: 'mem-admin', role: 'admin' });
    mockPrisma.group.update.mockResolvedValue({ id: 'group-001', active: true });

    await expect(goLive('group-001')).rejects.toThrow('NEXT_REDIRECT');

    // Verify the update filter includes active: false (only activates drafts)
    expect(mockPrisma.group.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'group-001',
          active: false,
        }),
      })
    );
  });
});
