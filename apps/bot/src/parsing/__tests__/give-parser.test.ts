import { describe, it, expect } from 'vitest';
import { parseGiveCommand } from '../give-parser';

describe('parseGiveCommand', () => {
  it('parses a full give command with reason', () => {
    const result = parseGiveCommand('/give 3 to @Alice for helping with launch');
    expect(result).toEqual({
      amount: 3,
      recipientMention: 'Alice',
      reason: 'helping with launch',
    });
  });

  it('parses a give command without reason', () => {
    const result = parseGiveCommand('/give 1 to @Bob');
    expect(result).toEqual({
      amount: 1,
      recipientMention: 'Bob',
      reason: undefined,
    });
  });

  it('parses a give command without @ prefix on recipient', () => {
    const result = parseGiveCommand('/give 5 to Alice for being great');
    expect(result).toEqual({
      amount: 5,
      recipientMention: 'Alice',
      reason: 'being great',
    });
  });

  it('returns null for bare /give command (incomplete)', () => {
    const result = parseGiveCommand('/give');
    expect(result).toBeNull();
  });

  it('returns null for non-numeric amount', () => {
    const result = parseGiveCommand('/give abc to @Alice');
    expect(result).toBeNull();
  });

  it('returns null for zero amount', () => {
    const result = parseGiveCommand('/give 0 to @Alice');
    expect(result).toBeNull();
  });

  it('returns null for negative amount', () => {
    const result = parseGiveCommand('/give -1 to @Alice');
    expect(result).toBeNull();
  });

  it('parses "for" with no following reason text as undefined reason', () => {
    const result = parseGiveCommand('/give 3 to @Alice for');
    expect(result).toEqual({
      amount: 3,
      recipientMention: 'Alice',
      reason: undefined,
    });
  });

  it('handles extra whitespace gracefully', () => {
    const result = parseGiveCommand('  /give 2 to @Charlie for great work  ');
    expect(result).toEqual({
      amount: 2,
      recipientMention: 'Charlie',
      reason: 'great work',
    });
  });
});
