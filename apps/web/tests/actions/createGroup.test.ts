import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock next-auth auth()
vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    account: {
      findFirst: vi.fn(),
    },
    organisation: {
      upsert: vi.fn(),
    },
    group: {
      create: vi.fn(),
    },
    groupMembership: {
      create: vi.fn(),
    },
  },
}));

// Mock next/navigation redirect
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createGroup } from '@/app/admin/wizard/actions';

const mockAuth = vi.mocked(auth);
const mockPrisma = prisma as unknown as {
  account: { findFirst: ReturnType<typeof vi.fn> };
  organisation: { upsert: ReturnType<typeof vi.fn> };
  group: { create: ReturnType<typeof vi.fn> };
  groupMembership: { create: ReturnType<typeof vi.fn> };
};

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    fd.append(key, value);
  }
  return fd;
}

describe('createGroup server action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default authenticated session
    mockAuth.mockResolvedValue({
      user: { id: 'user-aad-001', name: 'Test Admin', email: 'admin@example.com' },
      expires: '2099-01-01',
    } as any);
    // Default account lookup
    mockPrisma.account.findFirst.mockResolvedValue({ providerAccountId: 'user-aad-001' });
    // Default organisation upsert
    mockPrisma.organisation.upsert.mockResolvedValue({ id: 'org-001', tenantId: 'tenant-001', name: 'My Organisation' });
    // Default group creation
    mockPrisma.group.create.mockResolvedValue({ id: 'group-001', name: 'Marketing Team', active: false });
    // Default membership creation
    mockPrisma.groupMembership.create.mockResolvedValue({ id: 'mem-001', role: 'admin' });
  });

  it('creates a draft group with active=false', async () => {
    const formData = makeFormData({
      name: 'Marketing Team',
      timezone: 'Europe/Amsterdam',
      dailyAllocation: '5',
    });

    const result = await createGroup(formData);

    expect(mockPrisma.group.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Marketing Team',
          active: false,
        }),
      })
    );
    expect(result).toEqual({ groupId: 'group-001' });
  });

  it('sets the creator as admin via GroupMembership role', async () => {
    const formData = makeFormData({
      name: 'Marketing Team',
      timezone: 'Europe/Amsterdam',
      dailyAllocation: '5',
    });

    await createGroup(formData);

    expect(mockPrisma.groupMembership.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-aad-001',
          role: 'admin',
        }),
      })
    );
  });

  it('validates group name length 1-100', async () => {
    // Empty name
    const emptyNameFd = makeFormData({
      name: '',
      timezone: 'Europe/Amsterdam',
      dailyAllocation: '5',
    });
    await expect(createGroup(emptyNameFd)).rejects.toThrow();

    // Name too long (101 chars)
    const longNameFd = makeFormData({
      name: 'a'.repeat(101),
      timezone: 'Europe/Amsterdam',
      dailyAllocation: '5',
    });
    await expect(createGroup(longNameFd)).rejects.toThrow();

    // Valid max length name (100 chars) — should succeed
    mockPrisma.group.create.mockResolvedValue({ id: 'group-002', name: 'a'.repeat(100), active: false });
    const maxNameFd = makeFormData({
      name: 'a'.repeat(100),
      timezone: 'Europe/Amsterdam',
      dailyAllocation: '5',
    });
    await expect(createGroup(maxNameFd)).resolves.toEqual({ groupId: 'group-002' });
  });

  it('validates dailyAllocation range 1-100', async () => {
    // Below range
    const tooLowFd = makeFormData({
      name: 'Team',
      timezone: 'UTC',
      dailyAllocation: '0',
    });
    await expect(createGroup(tooLowFd)).rejects.toThrow();

    // Above range
    const tooHighFd = makeFormData({
      name: 'Team',
      timezone: 'UTC',
      dailyAllocation: '101',
    });
    await expect(createGroup(tooHighFd)).rejects.toThrow();
  });

  it('rejects unauthenticated calls', async () => {
    mockAuth.mockResolvedValue(null as any);

    const formData = makeFormData({
      name: 'Marketing Team',
      timezone: 'Europe/Amsterdam',
      dailyAllocation: '5',
    });

    await expect(createGroup(formData)).rejects.toThrow('Not authenticated');
  });
});
