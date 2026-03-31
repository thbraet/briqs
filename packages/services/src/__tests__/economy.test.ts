import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { getTestPrisma, cleanDatabase, disconnectTestPrisma } from '@briqs/db/test-helpers';
import type { PrismaClient } from '@briqs/db';
import { recordGive, recordAllocation, recordExpiry, recordConversion } from '../ledger';
import {
  getGiveableBalance,
  getReceivedBalance,
  runDailyReset,
  checkEconomyInvariant,
} from '../economy';

let prisma: PrismaClient;

const ORG_ID = 'econ-org-1';
const GROUP_A = 'econ-group-a';
const GROUP_B = 'econ-group-b';
const USER_A = 'econ-user-alice';
const USER_B = 'econ-user-bob';
const USER_C = 'econ-user-charlie';
const SYSTEM_USER_ID = 'system';

async function setupBase() {
  prisma = getTestPrisma();
  await cleanDatabase(prisma);

  await prisma.user.create({ data: { id: SYSTEM_USER_ID, displayName: 'System' } });

  await prisma.organisation.create({
    data: { id: ORG_ID, name: 'Econ Test Org', tenantId: 'econ-tenant-1' },
  });

  await prisma.group.createMany({
    data: [
      { id: GROUP_A, orgId: ORG_ID, name: 'Group A', timezone: 'UTC', dailyAllocation: 5 },
      { id: GROUP_B, orgId: ORG_ID, name: 'Group B', timezone: 'UTC', dailyAllocation: 10 },
    ],
  });

  await prisma.user.createMany({
    data: [
      { id: USER_A, displayName: 'Alice' },
      { id: USER_B, displayName: 'Bob' },
      { id: USER_C, displayName: 'Charlie' },
    ],
  });

  // All users in Group A; Alice and Bob also in Group B
  await prisma.groupMembership.createMany({
    data: [
      { userId: USER_A, groupId: GROUP_A },
      { userId: USER_B, groupId: GROUP_A },
      { userId: USER_C, groupId: GROUP_A },
      { userId: USER_A, groupId: GROUP_B },
      { userId: USER_B, groupId: GROUP_B },
    ],
  });
}

beforeEach(async () => {
  await setupBase();
});

afterAll(async () => {
  await disconnectTestPrisma();
});

describe('getGiveableBalance', () => {
  it('Test 1: new user with 1 allocation of 5 has giveable=5', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-01'));
    const balance = await getGiveableBalance(USER_A, GROUP_A);
    expect(balance).toBe(5);
  });

  it('Test 2: user who gave 3 from allocation of 5 has giveable=2', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-02'));
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 3 },
      'test2-activity-001',
    );
    const balance = await getGiveableBalance(USER_A, GROUP_A);
    expect(balance).toBe(2);
  });

  it('Test 3: user whose giveable expired has giveable=0', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-03'));
    await recordExpiry(GROUP_A, new Date('2026-01-04'));
    const balance = await getGiveableBalance(USER_A, GROUP_A);
    expect(balance).toBe(0);
  });

  it('Test 4: user who converted 2 received to giveable has giveable increased by 2', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-05'));
    // Give Alice some received briqs first (Bob gives to Alice)
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: 'test4-give-credit-alice',
        type: 'give',
        amount: 5,
        groupId: GROUP_A,
        actorId: USER_B,
        recipientId: USER_A,
        sourceCommand: '/give',
      },
    });
    // Alice converts 2 received to giveable
    await recordConversion({ userId: USER_A, groupId: GROUP_A, amount: 2 }, 'test4-conv-001');
    const balance = await getGiveableBalance(USER_A, GROUP_A);
    expect(balance).toBe(7); // 5 (allocation) + 2 (convert_in)
  });
});

