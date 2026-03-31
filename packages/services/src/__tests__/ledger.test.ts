import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { getTestPrisma, cleanDatabase, disconnectTestPrisma } from '@briqs/db/test-helpers';
import type { PrismaClient } from '@briqs/db';
import { recordGive, recordAllocation, recordExpiry, recordConversion } from '../ledger';
import type { GiveData, ConversionData } from '../types';

let prisma: PrismaClient;

// Test data IDs
const ORG_ID = 'org-test-1';
const GROUP_ID = 'group-test-1';
const USER_A = 'user-alice';
const USER_B = 'user-bob';
const USER_C = 'user-charlie';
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
    data: { id: ORG_ID, name: 'Test Org', tenantId: 'tenant-test-1' },
  });

  await prisma.group.create({
    data: {
      id: GROUP_ID,
      orgId: ORG_ID,
      name: 'Test Group',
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

describe('recordGive', () => {
  it('Test 1: creates debit and credit entries for a valid give', async () => {
    const giveData: GiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
      amount: 3,
      reason: 'great work',
    };

    // First give Alice some allocation so she can give
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `${GROUP_ID}:allocation:2026-01-01:${USER_A}`,
        type: 'allocation',
        amount: 5,
        groupId: GROUP_ID,
        actorId: SYSTEM_USER_ID,
        recipientId: USER_A,
        sourceCommand: 'daily-reset',
      },
    });

    const result = await recordGive(giveData, 'activity-001');

    expect(result).not.toBeNull();

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'give' },
      orderBy: { amount: 'asc' },
    });

    expect(entries).toHaveLength(2);

    const debit = entries.find(e => e.amount < 0);
    const credit = entries.find(e => e.amount > 0);

    expect(debit).toBeDefined();
    expect(debit!.amount).toBe(-3);
    expect(debit!.actorId).toBe(USER_A);
    expect(debit!.groupId).toBe(GROUP_ID);

    expect(credit).toBeDefined();
    expect(credit!.amount).toBe(3);
    expect(credit!.recipientId).toBe(USER_B);
    expect(credit!.groupId).toBe(GROUP_ID);
  });

  it('Test 2: returns null and creates no additional entries for duplicate idempotency key', async () => {
    // Give Alice allocation
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `${GROUP_ID}:allocation:2026-01-01:${USER_A}`,
        type: 'allocation',
        amount: 10,
        groupId: GROUP_ID,
        actorId: SYSTEM_USER_ID,
        recipientId: USER_A,
        sourceCommand: 'daily-reset',
      },
    });

    const giveData: GiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
      amount: 2,
    };

    // First give
    const first = await recordGive(giveData, 'activity-dup-001');
    expect(first).not.toBeNull();

    const countAfterFirst = await prisma.ledgerEntry.count({ where: { type: 'give' } });

    // Duplicate give with same idempotency key
    const second = await recordGive(giveData, 'activity-dup-001');
    expect(second).toBeNull();

    const countAfterSecond = await prisma.ledgerEntry.count({ where: { type: 'give' } });
    expect(countAfterSecond).toBe(countAfterFirst);
  });

  it('Test 3: throws INSUFFICIENT_BALANCE when sender has no allocation', async () => {
    const giveData: GiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
      amount: 3,
    };

    await expect(recordGive(giveData, 'activity-no-balance')).rejects.toThrow('INSUFFICIENT_BALANCE');
  });

  it('Test 4: stores reason, sourceCommand, and idempotency key on entries', async () => {
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `${GROUP_ID}:allocation:2026-01-01:${USER_A}`,
        type: 'allocation',
        amount: 5,
        groupId: GROUP_ID,
        actorId: SYSTEM_USER_ID,
        recipientId: USER_A,
        sourceCommand: 'daily-reset',
      },
    });

    const giveData: GiveData = {
      senderId: USER_A,
      recipientId: USER_B,
      groupId: GROUP_ID,
      amount: 2,
      reason: 'amazing support',
    };

    await recordGive(giveData, 'activity-metadata-001');

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'give' },
    });

    expect(entries).toHaveLength(2);
    entries.forEach(e => {
      expect(e.reason).toBe('amazing support');
      expect(e.sourceCommand).toBe('/give');
    });

    const debit = entries.find(e => e.amount < 0);
    expect(debit!.idempotencyKey).toContain('activity-metadata-001');
  });
});

describe('recordAllocation', () => {
  it('Test 5: creates one positive allocation entry per group member', async () => {
    const date = new Date('2026-01-15T00:00:00Z');
    await recordAllocation(GROUP_ID, date);

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'allocation' },
    });

    expect(entries).toHaveLength(3); // USER_A, USER_B, USER_C

    entries.forEach(e => {
      expect(e.amount).toBe(5); // dailyAllocation
      expect(e.actorId).toBe(SYSTEM_USER_ID);
      expect([USER_A, USER_B, USER_C]).toContain(e.recipientId);
    });
  });

  it('Test 6: idempotent — duplicate call for same date creates no additional entries', async () => {
    const date = new Date('2026-01-16T00:00:00Z');
    await recordAllocation(GROUP_ID, date);
    await recordAllocation(GROUP_ID, date); // duplicate call

    const entries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'allocation' },
    });

    expect(entries).toHaveLength(3); // still just 3, not 6
  });
});

