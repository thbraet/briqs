import { prisma } from '@briqs/db';
import { Prisma } from '@briqs/db';
import { computeGiveableBalance } from './ledger';
import type { PraiseGiveData, ReactionBriqData, ReactionResult } from './types';

const PRAISE_AMOUNT = 1; // Praise always costs exactly 1 briq (D-07)

/**
 * Record a praise give operation atomically.
 * Creates a debit entry (sender's giveable -1) and a credit entry (recipient's received +1).
 * Uses Serializable transaction to check balance before inserting.
 * Returns null if idempotency key already used (Teams retry).
 * Throws Error('INSUFFICIENT_BALANCE') if sender has no giveable briqs.
 */
export async function recordPraiseGive(
  data: PraiseGiveData,
  activityId: string,
): Promise<{ debit: object; credit: object } | null> {
  const debitKey = `${activityId}:praise:${data.senderId}:debit`;
  const creditKey = `${activityId}:praise:${data.recipientId}:credit`;

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Compute giveable balance inside transaction
        const available = await computeGiveableBalance(tx, data.senderId, data.groupId);
        if (available < PRAISE_AMOUNT) {
          throw new Error('INSUFFICIENT_BALANCE');
        }

        // Create debit entry (sender loses 1 giveable briq)
        const debit = await tx.ledgerEntry.create({
          data: {
            idempotencyKey: debitKey,
            type: 'praise',
            amount: -PRAISE_AMOUNT,
            groupId: data.groupId,
            actorId: data.senderId,
            recipientId: data.recipientId,
            reason: data.reason,
            sourceCommand: '/praise',
          },
        });

        // Create credit entry (recipient gains 1 received briq)
        const credit = await tx.ledgerEntry.create({
          data: {
            idempotencyKey: creditKey,
            type: 'praise',
            amount: PRAISE_AMOUNT,
            groupId: data.groupId,
            actorId: data.senderId,
            recipientId: data.recipientId,
            reason: data.reason,
            sourceCommand: '/praise',
          },
        });

        return { debit, credit };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (e: unknown) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      (e as Prisma.PrismaClientKnownRequestError).code === 'P2002'
    ) {
      // Duplicate idempotency key — Teams retry, silently return null
      return null;
    }
    throw e;
  }
}

/**
 * Record a reaction briq for an existing praise message.
 * Creates a PraiseReaction record and, if reactor has sufficient balance,
 * creates debit/credit ledger entries.
 *
 * Returns:
 *   { duplicate: true } — reactor already reacted to this praise message
 *   { credited: false } — reaction recorded but reactor had no giveable balance
 *   { credited: true } — reaction recorded and 1 briq transferred
 */
export async function recordReactionBriq(data: ReactionBriqData): Promise<ReactionResult> {
  const { praiseId, reactorId, recipientId, groupId } = data;

  // Try to create the PraiseReaction record — catch duplicate [praiseId, reactorId]
  try {
    await prisma.praiseReaction.create({
      data: {
        praiseId,
        reactorId,
        credited: true, // optimistic — will be updated to false if balance insufficient
      },
    });
  } catch (e: unknown) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      (e as Prisma.PrismaClientKnownRequestError).code === 'P2002'
    ) {
      // Duplicate reaction — reactor already reacted
      return { duplicate: true };
    }
    throw e;
  }

  // Check giveable balance for reactor
  const available = await computeGiveableBalance(prisma, reactorId, groupId);
  if (available < PRAISE_AMOUNT) {
    // Not enough balance — mark reaction as uncredited
    await prisma.praiseReaction.update({
      where: { praiseId_reactorId: { praiseId, reactorId } },
      data: { credited: false },
    });
    return { credited: false };
  }

  // Sufficient balance — create debit/credit ledger entries
  const debitKey = `${praiseId}:reaction:${reactorId}:debit`;
  const creditKey = `${praiseId}:reaction:${reactorId}:credit`;

  await prisma.$transaction(
    async (tx) => {
      await tx.ledgerEntry.create({
        data: {
          idempotencyKey: debitKey,
          type: 'praise',
          amount: -PRAISE_AMOUNT,
          groupId,
          actorId: reactorId,
          recipientId,
          sourceCommand: '/praise',
        },
      });

      await tx.ledgerEntry.create({
        data: {
          idempotencyKey: creditKey,
          type: 'praise',
          amount: PRAISE_AMOUNT,
          groupId,
          actorId: reactorId,
          recipientId,
          sourceCommand: '/praise',
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return { credited: true };
}
