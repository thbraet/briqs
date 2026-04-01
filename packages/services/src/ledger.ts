import { prisma } from '@briqs/db';
import { Prisma } from '@briqs/db';
import type { GiveData, ConversionData } from './types';

export const SYSTEM_ACTOR_ID = 'system';

/**
 * Record a give operation atomically.
 * Creates a debit entry (sender's giveable) and a credit entry (recipient's received).
 * Uses interactive transaction to check balance before inserting.
 * Returns null if idempotency key already used (Teams retry).
 */
export async function recordGive(
  data: GiveData,
  activityId: string,
): Promise<{ debit: object; credit: object } | null> {
  const debitKey = `${activityId}:give:${data.senderId}:debit`;
  const creditKey = `${activityId}:give:${data.recipientId}:credit`;

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Compute giveable balance inside transaction
        const available = await computeGiveableBalance(tx, data.senderId, data.groupId);
        if (available < data.amount) {
          throw new Error('INSUFFICIENT_BALANCE');
        }

        // Create debit entry (sender loses giveable)
        const debit = await tx.ledgerEntry.create({
          data: {
            idempotencyKey: debitKey,
            type: 'give',
            amount: -data.amount,
            groupId: data.groupId,
            actorId: data.senderId,
            recipientId: data.recipientId,
            reason: data.reason,
            sourceCommand: '/give',
          },
        });

        // Create credit entry (recipient gains received)
        const credit = await tx.ledgerEntry.create({
          data: {
            idempotencyKey: creditKey,
            type: 'give',
            amount: data.amount,
            groupId: data.groupId,
            actorId: data.senderId,
            recipientId: data.recipientId,
            reason: data.reason,
            sourceCommand: '/give',
          },
        });

        return { debit, credit };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && (e as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
      // Duplicate idempotency key — Teams retry, silently return null
      return null;
    }
    throw e;
  }
}

/**
 * Record daily allocation for all active members of a group.
 * Creates one positive allocation entry per member.
 * Idempotent: duplicate calls for the same date are silently ignored.
 */
export async function recordAllocation(groupId: string, date: Date): Promise<void> {
  const dateISO = date.toISOString().split('T')[0];

  // Get group to find dailyAllocation amount
  const group = await prisma.group.findUniqueOrThrow({
    where: { id: groupId },
    include: { memberships: true },
  });

  for (const membership of group.memberships) {
    const idempotencyKey = `${groupId}:allocation:${dateISO}:${membership.userId}`;
    try {
      await prisma.ledgerEntry.create({
        data: {
          idempotencyKey,
          type: 'allocation',
          amount: group.dailyAllocation,
          groupId,
          actorId: SYSTEM_ACTOR_ID,
          recipientId: membership.userId,
          sourceCommand: 'daily-reset',
        },
      });
    } catch (e: unknown) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && (e as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
        // Already allocated for this date — silently skip
        continue;
      }
      throw e;
    }
  }
}

/**
 * Compute a user's current giveable balance within a group.
 * Giveable account:
 *   - allocation entries WHERE recipientId=userId (credits)
 *   - give entries WHERE actorId=userId (debits — negative amounts)
 *   - expiry entries WHERE actorId=userId (debits — negative amounts)
 *   - convert_in entries WHERE actorId=userId (credits)
 */
export async function computeGiveableBalance(
  tx: Prisma.TransactionClient | typeof prisma,
  userId: string,
  groupId: string,
): Promise<number> {
  // Allocation credits (credited to recipient)
  const allocationAgg = await tx.ledgerEntry.aggregate({
    where: {
      groupId,
      recipientId: userId,
      type: 'allocation',
    },
    _sum: { amount: true },
  });

  // Give debits (when user is the actor/sender — negative amounts only)
  // NOTE: give credit entries (amount > 0) are for the recipient's received account, not sender's giveable
  const giveDebitAgg = await tx.ledgerEntry.aggregate({
    where: {
      groupId,
      actorId: userId,
      type: 'give',
      amount: { lt: 0 },
    },
    _sum: { amount: true },
  });

  // Expiry debits (when user's giveable is expired — negative amounts)
  // Convert_in credits (when user converts received to giveable — positive amounts)
  const actorAgg = await tx.ledgerEntry.aggregate({
    where: {
      groupId,
      actorId: userId,
      type: { in: ['expiry', 'convert_in'] },
    },
    _sum: { amount: true },
  });

  return (allocationAgg._sum.amount ?? 0) + (giveDebitAgg._sum.amount ?? 0) + (actorAgg._sum.amount ?? 0);
}

