import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleInstall } from '../../notifications/onboarding';

// ---- Mocks ----

vi.mock('@briqs/db', () => ({
  prisma: {
    userConversation: {
      upsert: vi.fn(),
    },
    groupMembership: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from '@briqs/db';

// ---- Helpers ----

function makeApp(sendMock?: ReturnType<typeof vi.fn>) {
  const send = sendMock ?? vi.fn().mockResolvedValue(undefined);
  return { send } as any;
}

function makeActivity(opts: {
  conversationType: string;
  userId?: string;
  conversationId?: string;
}) {
  return {
    conversation: {
      conversationType: opts.conversationType,
      id: opts.conversationId ?? 'conv-123',
    },
    from: {
      id: opts.userId ?? 'user-abc',
      name: 'Test User',
    },
  } as any;
}

// ---- Tests ----

describe('handleInstall', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('TC-INSTALL-01: personal install upserts UserConversation and sends welcome DM', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const app = makeApp(sendMock);
    const activity = makeActivity({
      conversationType: 'personal',
      userId: 'user-1',
      conversationId: 'conv-1',
    });

    vi.mocked(prisma.userConversation.upsert).mockResolvedValue({} as any);
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      {
        userId: 'user-1',
        groupId: 'g-1',
        group: { name: 'Design Team', dailyAllocation: 5 },
      } as any,
    ]);

    await handleInstall(app, activity);

    expect(prisma.userConversation.upsert).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      update: { conversationId: 'conv-1' },
      create: { userId: 'user-1', conversationId: 'conv-1' },
    });

    expect(sendMock).toHaveBeenCalledOnce();
  });

  it('TC-INSTALL-02: team-scope install (channel) does not upsert and does not send', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const app = makeApp(sendMock);
    const activity = makeActivity({ conversationType: 'channel' });

    await handleInstall(app, activity);

    expect(prisma.userConversation.upsert).not.toHaveBeenCalled();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('TC-INSTALL-03: welcome DM contains group name and daily allocation when user has group membership', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const app = makeApp(sendMock);
    const activity = makeActivity({
      conversationType: 'personal',
      userId: 'user-2',
      conversationId: 'conv-2',
    });

    vi.mocked(prisma.userConversation.upsert).mockResolvedValue({} as any);
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      {
        userId: 'user-2',
        groupId: 'g-2',
        group: { name: 'Eng Squad', dailyAllocation: 7 },
      } as any,
    ]);

    await handleInstall(app, activity);

    const sentText = sendMock.mock.calls[0][1].text as string;
    expect(sentText).toContain('Welcome to Eng Squad!');
    expect(sentText).toContain('7');
    expect(sentText).toContain('/give 1 to @someone for helping out');
    expect(sentText).toContain('/help to see all commands');
  });

  it('TC-INSTALL-04: welcome DM contains generic text when user has no group membership', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const app = makeApp(sendMock);
    const activity = makeActivity({
      conversationType: 'personal',
      userId: 'user-3',
      conversationId: 'conv-3',
    });

    vi.mocked(prisma.userConversation.upsert).mockResolvedValue({} as any);
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([]);

    await handleInstall(app, activity);

    const sentText = sendMock.mock.calls[0][1].text as string;
    expect(sentText).toContain('Welcome to Briq!');
    expect(sentText).toContain('/help to see all commands');
    expect(sentText).not.toContain('briqs to give today');
  });

  it('TC-INSTALL-05: repeated install (upsert) updates conversationId without creating duplicate', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const app = makeApp(sendMock);
    const activityFirst = makeActivity({
      conversationType: 'personal',
      userId: 'user-4',
      conversationId: 'conv-old',
    });
    const activitySecond = makeActivity({
      conversationType: 'personal',
      userId: 'user-4',
      conversationId: 'conv-new',
    });

    vi.mocked(prisma.userConversation.upsert).mockResolvedValue({} as any);
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      {
        userId: 'user-4',
        groupId: 'g-4',
        group: { name: 'Team A', dailyAllocation: 5 },
      } as any,
    ]);

    await handleInstall(app, activityFirst);
    await handleInstall(app, activitySecond);

    // Should have called upsert twice (update semantics, not create twice)
    expect(prisma.userConversation.upsert).toHaveBeenCalledTimes(2);

    // Second call should use the new conversationId
    expect(prisma.userConversation.upsert).toHaveBeenLastCalledWith({
      where: { userId: 'user-4' },
      update: { conversationId: 'conv-new' },
      create: { userId: 'user-4', conversationId: 'conv-new' },
    });
  });
});
