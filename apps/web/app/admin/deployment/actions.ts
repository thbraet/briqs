'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';

/**
 * Verify the current session user is an admin of at least one group.
 * Calls notFound() if not authenticated or not an admin.
 */
async function verifyAdmin() {
  const session = await auth();
  if (!session?.user?.id) notFound();

  const membership = await prisma.groupMembership.findFirst({
    where: { userId: session.user.id, role: 'admin' },
  });

  if (!membership) notFound();

  return session;
}

export type ConnectivityResult = {
  status: 'connected' | 'disconnected' | 'error';
  message: string;
  checkedAt: string;
};

/**
 * Check whether the bot server's /health endpoint is reachable.
 * Uses BOT_HEALTH_URL env var (e.g. http://briq-bot.up.railway.app:3979/health).
 */
export async function checkConnectivity(): Promise<ConnectivityResult> {
  await verifyAdmin();

  const botHealthUrl = process.env.BOT_HEALTH_URL;
  const checkedAt = new Date().toISOString();

  if (!botHealthUrl) {
    return {
      status: 'error',
      message: 'BOT_HEALTH_URL is not configured',
      checkedAt,
    };
  }

  try {
    const response = await fetch(botHealthUrl, {
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      const body = await response.json().catch(() => null);
      const isHealthy = body && typeof body === 'object' && body.status === 'ok';

      if (isHealthy) {
        return {
          status: 'connected',
          message: 'Connected — bot is reachable',
          checkedAt,
        };
      }
    }

    return {
      status: 'disconnected',
      message: 'Not reachable — check that the bot is running and the URL is correct',
      checkedAt,
    };
  } catch {
    return {
      status: 'disconnected',
      message: 'Not reachable — check that the bot is running and the URL is correct',
      checkedAt,
    };
  }
}

/**
 * Return the count of distinct users who have undelivered pending messages (D-02).
 * Returns the number of unique users, not total message count.
 */
export async function getPendingMessageCount(): Promise<number> {
  await verifyAdmin();

  const result = await prisma.pendingMessage.findMany({
    select: { userId: true },
    distinct: ['userId'],
  });

  return result.length;
}
