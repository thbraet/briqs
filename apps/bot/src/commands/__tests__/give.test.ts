import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handleGive, handleGroupSelection } from '../give';

// ---- Mocks ----

vi.mock('@briqs/db', () => ({
  prisma: {
    groupMembership: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    group: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('@briqs/services', () => ({
  recordGive: vi.fn(),
  getGiveableBalance: vi.fn(),
}));

vi.mock('../../notifications/dm', () => ({
  sendDm: vi.fn(),
}));

vi.mock('../../state/pending-selection', () => ({
  setPending: vi.fn(),
  getPending: vi.fn(),
  clearPending: vi.fn(),
}));

// ---- Helpers ----

import { prisma } from '@briqs/db';
import { recordGive, getGiveableBalance } from '@briqs/services';
import { sendDm } from '../../notifications/dm';
import { setPending, getPending, clearPending } from '../../state/pending-selection';

const mockApp = {} as any;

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
    text: '/give 3 to @Alice for helping out',
    from: { id: 'sender-1', name: 'Bob Smith' },
    entities: [
      {
        type: 'mention',
        mentioned: { id: 'recipient-1', name: 'Alice Johnson' },
        text: '@Alice',
      },
    ],
    ...overrides,
  };
}

/** A single shared group membership result */
function singleGroupMembership() {
  return [
    { userId: 'sender-1', groupId: 'group-1', group: { id: 'group-1', name: 'Design Team' } },
    { userId: 'recipient-1', groupId: 'group-1', group: { id: 'group-1', name: 'Design Team' } },
  ];
}

/** Two shared group memberships */
function multiGroupMembership() {
  return [
    { userId: 'sender-1', groupId: 'group-1', group: { id: 'group-1', name: 'Design Team' } },
    { userId: 'sender-1', groupId: 'group-2', group: { id: 'group-2', name: 'Eng Squad' } },
    { userId: 'recipient-1', groupId: 'group-1', group: { id: 'group-1', name: 'Design Team' } },
    { userId: 'recipient-1', groupId: 'group-2', group: { id: 'group-2', name: 'Eng Squad' } },
  ];
}

function membershipRecord(hasReceivedFirstBriq = false, nudgeSentAt: Date | null = null) {
  return { id: 'mem-1', userId: 'recipient-1', groupId: 'group-1', hasReceivedFirstBriq, nudgeSentAt };
}

// ---- Tests ----

describe('handleGive', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // 1. Valid give single group with reason
  it('valid give single group with reason -> sends Done! confirmation and recipient DM', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockResolvedValue({ debit: {}, credit: {} });
    (prisma.groupMembership.findUnique as any).mockResolvedValue(membershipRecord(true));

    await handleGive(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(expect.stringContaining('Done! Alice got 3 briqs.'));
    expect(sendDm).toHaveBeenCalledWith(
      mockApp,
      'recipient-1',
      expect.stringContaining('Bob just sent you 3 briqs'),
    );
  });

  // 2. Valid give without reason
  it('valid give without reason -> confirmation omits reason, DM omits reason', async () => {
    const send = makeSend();
    const activity = makeActivity({ text: '/give 3 to @Alice' });
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockResolvedValue({ debit: {}, credit: {} });
    (prisma.groupMembership.findUnique as any).mockResolvedValue(membershipRecord(true));

    await handleGive(mockApp, activity, send);

    const confirmText = (send as any).mock.calls[0][0] as string;
    expect(confirmText).toContain('Done! Alice got 3 briqs.');
    expect(confirmText).not.toContain('"');

    const dmText = (sendDm as any).mock.calls[0][2] as string;
    expect(dmText).toContain('Bob just sent you 3 briqs');
    expect(dmText).not.toContain('"');
  });

  // 3. Insufficient balance
  it('insufficient balance -> sends refresh error message', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockRejectedValue(new Error('INSUFFICIENT_BALANCE'));

    await handleGive(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(
      "You've used all your briqs for today — they refresh at midnight!",
    );
    expect(sendDm).not.toHaveBeenCalled();
  });

  // 4. Multiple shared groups -> numbered list + setPending called with command='give'
  it('multiple shared groups -> sends numbered group list and calls setPending with command=give', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(multiGroupMembership());
    (getGiveableBalance as any)
      .mockResolvedValueOnce(7) // group-1
      .mockResolvedValueOnce(2); // group-2

    await handleGive(mockApp, makeActivity(), send);

    const msg = (send as any).mock.calls[0][0] as string;
    expect(msg).toContain('Which group should this come from? Reply with a number.');
    expect(msg).toContain('1. Design Team — 7 to give');
    expect(msg).toContain('2. Eng Squad — 2 to give');

    expect(setPending).toHaveBeenCalledWith(
      'sender-1',
      expect.objectContaining({ command: 'give' }),
    );
    expect(recordGive).not.toHaveBeenCalled();
  });

  // 8. Bad syntax / incomplete command
  it('bad syntax -> sends ONBD-02 error', async () => {
    const send = makeSend();
    const activity = makeActivity({ text: '/give' });

    await handleGive(mockApp, activity, send);

    expect(send).toHaveBeenCalledWith('Almost! Try: /give 3 to @person for helping out');
  });

  // 9. Unknown recipient (no matching mention entity)
  it('unknown recipient (no mention entity) -> sends not found error', async () => {
    const send = makeSend();
    const activity = makeActivity({ entities: [] });

    await handleGive(mockApp, activity, send);

    expect(send).toHaveBeenCalledWith(
      expect.stringContaining("I couldn't find @"),
    );
  });

  // 10. First briq received -> sends first-briq DM, not regular DM
  it('first briq received -> sends first-briq DM starting with "Your first briq!"', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockResolvedValue({ debit: {}, credit: {} });
    (prisma.groupMembership.findUnique as any).mockResolvedValue(membershipRecord(false));
    (prisma.groupMembership.update as any).mockResolvedValue({});

    vi.useFakeTimers();

    await handleGive(mockApp, makeActivity(), send);

    const dmText = (sendDm as any).mock.calls[0][2] as string;
    expect(dmText).toContain('Your first briq!');
    expect(prisma.groupMembership.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ hasReceivedFirstBriq: true }),
      }),
    );
  });

  // 11. First briq received -> nudge fires after 30s
  it('first briq received -> nudge fires after 30 seconds', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockResolvedValue({ debit: {}, credit: {} });
    // First call: findUnique returns flag=false (triggers first-briq)
    // Second call (inside nudge): findUnique to check nudgeSentAt
    (prisma.groupMembership.findUnique as any)
      .mockResolvedValueOnce(membershipRecord(false, null))
      .mockResolvedValueOnce(membershipRecord(false, null)); // nudge guard check
    (prisma.groupMembership.update as any).mockResolvedValue({});
    (getGiveableBalance as any).mockResolvedValue(5); // for nudge balance

    vi.useFakeTimers();

    await handleGive(mockApp, makeActivity(), send);

    expect(sendDm).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30_000);

    expect(sendDm).toHaveBeenCalledTimes(2);
    const nudgeText = (sendDm as any).mock.calls[1][2] as string;
    expect(nudgeText).toContain('Psst — you have');
  });

  // 12. Subsequent briq (hasReceivedFirstBriq=true) -> regular DM, no nudge
  it('subsequent briq (hasReceivedFirstBriq=true) -> sends regular DM, no nudge scheduled', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockResolvedValue({ debit: {}, credit: {} });
    (prisma.groupMembership.findUnique as any).mockResolvedValue(membershipRecord(true));

    vi.useFakeTimers();

    await handleGive(mockApp, makeActivity(), send);

    await vi.advanceTimersByTimeAsync(30_000);

    // Only one DM: regular notification
    expect(sendDm).toHaveBeenCalledTimes(1);
    const dmText = (sendDm as any).mock.calls[0][2] as string;
    expect(dmText).not.toContain('Your first briq!');
    expect(dmText).toContain('briqs');
  });

  // 13. Idempotent retry (recordGive returns null) -> still shows Done!
  it('recordGive returns null (idempotent retry) -> still sends Done! confirmation', async () => {
    const send = makeSend();
    (prisma.groupMembership.findMany as any).mockResolvedValueOnce(singleGroupMembership());
    (getGiveableBalance as any).mockResolvedValue(5);
    (recordGive as any).mockResolvedValue(null);
    (prisma.groupMembership.findUnique as any).mockResolvedValue(membershipRecord(true));

    await handleGive(mockApp, makeActivity(), send);

    expect(send).toHaveBeenCalledWith(expect.stringContaining('Done! Alice got 3 briqs.'));
  });
});

