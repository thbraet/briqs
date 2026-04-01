/**
 * In-memory multi-group selection state with 60-second TTL.
 *
 * The `command` discriminator field allows both /give and /convert commands
 * to reuse this infrastructure without modifying this file.
 * - /give handlers set command: 'give' and provide recipientId/recipientName
 * - /convert handlers set command: 'convert' (recipientId/recipientName unused)
 */
export type PendingCommand = {
  command: 'give' | 'convert';
  senderId: string;
  recipientId?: string;   // required for 'give', unused for 'convert'
  recipientName?: string; // required for 'give', unused for 'convert'
  amount: number;
  reason?: string;
  groups: Array<{ id: string; name: string; giveable: number }>;
  expiresAt: number;
};

const pendingSelections = new Map<string, PendingCommand>();

const TTL_MS = 60_000;

export function setPending(userId: string, data: Omit<PendingCommand, 'expiresAt'>): void {
  pendingSelections.set(userId, { ...data, expiresAt: Date.now() + TTL_MS });
}

export function getPending(userId: string): PendingCommand | null {
  const entry = pendingSelections.get(userId);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    pendingSelections.delete(userId);
    return null;
  }
  return entry;
}

export function clearPending(userId: string): void {
  pendingSelections.delete(userId);
}