describe('recordExpiry', () => {
  it('Test 7: creates negative expiry entry for each member with remaining giveable', async () => {
    const allocDate = new Date('2026-01-20T00:00:00Z');
    await recordAllocation(GROUP_ID, allocDate);

    // Alice gives 2 to Bob — Alice should have 3 remaining giveable
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `give-debit-${USER_A}-${USER_B}-1`,
        type: 'give',
        amount: -2,
        groupId: GROUP_ID,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `give-credit-${USER_A}-${USER_B}-1`,
        type: 'give',
        amount: 2,
        groupId: GROUP_ID,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });

    const expiryDate = new Date('2026-01-21T00:00:00Z');
    await recordExpiry(GROUP_ID, expiryDate);

    const expiryEntries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'expiry' },
    });

    expect(expiryEntries).toHaveLength(3); // All 3 members have giveable balances

    const aliceExpiry = expiryEntries.find(e => e.actorId === USER_A);
    expect(aliceExpiry!.amount).toBe(-3); // 5 allocated - 2 given = 3 remaining

    const bobExpiry = expiryEntries.find(e => e.actorId === USER_B);
    expect(bobExpiry!.amount).toBe(-5); // Bob got 2 received (not giveable), his giveable is still 5

    const charlieExpiry = expiryEntries.find(e => e.actorId === USER_C);
    expect(charlieExpiry!.amount).toBe(-5); // Charlie has full 5 giveable
  });

  it('Test 8: expiry does NOT affect received balance — user with received briqs only gets giveable expired', async () => {
    const allocDate = new Date('2026-01-22T00:00:00Z');
    await recordAllocation(GROUP_ID, allocDate);

    // Bob receives 10 from someone external (we add a credit entry)
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `give-credit-extra-bob-1`,
        type: 'give',
        amount: 10,
        groupId: GROUP_ID,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });

    const expiryDate = new Date('2026-01-23T00:00:00Z');
    await recordExpiry(GROUP_ID, expiryDate);

    const bobExpiry = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'expiry', actorId: USER_B },
    });

    // Bob's giveable balance is 5 (allocation only), not 15
    expect(bobExpiry).toHaveLength(1);
    expect(bobExpiry[0].amount).toBe(-5); // only the 5 giveable expired
  });

  it('Test 9: recordExpiry creates no entry for member with 0 giveable balance', async () => {
    // Alice has no allocation — no giveable briqs
    // Bob has no allocation — no giveable briqs
    // Only set up a scenario where a user has 0 giveable

    const allocDate = new Date('2026-01-24T00:00:00Z');
    await recordAllocation(GROUP_ID, allocDate);

    // Alice gives all 5 of her giveable briqs away
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `give-all-debit-alice-1`,
        type: 'give',
        amount: -5,
        groupId: GROUP_ID,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });

    const expiryDate = new Date('2026-01-25T00:00:00Z');
    await recordExpiry(GROUP_ID, expiryDate);

    const aliceExpiry = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'expiry', actorId: USER_A },
    });

    expect(aliceExpiry).toHaveLength(0); // Alice has 0 giveable, no expiry entry
  });
});

describe('recordConversion', () => {
  it('Test 10: creates convert_out and convert_in entries for valid conversion', async () => {
    // Give Bob some received briqs
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: `give-credit-bob-conv-1`,
        type: 'give',
        amount: 5,
        groupId: GROUP_ID,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });

    const convData: ConversionData = {
      userId: USER_B,
      groupId: GROUP_ID,
      amount: 3,
    };

    await recordConversion(convData, 'conv-activity-001');

    const convertOutEntries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'convert_out', actorId: USER_B },
    });
    const convertInEntries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_ID, type: 'convert_in', actorId: USER_B },
    });

    expect(convertOutEntries).toHaveLength(1);
    expect(convertOutEntries[0].amount).toBe(-3);
    expect(convertOutEntries[0].actorId).toBe(USER_B);

    expect(convertInEntries).toHaveLength(1);
    expect(convertInEntries[0].amount).toBe(3);
    expect(convertInEntries[0].actorId).toBe(USER_B);
  });

  it('Test 11: throws INSUFFICIENT_RECEIVED_BALANCE when not enough received briqs', async () => {
    // Bob has 0 received briqs
    const convData: ConversionData = {
      userId: USER_B,
      groupId: GROUP_ID,
      amount: 5,
    };

    await expect(recordConversion(convData, 'conv-no-balance')).rejects.toThrow('INSUFFICIENT_RECEIVED_BALANCE');
  });
});