describe('handleGroupSelection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function makeSelectionActivity(text: string): any {
    return {
      id: 'activity-id-2',
      text,
      from: { id: 'sender-1', name: 'Bob Smith' },
      entities: [],
    };
  }

  function makePending() {
    return {
      command: 'give' as const,
      senderId: 'sender-1',
      recipientId: 'recipient-1',
      recipientName: 'Alice Johnson',
      amount: 3,
      reason: 'helping out',
      groups: [
        { id: 'group-1', name: 'Design Team', giveable: 7 },
        { id: 'group-2', name: 'Eng Squad', giveable: 2 },
      ],
      expiresAt: Date.now() + 60_000,
    };
  }

  // 5. Group selection with valid reply (command='give') -> give executed, clearPending called
  it('valid group selection (command=give) -> executes give and clears pending', async () => {
    const send = makeSend();
    (getPending as any).mockReturnValue(makePending());
    (recordGive as any).mockResolvedValue({ debit: {}, credit: {} });
    (prisma.groupMembership.findUnique as any).mockResolvedValue(membershipRecord(true));

    await handleGroupSelection(mockApp, makeSelectionActivity('1'), send);

    expect(clearPending).toHaveBeenCalledWith('sender-1');
    expect(recordGive).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 'group-1', amount: 3 }),
      'activity-id-2',
    );
    expect(send).toHaveBeenCalledWith(expect.stringContaining('Done! Alice got 3 briqs.'));
  });

  // 6. Group selection expired -> "That selection timed out..."
  it('no pending (expired) -> sends timeout error', async () => {
    const send = makeSend();
    (getPending as any).mockReturnValue(null);

    await handleGroupSelection(mockApp, makeSelectionActivity('1'), send);

    expect(send).toHaveBeenCalledWith('That selection timed out. Try your /give command again.');
    expect(recordGive).not.toHaveBeenCalled();
  });

  // 7. Invalid group selection reply -> "Reply with just the number..."
  it('invalid reply text -> sends invalid selection error', async () => {
    const send = makeSend();
    (getPending as any).mockReturnValue(makePending());

    await handleGroupSelection(mockApp, makeSelectionActivity('abc'), send);

    expect(send).toHaveBeenCalledWith(
      'Reply with just the number — 1, 2, 3... — to pick a group.',
    );
    expect(recordGive).not.toHaveBeenCalled();
  });

  // Additional: pending.command !== 'give' -> does not execute give
  it('pending command is not give -> does nothing', async () => {
    const send = makeSend();
    (getPending as any).mockReturnValue({ ...makePending(), command: 'convert' });

    await handleGroupSelection(mockApp, makeSelectionActivity('1'), send);

    expect(recordGive).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  // Out of range index
  it('out of range index -> sends invalid selection error', async () => {
    const send = makeSend();
    (getPending as any).mockReturnValue(makePending());

    await handleGroupSelection(mockApp, makeSelectionActivity('5'), send);

    expect(send).toHaveBeenCalledWith(
      'Reply with just the number — 1, 2, 3... — to pick a group.',
    );
  });
});
