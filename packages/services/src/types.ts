export interface GiveData {
  senderId: string;
  recipientId: string;
  groupId: string;
  amount: number;
  reason?: string;
}

export interface ConversionData {
  userId: string;
  groupId: string;
  amount: number;
}

export interface BalanceResult {
  giveable: number;
  received: number;
}

export interface PraiseGiveData {
  senderId: string;
  recipientId: string;
  groupId: string;
  reason?: string;
}

export interface ReactionBriqData {
  praiseId: string;
  reactorId: string;
  recipientId: string;
  groupId: string;
}

export type ReactionResult =
  | { credited: true }
  | { credited: false }
  | { duplicate: true };
