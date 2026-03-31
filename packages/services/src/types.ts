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
