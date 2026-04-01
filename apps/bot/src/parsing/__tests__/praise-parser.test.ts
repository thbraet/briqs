import { describe, it, expect } from 'vitest';
import { parsePraiseCommand } from '../praise-parser';

describe('parsePraiseCommand', () => {
  it('parses a full praise command with reason', () => {
    const result = parsePraiseCommand('/praise @Alice for crushing the demo');
    expect(result).toEqual({
      recipientMention: 'Alice',
      reason: 'crushing the demo',
    });
  });

  it('returns null when the "for" keyword and reason are missing', () => {
    // UI-SPEC requires "for" + reason; parser returns null if missing
    const result = parsePraiseCommand('/praise @Alice');
    expect(result).toBeNull();
  });

  it('returns null when "for" keyword is present but reason is empty', () => {
    const result = parsePraiseCommand('/praise @Alice for');
    expect(result).toBeNull();
  });

  it('returns null for bare /praise command', () => {
    const result = parsePraiseCommand('/praise');
    expect(result).toBeNull();
  });

  it('returns null for random text that is not a praise command', () => {
    const result = parsePraiseCommand('random text');
    expect(result).toBeNull();
  });

  it('parses a praise command without @ prefix on recipient', () => {
    const result = parsePraiseCommand('/praise Bob for being an excellent teammate');
    expect(result).toEqual({
      recipientMention: 'Bob',
      reason: 'being an excellent teammate',
    });
  });

  it('parses a long reason string correctly', () => {
    const result = parsePraiseCommand('/praise @Alice for helping with the launch and doing a great job');
    expect(result).toEqual({
      recipientMention: 'Alice',
      reason: 'helping with the launch and doing a great job',
    });
  });

  it('handles extra whitespace gracefully', () => {
    const result = parsePraiseCommand('  /praise @Charlie for great work  ');
    expect(result).toEqual({
      recipientMention: 'Charlie',
      reason: 'great work',
    });
  });
});
