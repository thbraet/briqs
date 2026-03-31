import { prisma } from '@briqs/db';
import type { BalanceResult } from './types';
import { recordAllocation, recordExpiry } from './ledger';

/**
 * Compute giveable balance for a user in a group.
 * Giveable account:
 *   - allocation entries WHERE recipientId=userId (credits)
 *   - give entries WHERE actorId=userId AND amount<0 (debits — only spending entries)
 *   - expiry entries WHERE actorId=userId (debits)
 *   - convert_in entries WHERE actorId=userId (credits — converting received to giveable)
 *
 * CRITICAL: Expiry entries NEVER appear in received balance computation (ECON-04)
 */
export async function getGiveableBalance(userId: string, groupId: string): Promise<number> {
  // Allocation credits (credited to recipient)
  const allocationAgg = await prisma.ledgerEntry.aggregate({
    where: {
      groupId,
      recipientId: userId,
      type: 'allocation',
    },
    _sum: { amount: true },
  });

  // Give debits (only spending entries — amount < 0)
  const giveDebitAgg = await prisma.ledgerEntry.aggregate({
    where: {
      groupId,
      actorId: userId,
      type: 'give',
      amount: { lt: 0 },
    },
    _sum: { amount: true },
  });

  // Expiry debits and convert_in credits (both keyed on actorId)
  const expiryAndConvertAgg = await prisma.ledgerEntry.aggregate({
    where: {
      groupId,
      actorId: userId,
      type: { in: ['expiry', 'convert_in'] },
    },
    _sum: { amount: true },
  });

  return (
    (allocationAgg._sum.amount ?? 0) +
    (giveDebitAgg._sum.amount ?? 0) +
    (expiryAndConvertAgg._sum.amount ?? 0)
  );
}

/**
 * Compute received balance for a user in a group.
 * Received account:
 *   - give entries WHERE recipientId=userId AND amount>0 (credits)
 *   - praise entries WHERE recipientId=userId AND amount>0 (credits)
 *   - convert_out entries WHERE actorId=userId (debits — converting received to giveable)
 *
 * CRITICAL: Expiry entries MUST NOT appear here (ECON-04)
 */
export async function getReceivedBalance(userId: string, groupId: string): Promise<number> {
  // Credits from give and praise (recipient side, positive amounts only)
  const creditAgg = await prisma.ledgerEntry.aggregate({
    where: {
      groupId,
      recipientId: userId,
      type: { in: ['give', 'praise'] },
      amount: { gt: 0 },
    },
    _sum: { amount: true },
  });

  // Convert_out debits (actor side, when user converts received to giveable)
  const convertOutAgg = await prisma.ledgerEntry.aggregate({
    where: {
      groupId,
      actorId: userId,
      type: 'convert_out',
    },
    _sum: { amount: true },
  });

  return (creditAgg._sum.amount ?? 0) + (convertOutAgg._sum.amount ?? 0);
}

/**
 * Get both giveable and received balances for a user in a group.
 */
export async function getBalance(userId: string, groupId: string): Promise<BalanceResult> {
  const [giveable, received] = await Promise.all([
    getGiveableBalance(userId, groupId),
    getReceivedBalance(userId, groupId),
  ]);
  return { giveable, received };
}

/**
 * Run daily reset for a group:
 * 1. Expire remaining giveable balances (expiry entries)
 * 2. Allocate new daily briqs to all members (allocation entries)
 *
 * Both operations are idempotent for the same date.
 * Order is important: expire first, then allocate.
 */
export async function runDailyReset(groupId: string, date?: Date): Promise<void> {
  const resetDate = date ?? new Date();
  // Expire unused giveable first, then allocate new daily briqs
  await recordExpiry(groupId, resetDate);
  await recordAllocation(groupId, resetDate);
}

/**
 * Check the economy invariant for a group.
 *
 * Invariant: for each group, total allocated = total given (as actor) + total expired + remaining giveable
 * This ensures no briqs are created or destroyed outside of allocation.
 *
 * Also verifies convert neutrality: SUM(convert_out) + SUM(convert_in) = 0
 *
 * Returns { valid: true/false, details: string }
 */
export async function checkEconomyInvariant(
  groupId: string,
): Promise<{ valid: boolean; details: string }> {
  const errors: string[] = [];

  // 1. Total allocation in the group
  const allocationAgg = await prisma.ledgerEntry.aggregate({
    where: { groupId, type: 'allocation' },
    _sum: { amount: true },
  });
  const totalAllocated = allocationAgg._sum.amount ?? 0;

  // 2. Total give debits (negative amounts — briqs spent from giveable)
  const giveDebitAgg = await prisma.ledgerEntry.aggregate({
    where: { groupId, type: 'give', amount: { lt: 0 } },
    _sum: { amount: true },
  });
  const totalGivenDebit = Math.abs(giveDebitAgg._sum.amount ?? 0);

  // 3. Total expiry (negative amounts — giveable expired)
  const expiryAgg = await prisma.ledgerEntry.aggregate({
    where: { groupId, type: 'expiry' },
    _sum: { amount: true },
  });
  const totalExpired = Math.abs(expiryAgg._sum.amount ?? 0);

  // 4. Total convert_in (credits to giveable from received conversions)
  const convertInAgg = await prisma.ledgerEntry.aggregate({
    where: { groupId, type: 'convert_in' },
    _sum: { amount: true },
  });
  const totalConvertIn = convertInAgg._sum.amount ?? 0;

  // 5. Remaining giveable across all members
  const memberships = await prisma.groupMembership.findMany({ where: { groupId } });
  let remainingGiveable = 0;
  for (const m of memberships) {
    remainingGiveable += await getGiveableBalance(m.userId, groupId);
  }

  // Invariant: totalAllocated + totalConvertIn = totalGivenDebit + totalExpired + remainingGiveable
  // Conversion moves from received to giveable — increases giveable supply without increasing totalAllocated
  const leftSide = totalAllocated + totalConvertIn;
  const rightSide = totalGivenDebit + totalExpired + remainingGiveable;
  if (leftSide !== rightSide) {
    errors.push(
      `Supply mismatch in group ${groupId}: (allocated + converted_in)=${leftSide}, accounted=${rightSide} ` +
        `(given=${totalGivenDebit}, expired=${totalExpired}, remaining=${remainingGiveable}, convert_in=${totalConvertIn})`,
    );
  }

  // 6. Verify convert neutrality: SUM(convert_out) + SUM(convert_in) = 0
  const convertOutAgg = await prisma.ledgerEntry.aggregate({
    where: { groupId, type: 'convert_out' },
    _sum: { amount: true },
  });
  // convertInAgg already computed above (step 4)
  const convertNet = (convertOutAgg._sum.amount ?? 0) + (convertInAgg._sum.amount ?? 0);
  if (convertNet !== 0) {
    errors.push(
      `Convert not supply-neutral in group ${groupId}: convert_out=${convertOutAgg._sum.amount ?? 0}, convert_in=${convertInAgg._sum.amount ?? 0}, net=${convertNet}`,
    );
  }

  if (errors.length === 0) {
    return {
      valid: true,
      details: `Economy invariant holds for group ${groupId}: allocated=${totalAllocated}, given=${totalGivenDebit}, expired=${totalExpired}, remaining=${remainingGiveable}`,
    };
  }

  return {
    valid: false,
    details: errors.join('; '),
  };
}
