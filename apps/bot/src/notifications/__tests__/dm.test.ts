import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendDm, flushPendingMessages } from '../dm';

// Mock the @briqs/db module
vi.mock('@briqs/db', () => ({
  prisma: {
    userConversation: {
      findUnique: vi.fn(),
    },
    pendingMessage: {
      create: vi.fn(),
      findMany: vi.fn(),
      delete: vi.fn(),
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

  it('Test 1: queues message when no UserConversation exists for userId', async () => {
    vi.mocked(prisma.userConversation.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.pendingMessage.create).mockResolvedValue({} as any);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const promise = sendDm(mockApp as any, 'user-no-conv', 'Hello!');
    await vi.runAllTimersAsync();
    await promise;

    expect(prisma.pendingMessage.create).toHaveBeenCalledWith({
      data: { userId: 'user-no-conv', text: 'Hello!' },
    });
    expect(mockApp.send).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('Test 2: queues message when both send attempts throw', async () => {
    vi.mocked(prisma.userConversation.findUnique).mockResolvedValue({
      id: 'conv-1',
      userId: 'user-1',
      conversationId: 'conv-ref-123',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockApp.send.mockRejectedValue(new Error('Persistent error'));
    vi.mocked(prisma.pendingMessage.create).mockResolvedValue({} as any);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const promise = sendDm(mockApp as any, 'user-1', 'Hello!');
    await vi.runAllTimersAsync();
    await promise;

    expect(mockApp.send).toHaveBeenCalledTimes(2);
    expect(prisma.pendingMessage.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', text: 'Hello!' },
    });
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('Test 3: does NOT queue when first send succeeds', async () => {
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
    expect(prisma.pendingMessage.create).not.toHaveBeenCalled();
  });

  it('Test 4: does NOT queue when retry succeeds', async () => {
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
    expect(prisma.pendingMessage.create).not.toHaveBeenCalled();
  });
});

describe('flushPendingMessages', () => {
  let mockApp: { send: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockApp = { send: vi.fn() };
    vi.clearAllMocks();
  });

  it('Test 5: sends all queued messages in createdAt order and deletes each after successful send', async () => {
    const pending = [
      { id: 'msg-1', userId: 'user-1', text: 'First message', createdAt: new Date('2026-01-01T10:00:00Z') },
      { id: 'msg-2', userId: 'user-1', text: 'Second message', createdAt: new Date('2026-01-01T10:01:00Z') },
    ];
    vi.mocked(prisma.pendingMessage.findMany).mockResolvedValue(pending as any);
    mockApp.send.mockResolvedValue(undefined);
    vi.mocked(prisma.pendingMessage.delete).mockResolvedValue({} as any);

    const delivered = await flushPendingMessages(mockApp as any, 'user-1', 'conv-ref-123');

    expect(delivered).toBe(2);
    expect(mockApp.send).toHaveBeenNthCalledWith(1, 'conv-ref-123', { type: 'message', text: 'First message' });
    expect(mockApp.send).toHaveBeenNthCalledWith(2, 'conv-ref-123', { type: 'message', text: 'Second message' });
    expect(prisma.pendingMessage.delete).toHaveBeenCalledWith({ where: { id: 'msg-1' } });
    expect(prisma.pendingMessage.delete).toHaveBeenCalledWith({ where: { id: 'msg-2' } });
  });

  it('Test 6: stops flushing on first failure and does not delete the failed message', async () => {
    const pending = [
      { id: 'msg-1', userId: 'user-1', text: 'First message', createdAt: new Date('2026-01-01T10:00:00Z') },
      { id: 'msg-2', userId: 'user-1', text: 'Second message', createdAt: new Date('2026-01-01T10:01:00Z') },
    ];
    vi.mocked(prisma.pendingMessage.findMany).mockResolvedValue(pending as any);
    mockApp.send.mockRejectedValue(new Error('Send failed'));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const delivered = await flushPendingMessages(mockApp as any, 'user-1', 'conv-ref-123');

    expect(delivered).toBe(0);
    expect(mockApp.send).toHaveBeenCalledOnce();
    expect(prisma.pendingMessage.delete).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