/**
 * Compute a user's current received balance within a group.
 * Received account: give as recipient (credit), praise as recipient (credit), convert_out (debit)
 */
async function computeReceivedBalance(
  tx: Prisma.TransactionClient | typeof prisma,
  userId: string,
  groupId: string,
): Promise<number> {
  const agg = await tx.ledgerEntry.aggregate({
    where: {
      groupId,
      actorId: userId,
      type: { in: ['convert_out'] },
    },
    _sum: { amount: true },
  });
  const debitSide = agg._sum.amount ?? 0;

  const creditAgg = await tx.ledgerEntry.aggregate({
    where: {
      groupId,
      recipientId: userId,
      type: { in: ['give', 'praise'] },
      amount: { gt: 0 }, // Only credit entries (debit entries also carry recipientId as metadata)
    },
    _sum: { amount: true },
  });
  const creditSide = creditAgg._sum.amount ?? 0;

  return creditSide + debitSide;
}

/**
 * Record daily expiry for all members with remaining giveable balance.
 * Creates one negative expiry entry per member with giveable > 0.
 * Members with 0 giveable get no expiry entry.
 * Idempotent per date.
 */
export async function recordExpiry(groupId: string, date: Date): Promise<void> {
  const dateISO = date.toISOString().split('T')[0];

  const memberships = await prisma.groupMembership.findMany({
    where: { groupId },
  });

  for (const membership of memberships) {
    const giveable = await computeGiveableBalance(prisma, membership.userId, groupId);

    if (giveable <= 0) {
      continue; // No giveable balance — no expiry entry needed
    }

    const idempotencyKey = `${groupId}:expiry:${dateISO}:${membership.userId}`;
    try {
      await prisma.ledgerEntry.create({
        data: {
          idempotencyKey,
          type: 'expiry',
          amount: -giveable,
          groupId,
          actorId: membership.userId,
          sourceCommand: 'daily-reset',
        },
      });
    } catch (e: unknown) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && (e as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
        // Already expired for this date — silently skip
        continue;
      }
      throw e;
    }
  }
}

/**
 * Record a conversion from received briqs to giveable briqs.
 * Creates convert_out (debit received) and convert_in (credit giveable) entries.
 * Uses interactive transaction to check received balance before inserting.
 * Returns null if idempotency key already used.
 */
export async function recordConversion(
  data: ConversionData,
  activityId: string,
): Promise<{ convertOut: object; convertIn: object } | null> {
  const convertOutKey = `${activityId}:convert_out:${data.userId}`;
  const convertInKey = `${activityId}:convert_in:${data.userId}`;

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Compute received balance inside transaction
        const received = await computeReceivedBalance(tx, data.userId, data.groupId);
        if (received < data.amount) {
          throw new Error('INSUFFICIENT_RECEIVED_BALANCE');
        }

        // Create convert_out entry (debit from received)
        const convertOut = await tx.ledgerEntry.create({
          data: {
            idempotencyKey: convertOutKey,
            type: 'convert_out',
            amount: -data.amount,
            groupId: data.groupId,
            actorId: data.userId,
            sourceCommand: '/convert',
          },
        });

        // Create convert_in entry (credit to giveable)
        const convertIn = await tx.ledgerEntry.create({
          data: {
            idempotencyKey: convertInKey,
            type: 'convert_in',
            amount: data.amount,
            groupId: data.groupId,
            actorId: data.userId,
            sourceCommand: '/convert',
          },
        });

        return { convertOut, convertIn };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && (e as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
      // Duplicate idempotency key — silently return null
      return null;
    }
    throw e;
  }
}
