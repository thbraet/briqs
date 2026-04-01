import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handlePraise, handlePraiseReaction } from '../praise';

// ---- Mocks ----

vi.mock('@briqs/db', () => ({
  prisma: {
    groupMembership: {
      findMany: vi.fn(),
    },
    group: {
      update: vi.fn(),
    },
    praiseMessage: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('@briqs/services', () => ({
  recordPraiseGive: vi.fn(),
  recordReactionBriq: vi.fn(),
  getGiveableBalance: vi.fn(),
}));

vi.mock('../../notifications/dm', () => ({
  sendDm: vi.fn(),
}));

vi.mock('../../parsing/praise-parser', () => ({
  parsePraiseCommand: vi.fn(),
}));

vi.mock('@microsoft/teams.cards', () => {
  function AdaptiveCard(...body: any[]) {
    (this as any).type = 'AdaptiveCard';
    (this as any).body = body;
    (this as any).version = '1.5';
  }
  function TextBlock(text: string, opts?: any) {
    (this as any).type = 'TextBlock';
    (this as any).text = text;
    Object.assign(this as any, opts ?? {});
  }
  function ColumnSet(...args: any[]) {
    (this as any).type = 'ColumnSet';
    (this as any).columns = args;
  }
  function Column(...items: any[]) {
    (this as any).type = 'Column';
    (this as any).items = items;
  }
  return {
    AdaptiveCard: vi.fn().mockImplementation(function (...args: any[]) { AdaptiveCard.apply(this, args); }),
    TextBlock: vi.fn().mockImplementation(function (...args: any[]) { TextBlock.apply(this, args as any); }),
    ColumnSet: vi.fn().mockImplementation(function (...args: any[]) { ColumnSet.apply(this, args); }),
    Column: vi.fn().mockImplementation(function (...args: any[]) { Column.apply(this, args); }),
  };
});

vi.mock('@microsoft/teams.api', () => {
  function MessageActivity() {
    (this as any).addCard = vi.fn().mockReturnThis();
  }
  return {
    MessageActivity: vi.fn().mockImplementation(function () { MessageActivity.apply(this); }),
  };
});

// ---- Helpers ----

import { prisma } from '@briqs/db';
import { recordPraiseGive, recordReactionBriq, getGiveableBalance } from '@briqs/services';
import { sendDm } from '../../notifications/dm';
import { parsePraiseCommand } from '../../parsing/praise-parser';

const mockApp = {
  send: vi.fn(),
} as any;

function makeSend() {
  const messages: string[] = [];
  const send = vi.fn(async (text: string) => {
    messages.push(text);
  });
  (send as any).messages = messages;
  return send;
}

function makeActivity(overrides: Partial<any> = {}): any {
  return {
    id: 'activity-id-1',
    text: '/praise @Alice for crushing the demo',
    from: { id: 'sender-1', name: 'Bob Smith' },
    entities: [
      {
        type: 'mention',
        mentioned: { id: 'recipient-1', name: 'Alice Johnson' },
        text: '@Alice',
      },
    ],
    conversation: {
      id: 'channel-conv-1',
      conversationType: 'channel',
    },
    ...overrides,
  };
}

function singleGroupMembership(customEmoji?: string) {
  return [
    {
      userId: 'sender-1',
      groupId: 'group-1',
      group: {
        id: 'group-1',
        name: 'Design Team',
        praiseWindowMinutes: 240,
        customEmoji: customEmoji ?? null,
        summaryChannelConversationId: null,
      },
    },
    {
      userId: 'recipient-1',
      groupId: 'group-1',
      group: {
        id: 'group-1',
        name: 'Design Team',
        praiseWindowMinutes: 240,
        customEmoji: customEmoji ?? null,
        summaryChannelConversationId: null,
      },
    },
  ];
}

function makeParsedPraise(overrides: Partial<any> = {}) {
  return {
    recipientMention: 'Alice',
    reason: 'crushing the demo',
    ...overrides,
  };
}

function makePraiseMessage(overrides: Partial<any> = {}) {
  return {
    id: 'praise-1',
    teamsMessageId: 'teams-msg-1',
    groupId: 'group-1',
    initiatorId: 'sender-1',
    recipientId: 'recipient-1',
    reason: 'crushing the demo',
    windowClosesAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
    group: { id: 'group-1', name: 'Design Team', praiseWindowMinutes: 240 },
    ...overrides,
  };
}

function makeReactionActivity(overrides: Partial<any> = {}): any {
  return {
    replyToId: 'teams-msg-1',
    from: { id: 'reactor-1', name: 'Charlie Brown' },
    reactionsAdded: [{ type: 'like' }],
    ...overrides,
  };
}

// ---- Tests ----

describe('handlePraise', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApp.send.mockResolvedValue({ id: 'sent-msg-1' });
    (prisma.praiseMessage.create as any).mockResolvedValue({ id: 'praise-1' });
    (prisma.group.update as any).mockResolvedValue({});
  });

  // 1. DM context rejected
  it('DM context → rejects with friendly redirect message and posts no card', async () => {
    const send = makeSend();
    const activity = makeActivity({
      conversation: { id: 'dm-conv-1', conversationType: 'personal' },
    });

    await handlePraise(mockApp, activity, send);

    expect(send).toHaveBeenCalledWith(
      'Praise is meant for the group! Head to a channel where the bot is active and try again.',
    );
    expect(mockApp.send).not.toHaveBeenCalled();
    expect(recordPraiseGive).not.toHaveBeenCalled();
  });

  // 2. Bad syntax
  it('bad syntax (parsePraiseCommand returns null) → replies with usage hint', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(null);

    await handlePraise(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(
      'Try: `/praise @Alice for [reason]` — the `for` and a reason are required.',
    );
    expect(recordPraiseGive).not.toHaveBeenCalled();
  });

  // 3. Unknown recipient (mention not found)
  it('recipient mention not found in entities → sends not found error', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise({ recipientMention: 'Dave' }));
    // No matching mention entity
    const activity = makeActivity({ entities: [] });

    await handlePraise(mockApp, activity, send);

    expect(send).toHaveBeenCalledWith(
      expect.stringContaining("Can't find"),
    );
    expect(recordPraiseGive).not.toHaveBeenCalled();
  });

  // 4. No shared group (zero memberships in common)
  it('no shared group → sends not found error', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue([
      { userId: 'sender-1', groupId: 'group-1', group: { id: 'group-1', name: 'Design Team', praiseWindowMinutes: 240, customEmoji: null, summaryChannelConversationId: null } },
    ]); // recipient not a member

    await handlePraise(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(expect.stringContaining("Can't find"));
    expect(recordPraiseGive).not.toHaveBeenCalled();
  });

  // 5. Insufficient balance
  it('initiator has 0 giveable balance → rejects with allocation error', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(0);

    await handlePraise(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(
      "You've used all your briqs for today — they refresh at midnight! Consider saving one for a praise tomorrow.",
    );
    expect(recordPraiseGive).not.toHaveBeenCalled();
    expect(mockApp.send).not.toHaveBeenCalled();
  });

  // 6. INSUFFICIENT_BALANCE thrown by recordPraiseGive
  it('recordPraiseGive throws INSUFFICIENT_BALANCE → sends allocation error', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(2);
    (recordPraiseGive as any).mockRejectedValue(new Error('INSUFFICIENT_BALANCE'));

    await handlePraise(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(
      "You've used all your briqs for today — they refresh at midnight! Consider saving one for a praise tomorrow.",
    );
  });

  // 7. Successful praise → posts card, creates PraiseMessage, seeds summary channel, replies Done!
  it('successful praise → posts Adaptive Card, creates PraiseMessage record, replies Done!', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(3);
    (recordPraiseGive as any).mockResolvedValue({ debit: {}, credit: {} });

    await handlePraise(mockApp, makeActivity(), send);

    // Posts card to channel
    expect(mockApp.send).toHaveBeenCalledWith('channel-conv-1', expect.anything());
    // Creates PraiseMessage with correct teamsMessageId
    expect(prisma.praiseMessage.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          teamsMessageId: 'sent-msg-1',
          groupId: 'group-1',
          initiatorId: 'sender-1',
          recipientId: 'recipient-1',
          reason: 'crushing the demo',
        }),
      }),
    );
    // Seeds summaryChannelConversationId since it was null
    expect(prisma.group.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ summaryChannelConversationId: 'channel-conv-1' }),
      }),
    );
    // Replies to initiator
    expect(send).toHaveBeenCalledWith(
      expect.stringContaining('Done! Your praise for Alice'),
    );
  });

  // 8. Custom emoji used when group has one
  it('group has customEmoji → card uses customEmoji, not default 🧱', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership('⭐'));
    (getGiveableBalance as any).mockResolvedValue(3);
    (recordPraiseGive as any).mockResolvedValue({ debit: {}, credit: {} });

    const { AdaptiveCard } = await import('@microsoft/teams.cards');
    (AdaptiveCard as any).mockClear();

    await handlePraise(mockApp, makeActivity(), send);

    // The card is constructed — verify customEmoji was used (check TextBlock calls)
    const { TextBlock } = await import('@microsoft/teams.cards');
    const firstCallText = (TextBlock as any).mock.calls[0]?.[0] as string;
    expect(firstCallText).toContain('⭐');
    expect(firstCallText).not.toContain('🧱');
  });

  // 9. No customEmoji → card uses default 🧱
  it('group has no customEmoji → card uses default 🧱 brick emoji', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership()); // null customEmoji
    (getGiveableBalance as any).mockResolvedValue(3);
    (recordPraiseGive as any).mockResolvedValue({ debit: {}, credit: {} });

    const { TextBlock } = await import('@microsoft/teams.cards');
    (TextBlock as any).mockClear();

    await handlePraise(mockApp, makeActivity(), send);

    const firstCallText = (TextBlock as any).mock.calls[0]?.[0] as string;
    expect(firstCallText).toContain('🧱');
  });

  // 10. PraiseMessage.windowClosesAt set to now + praiseWindowMinutes
  it('PraiseMessage.windowClosesAt is set to now + group.praiseWindowMinutes', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(3);
    (recordPraiseGive as any).mockResolvedValue({ debit: {}, credit: {} });

    const before = Date.now();
    await handlePraise(mockApp, makeActivity(), send);
    const after = Date.now();

    const createCall = (prisma.praiseMessage.create as any).mock.calls[0][0];
    const windowClosesAt: Date = createCall.data.windowClosesAt;
    const expectedMin = before + 240 * 60 * 1000;
    const expectedMax = after + 240 * 60 * 1000;

    expect(windowClosesAt.getTime()).toBeGreaterThanOrEqual(expectedMin);
    expect(windowClosesAt.getTime()).toBeLessThanOrEqual(expectedMax);
  });

  // 11. No seed when summaryChannelConversationId already set
  it('summaryChannelConversationId already set → group.update NOT called', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    const memberships = singleGroupMembership();
    // Set summaryChannelConversationId so seeding is skipped
    memberships[0].group.summaryChannelConversationId = 'existing-channel';
    memberships[1].group.summaryChannelConversationId = 'existing-channel';
    (prisma.groupMembership.findMany as any).mockResolvedValue(memberships);
    (getGiveableBalance as any).mockResolvedValue(3);
    (recordPraiseGive as any).mockResolvedValue({ debit: {}, credit: {} });

    await handlePraise(mockApp, makeActivity(), send);

    expect(prisma.group.update).not.toHaveBeenCalled();
  });

  // 12. Idempotent retry (recordPraiseGive returns null) → still replies Done!
  it('recordPraiseGive returns null (idempotent retry) → still replies Done!', async () => {
    const send = makeSend();
    (parsePraiseCommand as any).mockReturnValue(makeParsedPraise());
    (prisma.groupMembership.findMany as any).mockResolvedValue(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(3);
    (recordPraiseGive as any).mockResolvedValue(null);

    await handlePraise(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(expect.stringContaining('Done! Your praise for Alice'));
  });
});

