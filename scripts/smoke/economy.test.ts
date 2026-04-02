/**
 * Economy Invariant Smoke Test (SC-4a)
 *
 * Validates that the economy invariant holds for all active groups
 * in the production/staging database.
 *
 * Required env vars:
 *   SMOKE_DATABASE_URL — direct PostgreSQL connection string
 */

import { describe, it, afterAll, expect } from 'vitest';
import { PrismaClient } from '@briqs/db';
import { checkEconomyInvariant } from '@briqs/services';

const DATABASE_URL = process.env.SMOKE_DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error('SMOKE_DATABASE_URL env var is required to run smoke tests');
}

const prisma = new PrismaClient({
  datasources: {
    db: { url: DATABASE_URL },
  },
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Economy invariant (SC-4a)', () => {
  it('holds for all active groups', async () => {
    const groups = await prisma.group.findMany({
      where: { active: true },
      select: { id: true, name: true },
    });

    if (groups.length === 0) {
      console.warn('No active groups found — economy invariant check skipped');
      return;
    }

    const results: Array<{ groupId: string; valid: boolean; details: string }> = [];

    for (const group of groups) {
      const result = await checkEconomyInvariant(group.id);
      results.push({ groupId: group.id, ...result });
      if (!result.valid) {
        console.error(`Economy invariant FAILED for group "${group.name}" (${group.id}): ${result.details}`);
      } else {
        console.log(`Economy invariant OK for group "${group.name}": ${result.details}`);
      }
    }

    const failures = results.filter((r) => !r.valid);
    expect(failures, `Economy invariant violations: ${failures.map((f) => f.details).join('; ')}`).toHaveLength(0);
  });
});