describe('getReceivedBalance', () => {
  it('Test 5: new user has received=0 (ECON-03)', async () => {
    const balance = await getReceivedBalance(USER_A, GROUP_A);
    expect(balance).toBe(0);
  });

  it('Test 6: user who received 3 via give has received=3', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-06'));
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 3 },
      'test6-activity-001',
    );
    const balance = await getReceivedBalance(USER_B, GROUP_A);
    expect(balance).toBe(3);
  });

  it('Test 7: user who converted 2 received to giveable has received decreased by 2', async () => {
    // Give Bob 5 received
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: 'test7-give-credit-bob',
        type: 'give',
        amount: 5,
        groupId: GROUP_A,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });
    // Bob converts 2 received to giveable
    await recordConversion({ userId: USER_B, groupId: GROUP_A, amount: 2 }, 'test7-conv-001');
    const balance = await getReceivedBalance(USER_B, GROUP_A);
    expect(balance).toBe(3); // 5 received - 2 converted = 3
  });

  it('Test 8: expiry does NOT reduce received balance (ECON-04)', async () => {
    // Give Bob some received
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: 'test8-give-credit-bob',
        type: 'give',
        amount: 4,
        groupId: GROUP_A,
        actorId: USER_A,
        recipientId: USER_B,
        sourceCommand: '/give',
      },
    });
    // Also give Bob some giveable via allocation, then expire it
    await recordAllocation(GROUP_A, new Date('2026-01-08'));
    await recordExpiry(GROUP_A, new Date('2026-01-09'));

    // Bob's received should still be 4 — expiry must not touch it
    const received = await getReceivedBalance(USER_B, GROUP_A);
    expect(received).toBe(4);
  });
});

describe('runDailyReset', () => {
  it('Test 9: runs expiry then allocation — giveable before reset is expired, new allocation granted', async () => {
    // First give Alice some giveable
    await recordAllocation(GROUP_A, new Date('2026-01-10'));
    const beforeBalance = await getGiveableBalance(USER_A, GROUP_A);
    expect(beforeBalance).toBe(5);

    // Run daily reset for the next day
    await runDailyReset(GROUP_A, new Date('2026-01-11'));

    // Alice's balance should be exactly 5 (old 5 expired, new 5 allocated)
    const afterBalance = await getGiveableBalance(USER_A, GROUP_A);
    expect(afterBalance).toBe(5);

    // Verify expiry entry was created
    const expiryEntries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_A, type: 'expiry' },
    });
    expect(expiryEntries.length).toBeGreaterThan(0);

    // Verify allocation entries were created for the new date
    const allocEntries = await prisma.ledgerEntry.findMany({
      where: {
        groupId: GROUP_A,
        type: 'allocation',
        idempotencyKey: { contains: '2026-01-11' },
      },
    });
    expect(allocEntries.length).toBe(3); // 3 members
  });

  it('Test 10: after reset, each member giveable equals dailyAllocation', async () => {
    // Give Alice some allocation on Jan 12, Alice gives 2 away
    await recordAllocation(GROUP_A, new Date('2026-01-12'));
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 2 },
      'test10-activity-001',
    );
    // Confirm Alice has 3
    expect(await getGiveableBalance(USER_A, GROUP_A)).toBe(3);

    // Run daily reset for Jan 13
    await runDailyReset(GROUP_A, new Date('2026-01-13'));

    // After reset: Alice's old 3 expired, new 5 allocated → giveable = 5
    expect(await getGiveableBalance(USER_A, GROUP_A)).toBe(5);
    expect(await getGiveableBalance(USER_B, GROUP_A)).toBe(5);
    expect(await getGiveableBalance(USER_C, GROUP_A)).toBe(5);
  });

  it('Test 11: running reset twice for same date is idempotent', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-14'));
    await runDailyReset(GROUP_A, new Date('2026-01-15'));
    await runDailyReset(GROUP_A, new Date('2026-01-15')); // duplicate

    const allEntries = await prisma.ledgerEntry.findMany({
      where: { groupId: GROUP_A },
    });

    // Only the initial allocation (Jan 14) + expiry (Jan 15) + allocation (Jan 15)
    // Each member should have exactly one expiry and one allocation for Jan 15
    const jan15Alloc = allEntries.filter(
      e => e.type === 'allocation' && e.idempotencyKey.includes('2026-01-15'),
    );
    const jan15Expiry = allEntries.filter(
      e => e.type === 'expiry' && e.idempotencyKey.includes('2026-01-15'),
    );
    expect(jan15Alloc).toHaveLength(3); // 3 members, exactly once
    expect(jan15Expiry).toHaveLength(3); // 3 members, exactly once
  });
});

