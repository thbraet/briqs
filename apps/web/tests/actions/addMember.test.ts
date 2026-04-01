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
      create: vi.fn(),
    },
    user: {
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

// Mock next/navigation redirect
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addMembers } from '@/app/admin/wizard/actions';

const mockAuth = vi.mocked(auth);
const mockPrisma = prisma as unknown as {
  groupMembership: {
    findFirst: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  user: { upsert: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

describe('addMembers server action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default authenticated session as admin
    mockAuth.mockResolvedValue({
      user: { id: 'admin-001', name: 'Admin User', email: 'admin@example.com' },
      expires: '2099-01-01',
    } as any);
  });

  it('adds members with role=member', async () => {
    // Admin check — first call returns admin membership
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce({ id: 'mem-admin', role: 'admin' });

    // Transaction runs the member creation logic
    mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
      const txMock = {
        user: { upsert: vi.fn().mockResolvedValue({ id: 'user-002' }) },
        groupMembership: {
          findFirst: vi.fn().mockResolvedValue(null), // not existing
          create: vi.fn().mockResolvedValue({ id: 'mem-002', role: 'member' }),
        },
      };
      const result = await fn(txMock);
      expect(txMock.groupMembership.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-002',
            role: 'member',
          }),
        })
      );
      return result;
    });

    const result = await addMembers('group-001', ['user-002']);
    expect(result).toEqual({ added: 1 });
  });

  it('rejects non-admin callers with 404', async () => {
    // Not an admin — findFirst returns null for admin membership check
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce(null);

    await expect(addMembers('group-001', ['user-002'])).rejects.toThrow('Not found');
  });

  it('upserts User records for new AAD users', async () => {
    // Admin check passes
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce({ id: 'mem-admin', role: 'admin' });

    let userUpsertCalled = false;
    mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
      const txMock = {
        user: {
          upsert: vi.fn().mockImplementation(async (args: { where: { id: string } }) => {
            userUpsertCalled = true;
            return { id: args.where.id };
          }),
        },
        groupMembership: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'mem-003', role: 'member' }),
        },
      };
      return await fn(txMock);
    });

    await addMembers('group-001', ['new-aad-user-id']);
    expect(userUpsertCalled).toBe(true);
  });

  it('uses prisma.$transaction for atomicity', async () => {
    // Admin check passes
    mockPrisma.groupMembership.findFirst.mockResolvedValueOnce({ id: 'mem-admin', role: 'admin' });

    mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
      const txMock = {
        user: { upsert: vi.fn().mockResolvedValue({ id: 'user-004' }) },
        groupMembership: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'mem-004', role: 'member' }),
        },
      };
      return await fn(txMock);
    });

    await addMembers('group-001', ['user-004']);

    // Verify $transaction was called (atomicity guarantee)
    expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
  });
});
