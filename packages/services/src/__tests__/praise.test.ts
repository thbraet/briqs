import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { getTestPrisma, cleanDatabase, disconnectTestPrisma } from '@briqs/db/test-helpers';
import type { PrismaClient } from '@briqs/db';
import { recordPraiseGive, recordReactionBriq } from '../praise';
import type { PraiseGiveData, ReactionBriqData } from '../types';

let prisma: PrismaClient;

// Test data IDs
const ORG_ID = 'org-praise-test-1';
const GROUP_ID = 'group-praise-test-1';
const USER_A = 'user-alice-praise';
const USER_B = 'user-bob-praise';
const USER_C = 'user-charlie-praise';
const SYSTEM_USER_ID = 'system';

beforeEach(async () => {
  prisma = getTestPrisma();
  await cleanDatabase(prisma);

  // Create system user (virtual actor for allocation/expiry)
  await prisma.user.create({
    data: { id: SYSTEM_USER_ID, displayName: 'System' },
  });

  // Create org, group, and users
  await prisma.organisation.create({
    data: { id: ORG_ID, name: 'Praise Test Org', tenantId: 'tenant-praise-test-1' },
  });

  await prisma.group.create({
    data: {
      id: GROUP_ID,
      orgId: ORG_ID,
      name: 'Praise Test Group',
      timezone: 'UTC',
      dailyAllocation: 5,
    },
  });

  await prisma.user.createMany({
    data: [
      { id: USER_A, displayName: 'Alice' },
      { id: USER_B, displayName: 'Bob' },
      { id: USER_C, displayName: 'Charlie' },
    ],
  });

  await prisma.groupMembership.createMany({
    data: [
      { userId: USER_A, groupId: GROUP_ID },
      { userId: USER_B, groupId: GROUP_ID },
      { userId: USER_C, groupId: GROUP_ID },
    ],
  });
});

afterAll(async () => {
  await disconnectTestPrisma();
});

// Helper to give a user some allocation
async function giveAllocation(userId: string, amount: number, date = '2026-01-01') {
  await prisma.ledgerEntry.create({
    data: {
      idempotencyKey: `${GROUP_ID}:allocation:${date}:${userId}`,
      type: 'allocation',
      amount,
      groupId: GROUP_ID,
      actorId: SYSTEM_USER_ID,
      recipientId: userId,
      sourceCommand: 'daily-reset',
    },
  });
}

describe('recordPraiseGive', () => {
  it('Test 1: creates debit and credit ledger entries when sender has sufficient balance', async () => {
    await giveAllocation(USER_A, 5);

    const data: PraiseGiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
      reason: 'crushing the demo',
    };

    const result = await recordPraiseGive(data, 'activity-praise-001');

    expect(result).not.toBeNull();

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'praise' },
      orderBy: { amount: 'asc' },
    });

    expect(entries).toHaveLength(2);

    const debit = entries.find(e => e.amount < 0);
    const credit = entries.find(e => e.amount > 0);

    expect(debit).toBeDefined();
    expect(debit!.amount).toBe(-1); // praise always costs exactly 1 briq
    expect(debit!.actorId).toBe(USER_A);
    expect(debit!.groupId).toBe(GROUP_ID);
    expect(debit!.sourceCommand).toBe('/praise');
    expect(debit!.idempotencyKey).toContain(':praise:');

    expect(credit).toBeDefined();
    expect(credit!.amount).toBe(1);
    expect(credit!.recipientId).toBe(USER_B);
    expect(credit!.groupId).toBe(GROUP_ID);
    expect(credit!.sourceCommand).toBe('/praise');
    expect(credit!.idempotencyKey).toContain(':praise:');
  });

  it('Test 2: throws INSUFFICIENT_BALANCE when sender has 0 giveable balance', async () => {
    const data: PraiseGiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
    };

    await expect(recordPraiseGive(data, 'activity-praise-nobalance')).rejects.toThrow(
      'INSUFFICIENT_BALANCE',
    );
  });

  it('Test 3: returns null on duplicate activityId (idempotency key collision)', async () => {
    await giveAllocation(USER_A, 5);

    const data: PraiseGiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
    };

    const first = await recordPraiseGive(data, 'activity-praise-dup-001');
    expect(first).not.toBeNull();

    const second = await recordPraiseGive(data, 'activity-praise-dup-001');
    expect(second).toBeNull();

    // No extra entries created
    const count = await prisma.ledgerEntry.count({ where: { type: 'praise' } });
    expect(count).toBe(2); // only the first give's debit + credit
  });

  it('Test 4: uses correct idempotency key format', async () => {
    await giveAllocation(USER_A, 5);

    const data: PraiseGiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
      reason: 'amazing work',
    };

    await recordPraiseGive(data, 'activity-praise-key-001');

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'praise' },
    });

    const debit = entries.find(e => e.amount < 0);
    const credit = entries.find(e => e.amount > 0);

    expect(debit!.idempotencyKey).toBe(`activity-praise-key-001:praise:${USER_A}:debit`);
    expect(credit!.idempotencyKey).toBe(`activity-praise-key-001:praise:${USER_B}:credit`);
  });
});

