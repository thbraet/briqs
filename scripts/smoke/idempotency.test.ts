/**
 * Idempotency Smoke Test (SC-4c)
 *
 * Validates that the unique constraint on idempotencyKey in ledger_entries
 * prevents duplicate entries from being created (e.g., from Teams retries).
 *
 * Required env vars:
 *   SMOKE_DATABASE_URL — direct PostgreSQL connection string
 */

import { describe, it, afterEach, afterAll, expect } from 'vitest';
import { PrismaClient } from '@briqs/db';

const DATABASE_URL = process.env.SMOKE_DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error('SMOKE_DATABASE_URL env var is required to run smoke tests');
}

const prisma = new PrismaClient({
  datasources: {
    db: { url: DATABASE_URL },
  },
});

// Track test entries for cleanup
let testIdempotencyKey: string | null = null;

afterEach(async () => {
  // Clean up test entry created during the test
  if (testIdempotencyKey) {
    await prisma.ledgerEntry.deleteMany({
      where: { idempotencyKey: testIdempotencyKey },
    });
    testIdempotencyKey = null;
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Idempotency (SC-4c)', () => {
  it('unique constraint prevents duplicate ledger entries with the same idempotencyKey', async () => {
    // Find a group and user to create test entries under
    const group = await prisma.group.findFirst({
      where: { active: true },
      select: { id: true },
    });
    const user = await prisma.user.findFirst({
      select: { id: true },
    });

    if (!group || !user) {
      console.warn('No group or user found — idempotency test skipped (empty database)');
      return;
    }

    // Generate a unique idempotencyKey for this test run
    testIdempotencyKey = `smoke-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    // Insert the first ledger entry
    await prisma.ledgerEntry.create({
      data: {
        idempotencyKey: testIdempotencyKey,
        type: 'allocation',
        amount: 5,
        groupId: group.id,
        actorId: user.id,
        sourceCommand: 'smoke-test',
      },
    });

    // Attempt to insert a second entry with the same idempotencyKey
    // Expect a unique constraint violation (Prisma error code P2002)
    let duplicateError: Error | null = null;
    try {
      await prisma.ledgerEntry.create({
        data: {
          idempotencyKey: testIdempotencyKey,
          type: 'allocation',
          amount: 5,
          groupId: group.id,
          actorId: user.id,
          sourceCommand: 'smoke-test-duplicate',
        },
      });
    } catch (err) {
      duplicateError = err as Error;
    }

    expect(duplicateError, 'Expected duplicate insert to throw a unique constraint error').not.toBeNull();

    // Verify the error is a Prisma unique constraint violation (P2002)
    expect(
      (duplicateError as any)?.code,
      `Expected Prisma error code P2002, got: ${(duplicateError as any)?.code}`,
    ).toBe('P2002');

    // Verify exactly one entry exists with this key
    const count = await prisma.ledgerEntry.count({
      where: { idempotencyKey: testIdempotencyKey },
    });
    expect(count, `Expected exactly 1 ledger entry with idempotencyKey, found ${count}`).toBe(1);
  });
});
