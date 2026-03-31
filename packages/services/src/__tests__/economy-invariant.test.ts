/**
 * Economy invariant integration tests (FOUND-04)
 * Complex multi-group, multi-user scenarios verifying supply conservation.
 * Located in @briqs/services to avoid circular dependency (@briqs/db → @briqs/services).
 */
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { getTestPrisma, cleanDatabase, disconnectTestPrisma } from '@briqs/db/test-helpers';
import type { PrismaClient } from '@briqs/db';
import {
  recordGive,
  recordAllocation,
  recordExpiry,
  recordConversion,
  checkEconomyInvariant,
} from '../index';

let prisma: PrismaClient;

const ORG_ID = 'inv-org-1';
const GROUP_A = 'inv-group-a';
const GROUP_B = 'inv-group-b';
const USER_A = 'inv-user-alice';
const USER_B = 'inv-user-bob';
const USER_C = 'inv-user-charlie';
const USER_D = 'inv-user-dave'; // Group B member
const SYSTEM_USER_ID = 'system';

beforeEach(async () => {
  prisma = getTestPrisma();
  await cleanDatabase(prisma);

  await prisma.user.create({ data: { id: SYSTEM_USER_ID, displayName: 'System' } });

  await prisma.organisation.create({
    data: { id: ORG_ID, name: 'Invariant Test Org', tenantId: 'inv-tenant-1' },
  });

  await prisma.group.createMany({
    data: [
      { id: GROUP_A, orgId: ORG_ID, name: 'Group A', timezone: 'UTC', dailyAllocation: 5 },
      { id: GROUP_B, orgId: ORG_ID, name: 'Group B', timezone: 'Europe/Amsterdam', dailyAllocation: 8 },
    ],
  });

  await prisma.user.createMany({
    data: [
      { id: USER_A, displayName: 'Alice' },
      { id: USER_B, displayName: 'Bob' },
      { id: USER_C, displayName: 'Charlie' },
      { id: USER_D, displayName: 'Dave' },
    ],
  });

  // Group A: Alice, Bob, Charlie; Group B: Alice, Dave
  await prisma.groupMembership.createMany({
    data: [
      { userId: USER_A, groupId: GROUP_A },
      { userId: USER_B, groupId: GROUP_A },
      { userId: USER_C, groupId: GROUP_A },
      { userId: USER_A, groupId: GROUP_B },
      { userId: USER_D, groupId: GROUP_B },
    ],
  });
});

afterAll(async () => {
  await disconnectTestPrisma();
});

describe('economy invariant — integration tests (FOUND-04)', () => {
  it('Test 16: complex multi-group multi-user scenario — invariant holds for both groups', async () => {
    // Day 1: allocate both groups
    await recordAllocation(GROUP_A, new Date('2026-03-01'));
    await recordAllocation(GROUP_B, new Date('2026-03-01'));

    // Alice gives 3 to Bob in Group A
    await recordGive(
      { senderId: USER_A, recipientId: USER_B, groupId: GROUP_A, amount: 3 },
      'inv16-give-alice-bob-a',
    );

    // Bob gives 2 to Charlie in Group A
    await recordGive(
      { senderId: USER_B, recipientId: USER_C, groupId: GROUP_A, amount: 2 },
      'inv16-give-bob-charlie-a',
    );

    // Alice gives 5 to Dave in Group B (Alice has 8 allocation in Group B)
    await recordGive(
      { senderId: USER_A, recipientId: USER_D, groupId: GROUP_B, amount: 5 },
      'inv16-give-alice-dave-b',
    );

    // Day 2: run daily reset for Group A (expiry + allocation)
    await recordExpiry(GROUP_A, new Date('2026-03-02'));
    await recordAllocation(GROUP_A, new Date('2026-03-02'));

    // Bob converts 2 of his received to giveable in Group A
    await recordConversion({ userId: USER_B, groupId: GROUP_A, amount: 2 }, 'inv16-conv-bob-a');

    // Check invariant for both groups
    const resultA = await checkEconomyInvariant(GROUP_A);
    expect(resultA.valid).toBe(true);

    const resultB = await checkEconomyInvariant(GROUP_B);
    expect(resultB.valid).toBe(true);
  });

  it('Test 17: mid-day join user receives full allocation — invariant still holds', async () => {
    // Day 1: allocate Group A for existing members (Alice, Bob, Charlie)
    await recordAllocation(GROUP_A, new Date('2026-03-05'));

    // Mid-day: a new user joins Group A and receives full daily allocation immediately (D-03)
    const NEW_USER = 'inv-user-eve';
    await prisma.user.create({ data: { id: NEW_USER, displayName: 'Eve' } });
    await prisma.groupMembership.create({
      data: { userId: NEW_USER, groupId: GROUP_A },
    });

    // Eve joins mid-day — she gets full allocation immediately
    // We simulate this by calling recordAllocation again for the same date
    // The idempotency key is per-user, so Eve gets allocated but existing users are skipped
    await recordAllocation(GROUP_A, new Date('2026-03-05'));

    // Alice gives 2 to Eve
    await recordGive(
      { senderId: USER_A, recipientId: NEW_USER, groupId: GROUP_A, amount: 2 },
      'inv17-give-alice-eve',
    );

    // Run daily reset
    await recordExpiry(GROUP_A, new Date('2026-03-06'));
    await recordAllocation(GROUP_A, new Date('2026-03-06'));

    // Check invariant
    const result = await checkEconomyInvariant(GROUP_A);
    expect(result.valid).toBe(true);
  });
});