describe('recordReactionBriq', () => {
  it('Test 5: creates PraiseReaction and ledger entries when reactor has sufficient balance', async () => {
    // Set up a praise message
    const praiseMsg = await prisma.praiseMessage.create({
      data: {
        id: 'praise-msg-1',
        teamsMessageId: 'teams-msg-1',
        groupId: GROUP_ID,
        initiatorId: USER_A,
        recipientId: USER_B,
        reason: 'great work',
        channelConversationId: 'channel-conv-1',
        windowClosesAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
      },
    });

    await giveAllocation(USER_C, 5); // Charlie has briqs to give

    const data: ReactionBriqData = {
      praiseId: praiseMsg.id,
      reactorId: USER_C,
      recipientId: USER_B,
      groupId: GROUP_ID,
    };

    const result = await recordReactionBriq(data);

    expect(result).toEqual({ credited: true });

    // PraiseReaction created with credited: true
    const reaction = await prisma.praiseReaction.findUnique({
      where: { praiseId_reactorId: { praiseId: praiseMsg.id, reactorId: USER_C } },
    });
    expect(reaction).not.toBeNull();
    expect(reaction!.credited).toBe(true);

    // Ledger entries created
    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'praise' },
    });
    expect(entries).toHaveLength(2);

    const debit = entries.find(e => e.amount < 0);
    const credit = entries.find(e => e.amount > 0);

    expect(debit!.actorId).toBe(USER_C);
    expect(debit!.idempotencyKey).toContain(':reaction:');
    expect(credit!.recipientId).toBe(USER_B);
    expect(credit!.idempotencyKey).toContain(':reaction:');
  });

  it('Test 6: creates PraiseReaction with credited: false when reactor has 0 balance, no ledger entries', async () => {
    const praiseMsg = await prisma.praiseMessage.create({
      data: {
        id: 'praise-msg-2',
        teamsMessageId: 'teams-msg-2',
        groupId: GROUP_ID,
        initiatorId: USER_A,
        recipientId: USER_B,
        reason: 'excellent',
        channelConversationId: 'channel-conv-2',
        windowClosesAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    // Charlie has 0 giveable balance (no allocation)

    const data: ReactionBriqData = {
      praiseId: praiseMsg.id,
      reactorId: USER_C,
      recipientId: USER_B,
      groupId: GROUP_ID,
    };

    const result = await recordReactionBriq(data);

    expect(result).toEqual({ credited: false });

    // PraiseReaction created with credited: false
    const reaction = await prisma.praiseReaction.findUnique({
      where: { praiseId_reactorId: { praiseId: praiseMsg.id, reactorId: USER_C } },
    });
    expect(reaction).not.toBeNull();
    expect(reaction!.credited).toBe(false);

    // No ledger entries created
    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'praise' },
    });
    expect(entries).toHaveLength(0);
  });

  it('Test 7: returns { duplicate: true } when reactor has already reacted', async () => {
    const praiseMsg = await prisma.praiseMessage.create({
      data: {
        id: 'praise-msg-3',
        teamsMessageId: 'teams-msg-3',
        groupId: GROUP_ID,
        initiatorId: USER_A,
        recipientId: USER_B,
        reason: 'awesome',
        channelConversationId: 'channel-conv-3',
        windowClosesAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    await giveAllocation(USER_C, 5);

    const data: ReactionBriqData = {
      praiseId: praiseMsg.id,
      reactorId: USER_C,
      recipientId: USER_B,
      groupId: GROUP_ID,
    };

    // First reaction
    const first = await recordReactionBriq(data);
    expect(first).toEqual({ credited: true });

    // Give Charlie more balance so balance isn't the issue
    await giveAllocation(USER_C, 5, '2026-01-02');

    // Duplicate reaction
    const second = await recordReactionBriq(data);
    expect(second).toEqual({ duplicate: true });

    // No extra ledger entries
    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'praise' },
    });
    expect(entries).toHaveLength(2); // only from first reaction
  });

  it('Test 8: uses correct idempotency key format for reaction ledger entries', async () => {
    const praiseMsg = await prisma.praiseMessage.create({
      data: {
        id: 'praise-msg-4',
        teamsMessageId: 'teams-msg-4',
        groupId: GROUP_ID,
        initiatorId: USER_A,
        recipientId: USER_B,
        reason: 'key format test',
        channelConversationId: 'channel-conv-4',
        windowClosesAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    await giveAllocation(USER_C, 5);

    const data: ReactionBriqData = {
      praiseId: praiseMsg.id,
      reactorId: USER_C,
      recipientId: USER_B,
      groupId: GROUP_ID,
    };

    await recordReactionBriq(data);

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'praise' },
    });

    const debit = entries.find(e => e.amount < 0);
    const credit = entries.find(e => e.amount > 0);

    expect(debit!.idempotencyKey).toBe(`${praiseMsg.id}:reaction:${USER_C}:debit`);
    expect(credit!.idempotencyKey).toBe(`${praiseMsg.id}:reaction:${USER_C}:credit`);
  });
});
