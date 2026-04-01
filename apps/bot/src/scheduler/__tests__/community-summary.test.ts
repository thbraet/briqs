import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---- Mocks ----

vi.mock('@briqs/db', () => ({
  prisma: {
    summaryLog: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    ledgerEntry: {
      aggregate: vi.fn(),
      findMany: vi.fn(),
    },
    groupMembership: {
      findMany: vi.fn(),
    },
    group: {
      findMany: vi.fn(),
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

// ---- Imports ----

import { prisma } from '@briqs/db';
import { postCommunitySummary, scheduleGroupSummary } from '../community-summary';

type SummaryGroupData = {
  id: string;
  timezone: string;
  summaryTime: string | null;
  minSummaryThreshold: number;
  summaryChannelConversationId: string | null;
};

function makeGroup(overrides: Partial<SummaryGroupData> = {}): SummaryGroupData {
  return {
    id: 'group-1',
    timezone: 'Europe/Amsterdam',
    summaryTime: '09:00',
    minSummaryThreshold: 5,
    summaryChannelConversationId: 'channel-conv-1',
    ...overrides,
  };
}

const mockApp = {
  send: vi.fn(),
} as any;

describe('postCommunitySummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // No recent summary by default
    vi.mocked(prisma.summaryLog.findFirst).mockResolvedValue(null);
    // Default: total briqs = 14
    vi.mocked(prisma.ledgerEntry.aggregate).mockResolvedValue({
      _sum: { amount: 14 },
    } as any);
    // Default: 2 reasons
    vi.mocked(prisma.ledgerEntry.findMany).mockResolvedValue([
      { reason: 'crushing the demo' },
      { reason: 'helping debug the API' },
    ] as any);
    // No members (no name stripping needed)
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([]);
    vi.mocked(prisma.summaryLog.create).mockResolvedValue({} as any);
  });

  it('posts summary with reasons when 14 briqs and 2 reasons provided', async () => {
    const group = makeGroup();
    await postCommunitySummary(group, mockApp);

    expect(mockApp.send).toHaveBeenCalledOnce();
    const [channelId, message] = mockApp.send.mock.calls[0]!;
    expect(channelId).toBe('channel-conv-1');
    expect(message.text).toBe(
      'Today, 14 briqs were shared across the team. Reasons included: crushing the demo, helping debug the API.\n\nKeep it going!',
    );
  });

  it('does not post when totalBriqs is below minSummaryThreshold', async () => {
    vi.mocked(prisma.ledgerEntry.aggregate).mockResolvedValue({
      _sum: { amount: 3 },
    } as any);
    const group = makeGroup({ minSummaryThreshold: 5 });

    await postCommunitySummary(group, mockApp);

    expect(mockApp.send).not.toHaveBeenCalled();
    expect(prisma.summaryLog.create).not.toHaveBeenCalled();
  });

  it('omits reasons block when no reasons provided', async () => {
    vi.mocked(prisma.ledgerEntry.aggregate).mockResolvedValue({
      _sum: { amount: 8 },
    } as any);
    vi.mocked(prisma.ledgerEntry.findMany).mockResolvedValue([]);
    const group = makeGroup();

    await postCommunitySummary(group, mockApp);

    const [, message] = mockApp.send.mock.calls[0]!;
    expect(message.text).toBe(
      'Today, 8 briqs were shared across the team.\n\nKeep it going!',
    );
  });

  it('strips member display names from reasons', async () => {
    vi.mocked(prisma.ledgerEntry.findMany).mockResolvedValue([
      { reason: 'Alice helped me with the deployment' },
    ] as any);
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      { user: { displayName: 'Alice' } },
      { user: { displayName: 'Bob' } },
    ] as any);
    const group = makeGroup();

    await postCommunitySummary(group, mockApp);

    const [, message] = mockApp.send.mock.calls[0]!;
    expect(message.text).not.toContain('Alice');
  });

  it('creates SummaryLog record after posting', async () => {
    const group = makeGroup();
    await postCommunitySummary(group, mockApp);

    expect(prisma.summaryLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          groupId: 'group-1',
          totalBriqs: 14,
        }),
      }),
    );
  });

  it('does not post duplicate summary when SummaryLog exists within 23 hours', async () => {
    vi.mocked(prisma.summaryLog.findFirst).mockResolvedValue({
      id: 'log-1',
      groupId: 'group-1',
      totalBriqs: 10,
      postedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
    } as any);
    const group = makeGroup();

    await postCommunitySummary(group, mockApp);

    expect(mockApp.send).not.toHaveBeenCalled();
    expect(prisma.summaryLog.create).not.toHaveBeenCalled();
  });

  it('truncates reasons longer than 50 chars with ellipsis', async () => {
    const longReason = 'a'.repeat(60);
    vi.mocked(prisma.ledgerEntry.findMany).mockResolvedValue([
      { reason: longReason },
    ] as any);
    const group = makeGroup();

    await postCommunitySummary(group, mockApp);

    const [, message] = mockApp.send.mock.calls[0]!;
    // 50 chars + '...' = 53 chars
    expect(message.text).toContain('a'.repeat(50) + '...');
    expect(message.text).not.toContain('a'.repeat(51));
  });

  it('filters out reasons that become empty after name stripping', async () => {
    // A reason that contains only a name — after stripping it becomes empty
    vi.mocked(prisma.ledgerEntry.findMany).mockResolvedValue([
      { reason: 'Alice' },
      { reason: 'valid reason' },
    ] as any);
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      { user: { displayName: 'Alice' } },
    ] as any);
    const group = makeGroup();

    await postCommunitySummary(group, mockApp);

    const [, message] = mockApp.send.mock.calls[0]!;
    expect(message.text).not.toContain('Alice');
    expect(message.text).toContain('valid reason');
  });
});

describe('scheduleGroupSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('schedules cron at correct time from summaryTime and timezone', async () => {
    const cron = await import('node-cron');
    const group = makeGroup({ summaryTime: '17:00', timezone: 'Europe/Amsterdam' });

    scheduleGroupSummary(group, mockApp);

    expect(cron.default.schedule).toHaveBeenCalledWith(
      '0 17 * * *',
      expect.any(Function),
      expect.objectContaining({ timezone: 'Europe/Amsterdam' }),
    );
  });

  it('does not schedule when summaryTime is null', async () => {
    const cron = await import('node-cron');
    const group = makeGroup({ summaryTime: null });

    scheduleGroupSummary(group, mockApp);

    expect(cron.default.schedule).not.toHaveBeenCalled();
  });

  it('does not schedule when summaryChannelConversationId is null', async () => {
    const cron = await import('node-cron');
    const group = makeGroup({ summaryChannelConversationId: null });

    scheduleGroupSummary(group, mockApp);

    expect(cron.default.schedule).not.toHaveBeenCalled();
  });
});
