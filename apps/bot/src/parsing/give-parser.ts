export type ParsedGive = {
  amount: number;
  recipientMention: string;
  reason?: string;
};

// Match: /give <amount> to [@]<recipient> [for <reason>]
// The "for" part is optional; if present, reason text after "for" may be empty
const GIVE_PATTERN = /^\/give\s+(\d+)\s+to\s+@?(\S+?)(?:\s+for(?:\s+(.+))?)?$/i;

export function parseGiveCommand(text: string): ParsedGive | null {
  const match = text.trim().match(GIVE_PATTERN);
  if (!match) return null;

  const amount = parseInt(match[1], 10);
  if (amount <= 0) return null;

  const reason = match[3]?.trim() || undefined;
  return {
    amount,
    recipientMention: match[2],
    reason,
  };
}
