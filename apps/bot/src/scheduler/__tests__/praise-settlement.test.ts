import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---- Mocks ----

vi.mock('@briqs/db', () => ({
  prisma: {
    praiseMessage: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('node-cron', () => ({
  default: {
    schedule: vi.fn(() => ({
      stop: vi.fn(),
    })),
  },
}));

vi.mock('../../notifications/dm', () => ({
  sendDm: vi.fn(),
}));

// ---- Imports ----

import { prisma } from '@briqs/db';
import { sendDm } from '../../notifications/dm';
import { settleExpiredPraises } from '../praise-settlement';

const mockApp = {} as any;

function makePraise(overrides: Partial<any> = {}): any {
  return {
    id: 'praise-1',
    initiatorId: 'initiator-1',
    recipientId: 'recipient-1',
    reason: 'crushing the demo',
    windowClosesAt: new Date(Date.now() - 5 * 60 * 1000), // 5 min ago
    settledAt: null,
    reactions: [],
    group: { customEmoji: null },
    ...overrides,
  };
}

describe('settleExpiredPraises', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.praiseMessage.update).mockResolvedValue({} as any);
  });

  it('sends settlement DM with correct multi-reactor copy when 3 credited reactions', async () => {
    const praise = makePraise({
      reactions: [
        { id: 'r1', reactorId: 'user-2', credited: true },
        { id: 'r2', reactorId: 'user-3', credited: true },
        { id: 'r3', reactorId: 'user-4', credited: true },
      ],
    });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ displayName: 'Alice Johnson' } as any);

    await settleExpiredPraises(mockApp);

    expect(sendDm).toHaveBeenCalledOnce();
    const [, userId, text] = vi.mocked(sendDm).mock.calls[0]!;
    expect(userId).toBe('recipient-1');
    // 3 reactions + 1 initiator = 4 people total
    expect(text).toContain('4 people joined with a briq');
    expect(text).toContain('including Alice Johnson\'s to start things off');
    expect(text).toContain('for: "crushing the demo"');
    expect(text).toContain('🧱');
  });

  it('sends "no one joined" copy when zero credited reactions (only initiator gave)', async () => {
    const praise = makePraise({ reactions: [] });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ displayName: 'Bob Smith' } as any);

    await settleExpiredPraises(mockApp);

    expect(sendDm).toHaveBeenCalledOnce();
    const [, userId, text] = vi.mocked(sendDm).mock.calls[0]!;
    expect(userId).toBe('recipient-1');
    expect(text).toContain('and no one else joined in time, but it still counts!');
    expect(text).not.toContain('people joined with a briq');
  });

  it('omits reason_clause when praise has no reason', async () => {
    const praise = makePraise({ reason: null, reactions: [] });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ displayName: 'Charlie' } as any);

    await settleExpiredPraises(mockApp);

    expect(sendDm).toHaveBeenCalledOnce();
    const [, , text] = vi.mocked(sendDm).mock.calls[0]!;
    expect(text).not.toContain('for:');
    expect(text).toContain('Charlie praised you');
  });

  it('sends no DMs and does not error when no unsettled praises', async () => {
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([]);

    await settleExpiredPraises(mockApp);
    expect(sendDm).not.toHaveBeenCalled();
  });

  it('sets settledAt to non-null DateTime after settlement', async () => {
    const praise = makePraise({ reactions: [] });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ displayName: 'Diana' } as any);

    await settleExpiredPraises(mockApp);

    expect(prisma.praiseMessage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'praise-1' },
        data: expect.objectContaining({ settledAt: expect.any(Date) }),
      }),
    );
    const updateCall = vi.mocked(prisma.praiseMessage.update).mock.calls[0]!;
    expect((updateCall[0] as any).data.settledAt).toBeInstanceOf(Date);
  });

  it('uses group customEmoji instead of default 🧱', async () => {
    const praise = makePraise({
      group: { customEmoji: '⭐' },
      reactions: [],
    });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ displayName: 'Eve' } as any);

    await settleExpiredPraises(mockApp);

    const [, , text] = vi.mocked(sendDm).mock.calls[0]!;
    expect(text).toContain('⭐');
    expect(text).not.toContain('🧱');
  });

  it('settles multiple unsettled praises in one poll cycle', async () => {
    const praise1 = makePraise({ id: 'praise-1', recipientId: 'rec-1', reactions: [] });
    const praise2 = makePraise({ id: 'praise-2', recipientId: 'rec-2', reactions: [] });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise1, praise2]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ displayName: 'Frank' } as any);

    await settleExpiredPraises(mockApp);

    expect(sendDm).toHaveBeenCalledTimes(2);
    expect(prisma.praiseMessage.update).toHaveBeenCalledTimes(2);
  });

  it('falls back to "Someone" when initiator user record is not found', async () => {
    const praise = makePraise({ reactions: [] });
    vi.mocked(prisma.praiseMessage.findMany).mockResolvedValue([praise]);
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await settleExpiredPraises(mockApp);

    const [, , text] = vi.mocked(sendDm).mock.calls[0]!;
    expect(text).toContain('Someone praised you');
  });
});