describe('handlePraiseReaction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Unknown message (no PraiseMessage found) → silently ignored
  it('reaction on non-praise message → returns silently, no DM', async () => {
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(null);

    await handlePraiseReaction(mockApp, makeReactionActivity());

    expect(recordReactionBriq).not.toHaveBeenCalled();
    expect(sendDm).not.toHaveBeenCalled();
  });

  // 2. Window closed → silently ignored
  it('reaction after window closed → returns silently, no DM', async () => {
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(
      makePraiseMessage({ windowClosesAt: new Date(Date.now() - 1000) }), // closed 1s ago
    );

    await handlePraiseReaction(mockApp, makeReactionActivity());

    expect(recordReactionBriq).not.toHaveBeenCalled();
    expect(sendDm).not.toHaveBeenCalled();
  });

  // 3. Self-reaction (initiator reacts) → silently ignored
  it('reactor is initiator → returns silently, no DM', async () => {
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(makePraiseMessage());
    // reactor-1 is not the initiator (sender-1), so use initiatorId as the reactor
    const activity = makeReactionActivity({ from: { id: 'sender-1', name: 'Bob Smith' } });

    await handlePraiseReaction(mockApp, activity);

    expect(recordReactionBriq).not.toHaveBeenCalled();
    expect(sendDm).not.toHaveBeenCalled();
  });

  // 4. Duplicate reaction → silently ignored
  it('duplicate reaction (recordReactionBriq returns duplicate:true) → returns silently', async () => {
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(makePraiseMessage());
    (recordReactionBriq as any).mockResolvedValue({ duplicate: true });

    await handlePraiseReaction(mockApp, makeReactionActivity());

    expect(sendDm).not.toHaveBeenCalled();
  });

  // 5. Exhausted allocation reactor → receives private DM warning, briq NOT credited
  it('reactor has 0 allocation (credited:false) → sends private DM warning', async () => {
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(makePraiseMessage());
    (recordReactionBriq as any).mockResolvedValue({ credited: false });

    await handlePraiseReaction(mockApp, makeReactionActivity());

    expect(sendDm).toHaveBeenCalledWith(
      mockApp,
      'reactor-1',
      "You're out of briqs for today — they refresh at midnight! Your reaction shows support even without a briq.",
    );
  });

  // 6. Successful reaction → NO confirmation message (PRSE-06)
  it('successful reaction (credited:true) → NO message sent to anyone', async () => {
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(makePraiseMessage());
    (recordReactionBriq as any).mockResolvedValue({ credited: true });

    await handlePraiseReaction(mockApp, makeReactionActivity());

    expect(sendDm).not.toHaveBeenCalled();
    expect(mockApp.send).not.toHaveBeenCalled();
  });

  // 7. Missing replyToId → returns silently
  it('no replyToId in activity → returns silently', async () => {
    await handlePraiseReaction(mockApp, makeReactionActivity({ replyToId: undefined }));

    expect(prisma.praiseMessage.findUnique).not.toHaveBeenCalled();
    expect(recordReactionBriq).not.toHaveBeenCalled();
  });

  // 8. Empty reactionsAdded → returns silently
  it('empty reactionsAdded → returns silently', async () => {
    await handlePraiseReaction(mockApp, makeReactionActivity({ reactionsAdded: [] }));

    expect(prisma.praiseMessage.findUnique).not.toHaveBeenCalled();
    expect(recordReactionBriq).not.toHaveBeenCalled();
  });

  // 9. Missing from.id → returns silently
  it('no reactor id → returns silently', async () => {
    await handlePraiseReaction(mockApp, makeReactionActivity({ from: undefined }));

    expect(prisma.praiseMessage.findUnique).not.toHaveBeenCalled();
    expect(recordReactionBriq).not.toHaveBeenCalled();
  });

  // 10. recordReactionBriq called with correct args on success
  it('successful reaction → recordReactionBriq called with correct praiseId, reactorId, recipientId, groupId', async () => {
    const praise = makePraiseMessage();
    (prisma.praiseMessage.findUnique as any).mockResolvedValue(praise);
    (recordReactionBriq as any).mockResolvedValue({ credited: true });

    await handlePraiseReaction(mockApp, makeReactionActivity());

    expect(recordReactionBriq).toHaveBeenCalledWith({
      praiseId: 'praise-1',
      reactorId: 'reactor-1',
      recipientId: 'recipient-1',
      groupId: 'group-1',
    });
  });
});
