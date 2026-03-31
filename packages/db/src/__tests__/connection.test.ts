/**
 * Database package smoke tests — verify connection and schema access.
 * Economy invariant tests are in @briqs/services to avoid circular dependencies.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { getTestPrisma, disconnectTestPrisma } from '../test-helpers';

afterAll(async () => {
  await disconnectTestPrisma();
});

describe('@briqs/db package', () => {
  it('can connect to the database', async () => {
    const prisma = getTestPrisma();
    // Basic connectivity check
    const count = await prisma.organisation.count();
    expect(typeof count).toBe('number');
  });

  it('exports prisma client and types', async () => {
    const { prisma, PrismaClient } = await import('../index');
    expect(prisma).toBeDefined();
    expect(PrismaClient).toBeDefined();
  });

  it('exports test helpers', async () => {
    const { cleanDatabase, getTestPrisma: getTestPrismaFn } = await import('../test-helpers');
    expect(cleanDatabase).toBeDefined();
    expect(getTestPrismaFn).toBeDefined();
  });
});
