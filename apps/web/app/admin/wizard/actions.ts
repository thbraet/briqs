'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// ─── Schemas ─────────────────────────────────────────────────────────────────

const createGroupSchema = z.object({
  name: z.string().min(1, 'Group name is required').max(100, 'Group name must be 100 characters or fewer'),
  timezone: z.string().min(1, 'Timezone is required'),
  dailyAllocation: z.coerce.number().int().min(1, 'Must be at least 1').max(100, 'Must be 100 or fewer'),
});

const configureSummarySchema = z.object({
  summaryTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Must be in HH:mm format'),
  minSummaryThreshold: z.coerce.number().int().min(1, 'Must be at least 1'),
  customEmoji: z.string().optional(),
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function verifyAdminAccess(groupId: string, userId: string) {
  const membership = await prisma.groupMembership.findFirst({
    where: {
      groupId,
      userId,
      role: 'admin',
    },
  });
  return membership !== null;
}

// ─── Actions ─────────────────────────────────────────────────────────────────

/**
 * Creates a draft group (active=false) and assigns the caller as admin.
 * ADMN-01
 */
export async function createGroup(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error('Not authenticated');
  }
  const userId = session.user.id;

  const raw = {
    name: formData.get('name'),
    timezone: formData.get('timezone'),
    dailyAllocation: formData.get('dailyAllocation'),
  };

  const parsed = createGroupSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((i) => i.message).join(', '));
  }

  const { name, timezone, dailyAllocation } = parsed.data;

  // Find or create Organisation via tenant ID stored in the Account record
  const account = await prisma.account.findFirst({
    where: { userId, provider: 'microsoft-entra-id' },
    select: { providerAccountId: true },
  });

  // Extract tenantId from issuer — stored as providerAccountId is the sub (AAD OID)
  // Use the AZURE_AD_TENANT_ID env var for the org lookup in v1
  const tenantId = process.env.AZURE_AD_TENANT_ID ?? 'unknown';

  const org = await prisma.organisation.upsert({
    where: { tenantId },
    create: {
      tenantId,
      name: 'My Organisation', // Admin can rename later via settings
    },
    update: {},
  });

  const group = await prisma.group.create({
    data: {
      orgId: org.id,
      name,
      timezone,
      dailyAllocation,
      active: false, // Draft until Go Live
    },
  });

  // Create GroupMembership for the creator with admin role (D-11)
  await prisma.groupMembership.create({
    data: {
      groupId: group.id,
      userId,
      role: 'admin',
    },
  });

  return { groupId: group.id };
}

/**
 * Adds members to a group. Verifies caller is admin.
 * ADMN-02
 */
export async function addMembers(groupId: string, userIds: string[]) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error('Not authenticated');
  }

  const isAdmin = await verifyAdminAccess(groupId, session.user.id);
  if (!isAdmin) {
    // Return 404-style error (D-12)
    throw new Error('Not found');
  }

  const added = await prisma.$transaction(async (tx) => {
    let count = 0;
    for (const uid of userIds) {
      // Upsert User record for the AAD user
      await tx.user.upsert({
        where: { id: uid },
        create: {
          id: uid,
          displayName: uid, // Placeholder — real name fetched via Graph when available
          name: uid,
          email: null,
        },
        update: {},
      });

      // Create membership (skip if already exists)
      const existing = await tx.groupMembership.findFirst({
        where: { groupId, userId: uid },
      });
      if (!existing) {
        await tx.groupMembership.create({
          data: {
            groupId,
            userId: uid,
            role: 'member',
          },
        });
        count++;
      }
    }
    return count;
  });

  return { added };
}

/**
 * Sets the summary channel for a group. Verifies caller is admin.
 * ADMN-03
 */
export async function setChannel(groupId: string, channelConversationId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error('Not authenticated');
  }

  const isAdmin = await verifyAdminAccess(groupId, session.user.id);
  if (!isAdmin) {
    throw new Error('Not found');
  }

  await prisma.group.update({
    where: { id: groupId },
    data: { summaryChannelConversationId: channelConversationId },
  });

  return { success: true };
}

/**
 * Configures summary delivery settings for a group. Verifies caller is admin.
 * ADMN-04, ADMN-05, ADMN-06
 */
export async function configureSummary(
  groupId: string,
  data: { summaryTime: string; minSummaryThreshold: number; customEmoji?: string }
) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error('Not authenticated');
  }

  const isAdmin = await verifyAdminAccess(groupId, session.user.id);
  if (!isAdmin) {
    throw new Error('Not found');
  }

  const parsed = configureSummarySchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((i) => i.message).join(', '));
  }

  const { summaryTime, minSummaryThreshold, customEmoji } = parsed.data;

  await prisma.group.update({
    where: { id: groupId },
    data: {
      summaryTime,
      minSummaryThreshold,
      customEmoji: customEmoji ?? null,
    },
  });

  return { success: true };
}

/**
 * Activates a draft group (sets active=true). Verifies caller is admin.
 * ADMN-09
 */
export async function goLive(groupId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error('Not authenticated');
  }

  const isAdmin = await verifyAdminAccess(groupId, session.user.id);
  if (!isAdmin) {
    throw new Error('Not found');
  }

  await prisma.group.update({
    where: { id: groupId, active: false },
    data: { active: true },
  });

  redirect('/admin/settings');
}
