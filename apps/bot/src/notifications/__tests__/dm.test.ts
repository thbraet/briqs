import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendDm } from '../dm';

// Mock the @briqs/db module
vi.mock('@briqs/db', () => ({
  prisma: {
    userConversation: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from '@briqs/db';

describe('sendDm', () => {
  let mockApp: { send: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockApp = { send: vi.fn() };
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends DM to user with valid conversation record', async () => {
    vi.mocked(prisma.userConversation.findUnique).mockResolvedValue({
      id: 'conv-1',
      userId: 'user-1',
      conversationId: 'conv-ref-123',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockApp.send.mockResolvedValue(undefined);

    const promise = sendDm(mockApp as any, 'user-1', 'Hello!');
    await vi.runAllTimersAsync();
    await promise;

    expect(mockApp.send).toHaveBeenCalledOnce();
    expect(mockApp.send).toHaveBeenCalledWith('conv-ref-123', { type: 'message', text: 'Hello!' });
  });

  it('returns without error when user has no conversation record', async () => {
    vi.mocked(prisma.userConversation.findUnique).mockResolvedValue(null);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const promise = sendDm(mockApp as any, 'unknown-user', 'Hello!');
    await vi.runAllTimersAsync();
    await promise;

    expect(mockApp.send).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('unknown-user'));
    warnSpy.mockRestore();
  });

  it('retries once when first attempt fails and retry succeeds', async () => {
    vi.mocked(prisma.userConversation.findUnique).mockResolvedValue({
      id: 'conv-1',
      userId: 'user-1',
      conversationId: 'conv-ref-123',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockApp.send
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(undefined);

    const promise = sendDm(mockApp as any, 'user-1', 'Hello!');
    await vi.runAllTimersAsync();
    await promise;

    expect(mockApp.send).toHaveBeenCalledTimes(2);
  });

  it('logs error when both attempts fail and does not throw', async () => {
    vi.mocked(prisma.userConversation.findUnique).mockResolvedValue({
      id: 'conv-1',
      userId: 'user-1',
      conversationId: 'conv-ref-123',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockApp.send.mockRejectedValue(new Error('Persistent error'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const promise = sendDm(mockApp as any, 'user-1', 'Hello!');
    await vi.runAllTimersAsync();
    await promise;

    expect(mockApp.send).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
