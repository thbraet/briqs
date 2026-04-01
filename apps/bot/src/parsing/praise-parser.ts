export type ParsedPraise = {
  recipientMention: string;
  reason: string;
};

// Match: /praise [@]<recipient> for <reason>
// The "for" keyword and a non-empty reason are both required per UI-SPEC:
// "Try: `/praise @Alice for [reason]` — the `for` and a reason are required."
const PRAISE_PATTERN = /^\/praise\s+@?(\S+?)\s+for\s+(.+)$/i;

export function parsePraiseCommand(text: string): ParsedPraise | null {
  const match = text.trim().match(PRAISE_PATTERN);
  if (!match) return null;

  const reason = match[2]?.trim();
  if (!reason) return null;

  return {
    recipientMention: match[1],
    reason,
  };
}