describe('Multi-group isolation', () => {
  it('Test 12: give in Group A does not affect balance in Group B (MGRP-02)', async () => {
    // Allocate in both groups
    await recordAllocation(GROUP_A, new Date('2026-01-20'));
    await recordAllocation(GROUP_B, new Date('2026-01-20'));

    // Alice gives 2 to Bob in Group A
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 2 },
      'test12-activity-001',
    );

    // Alice's Group A giveable should be 3
    expect(await getGiveableBalance(USER_A, GROUP_A)).toBe(3);

    // Alice's Group B giveable should be unchanged at 10
    expect(await getGiveableBalance(USER_A, GROUP_B)).toBe(10);

    // Bob's Group A received should be 2
    expect(await getReceivedBalance(USER_B, GROUP_A)).toBe(2);

    // Bob's Group B received should be 0 (give was in A, not B)
    expect(await getReceivedBalance(USER_B, GROUP_B)).toBe(0);
  });

  it('Test 13: independent allocations per group (Group A=5, Group B=10) (D-07)', async () => {
    await recordAllocation(GROUP_A, new Date('2026-01-21'));
    await recordAllocation(GROUP_B, new Date('2026-01-21'));

    expect(await getGiveableBalance(USER_A, GROUP_A)).toBe(5);
    expect(await getGiveableBalance(USER_A, GROUP_B)).toBe(10);
  });
});

describe('checkEconomyInvariant', () => {
  it('Test 14: invariant holds after allocation + give + expiry + conversion sequence', async () => {
    // Set up a complex scenario
    await recordAllocation(GROUP_A, new Date('2026-02-01'));

    // Alice gives 3 to Bob (uses recordGive which creates both debit and credit)
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 3 },
      'test14-activity-001',
    );

    // Charlie gives 2 to Bob (uses recordGive for proper debit/credit pair)
    await recordGive(
      { senderId: USER_C, recipientId: USER_B, groupId: GROUP_A, amount: 2 },
      'test14-activity-002',
    );

    // Run expiry for next day
    await recordExpiry(GROUP_A, new Date('2026-02-02'));

    // New allocation for next day
    await recordAllocation(GROUP_A, new Date('2026-02-02'));

    // Bob converts 2 received to giveable
    await recordConversion({ userId: USER_B, groupId: GROUP_A, amount: 2 }, 'test14-conv-001');

    const result = await checkEconomyInvariant(GROUP_A);
    expect(result.valid).toBe(true);
  });

  it('Test 15: convert is supply-neutral — SUM(convert_out) + SUM(convert_in) = 0 (ECON-06)', async () => {
    // Give Bob received briqs via proper recordGive (creates debit for Alice and credit for Bob)
    await recordAllocation(GROUP_A, new Date('2026-02-10'));
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 5 },
      'test15-give-001',
    );

    // Bob converts in two batches
    await recordConversion({ userId: USER_B, groupId: GROUP_A, amount: 3 }, 'test15-conv-001');
    await recordConversion({ userId: USER_B, groupId: GROUP_A, amount: 2 }, 'test15-conv-002');

    const result = await checkEconomyInvariant(GROUP_A);
    expect(result.valid).toBe(true);

    // Verify supply neutrality directly
    const { prisma: testPrisma } = await import('@briqs/db');
    const convertOut = await testPrisma.ledgerEntry.aggregate({
      where: { groupId: GROUP_A, type: 'convert_out' },
      _sum: { amount: true },
    });
    const convertIn = await testPrisma.ledgerEntry.aggregate({
      where: { groupId: GROUP_A, type: 'convert_in' },
      _sum: { amount: true },
    });
    expect((convertOut._sum.amount ?? 0) + (convertIn._sum.amount ?? 0)).toBe(0);
  });
});
