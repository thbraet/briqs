import { PrismaClient } from './generated/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

let testPrisma: PrismaClient | null = null;

export function getTestPrisma(): PrismaClient {
  if (!testPrisma) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    testPrisma = new PrismaClient({ adapter });
  }
  return testPrisma;
}

export async function cleanDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction([
    prisma.praiseReaction.deleteMany(),
    prisma.praiseMessage.deleteMany(),
    prisma.summaryLog.deleteMany(),
    prisma.ledgerEntry.deleteMany(),
    prisma.groupMembership.deleteMany(),
    prisma.group.deleteMany(),
    prisma.user.deleteMany(),
    prisma.organisation.deleteMany(),
  ]);
}

export async function disconnectTestPrisma(): Promise<void> {
  if (testPrisma) {
    await testPrisma.$disconnect();
    testPrisma = null;
  }
}
