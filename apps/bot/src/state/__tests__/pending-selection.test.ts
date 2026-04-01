import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setPending, getPending, clearPending } from '../pending-selection';

describe('pending-selection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    // Clean up any pending state between tests
    clearPending('user-1');
    clearPending('user-2');
  });

  it('stores and retrieves a give command', () => {
    setPending('user-1', {
      command: 'give',
      senderId: 'user-1',
      recipientId: 'user-2',
      recipientName: 'Alice',
      amount: 3,
      reason: 'great help',
      groups: [{ id: 'grp-1', name: 'Team A', giveable: 10 }],
    });

    const result = getPending('user-1');
    expect(result).not.toBeNull();
    expect(result!.command).toBe('give');
    expect(result!.recipientId).toBe('user-2');
    expect(result!.recipientName).toBe('Alice');
    expect(result!.amount).toBe(3);
  });

  it('stores and retrieves a convert command', () => {
    setPending('user-2', {
      command: 'convert',
      senderId: 'user-2',
      amount: 5,
      groups: [{ id: 'grp-1', name: 'Team A', giveable: 20 }],
    });

    const result = getPending('user-2');
    expect(result).not.toBeNull();
    expect(result!.command).toBe('convert');
    expect(result!.senderId).toBe('user-2');
    expect(result!.amount).toBe(5);
    expect(result!.recipientId).toBeUndefined();
    expect(result!.recipientName).toBeUndefined();
  });

  it('returns null after 60-second TTL expires', () => {
    setPending('user-1', {
      command: 'give',
      senderId: 'user-1',
      recipientId: 'user-2',
      recipientName: 'Bob',
      amount: 1,
      groups: [{ id: 'grp-1', name: 'Team A', giveable: 5 }],
    });

    // Advance time by 61 seconds
    vi.advanceTimersByTime(61_000);

    const result = getPending('user-1');
    expect(result).toBeNull();
  });

  it('clears entry and subsequent getPending returns null', () => {
    setPending('user-1', {
      command: 'give',
      senderId: 'user-1',
      recipientId: 'user-2',
      recipientName: 'Alice',
      amount: 2,
      groups: [{ id: 'grp-1', name: 'Team A', giveable: 8 }],
    });

    clearPending('user-1');
    expect(getPending('user-1')).toBeNull();
  });

  it('returns null for unknown userId', () => {
    expect(getPending('nonexistent-user')).toBeNull();
  });

  it('does not expire entry before TTL', () => {
    setPending('user-1', {
      command: 'give',
      senderId: 'user-1',
      recipientId: 'user-2',
      recipientName: 'Alice',
      amount: 3,
      groups: [],
    });

    // Advance time by 59 seconds — should still be valid
    vi.advanceTimersByTime(59_000);

    expect(getPending('user-1')).not.toBeNull();
  });
});
