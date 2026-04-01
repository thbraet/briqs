import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock @briqs/db (prisma)
vi.mock('@briqs/db', () => ({
  prisma: {
    groupMembership: {
      findMany: vi.fn(),
    },
  },
}));

// Mock @briqs/services
vi.mock('@briqs/services', () => ({
  recordConversion: vi.fn(),
  getReceivedBalance: vi.fn(),
}));

// Mock pending-selection state
vi.mock('../../state/pending-selection', () => ({
  setPending: vi.fn(),
  getPending: vi.fn(),
  clearPending: vi.fn(),
}));

import { prisma } from '@briqs/db';
import { recordConversion, getReceivedBalance } from '@briqs/services';
import { setPending } from '../../state/pending-selection';
import { handleConvert, executeConvert } from '../convert';

const makeActivity = (text: string, userId = 'user-1') => ({
  from: { id: userId },
  text,
  id: 'activity-123',
});

const makeGroup = (id: string, name: string) => ({
  id: 'm-' + id,
  userId: 'user-1',
  groupId: id,
  group: { id, name, dailyAllocation: 5, createdAt: new Date(), updatedAt: new Date() },
  hasReceivedFirstBriq: false,
  nudgeSentAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('handleConvert', () => {
  let mockSend: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockSend = vi.fn();
    vi.clearAllMocks();
  });

  it('executes conversion and replies with confirmation for single group', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      makeGroup('grp-1', 'Design Team') as any,
    ]);
    vi.mocked(recordConversion).mockResolvedValue({ convertOut: {}, convertIn: {} } as any);

    await handleConvert(makeActivity('/convert 5') as any, mockSend);

    expect(recordConversion).toHaveBeenCalledWith(
      { userId: 'user-1', groupId: 'grp-1', amount: 5 },
      'activity-123',
    );
    expect(mockSend).toHaveBeenCalledWith('Done! 5 received briqs converted to giveable briqs.');
  });

  it('replies with insufficient balance message when conversion fails', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      makeGroup('grp-1', 'Design Team') as any,
    ]);
    vi.mocked(recordConversion).mockRejectedValue(new Error('INSUFFICIENT_RECEIVED_BALANCE'));

    await handleConvert(makeActivity('/convert 5') as any, mockSend);

    expect(mockSend).toHaveBeenCalledOnce();
    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain("You don't have enough received briqs to convert 5");
    expect(reply).toContain('/status');
  });

  it('replies with syntax error for missing number', async () => {
    await handleConvert(makeActivity('/convert') as any, mockSend);

    expect(mockSend).toHaveBeenCalledWith('Almost! Try: /convert 5');
    expect(prisma.groupMembership.findMany).not.toHaveBeenCalled();
  });

  it('replies with syntax error for non-numeric argument', async () => {
    await handleConvert(makeActivity('/convert abc') as any, mockSend);

    expect(mockSend).toHaveBeenCalledWith('Almost! Try: /convert 5');
  });

  it('replies with syntax error for zero amount', async () => {
    await handleConvert(makeActivity('/convert 0') as any, mockSend);

    expect(mockSend).toHaveBeenCalledWith('Almost! Try: /convert 5');
  });

  it('shows numbered group selection and calls setPending for multiple groups', async () => {
    vi.mocked(prisma.groupMembership.findMany).mockResolvedValue([
      makeGroup('grp-1', 'Design Team') as any,
      makeGroup('grp-2', 'Eng Squad') as any,
    ]);
    vi.mocked(getReceivedBalance).mockResolvedValueOnce(12).mockResolvedValueOnce(3);

    await handleConvert(makeActivity('/convert 5') as any, mockSend);

    expect(setPending).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        command: 'convert',
        senderId: 'user-1',
        amount: 5,
      }),
    );
    expect(mockSend).toHaveBeenCalledOnce();
    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain('Which group?');
    expect(reply).toContain('1. Design Team');
    expect(reply).toContain('2. Eng Squad');
  });
});

describe('executeConvert', () => {
  let mockSend: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockSend = vi.fn();
    vi.clearAllMocks();
  });

  it('replies with confirmation on successful conversion', async () => {
    vi.mocked(recordConversion).mockResolvedValue({ convertOut: {}, convertIn: {} } as any);

    await executeConvert(mockSend, 'user-1', 'grp-1', 'Design Team', 5, 'act-1');

    expect(mockSend).toHaveBeenCalledWith('Done! 5 received briqs converted to giveable briqs.');
  });

  it('replies with confirmation when recordConversion returns null (idempotent)', async () => {
    vi.mocked(recordConversion).mockResolvedValue(null);

    await executeConvert(mockSend, 'user-1', 'grp-1', 'Design Team', 3, 'act-1');

    expect(mockSend).toHaveBeenCalledWith('Done! 3 received briqs converted to giveable briqs.');
  });

  it('replies with insufficient balance error on INSUFFICIENT_RECEIVED_BALANCE', async () => {
    vi.mocked(recordConversion).mockRejectedValue(new Error('INSUFFICIENT_RECEIVED_BALANCE'));

    await executeConvert(mockSend, 'user-1', 'grp-1', 'Design Team', 10, 'act-1');

    const reply: string = mockSend.mock.calls[0][0];
    expect(reply).toContain("You don't have enough received briqs to convert 10");
    expect(reply).toContain('/status');
  });
});
