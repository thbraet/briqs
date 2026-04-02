import { PrismaClient } from './generated/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({ adapter });
export { PrismaClient, Prisma } from './generated/client';
export type {
  Organisation,
  Group,
  User,
  GroupMembership,
  LedgerEntry,
  EntryType,
  UserConversation,
  PendingMessage,
  Account,
  Session,
  VerificationToken,
  MemberRole,
} from './generated/client';
