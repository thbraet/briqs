'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';

// Helper: verify the current session user is an admin of the given group.
// Returns the session if valid; calls notFound() if not.
async function verifyAdmin(groupId: string) {
  const session = await auth();
  if (!session?.user?.id) notFound();

  const membership = await prisma.groupMembership.findFirst({
    where: { userId: session.user.id, groupId, role: 'admin' },
  });

  if (!membership) notFound();

  return session;
}

// ─────────────────────────────────────────────
// ADMN-01 / ongoing: group name, timezone, daily allocation
// ─────────────────────────────────────────────

const groupDetailsSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  timezone: z.string().min(1).optional(),
  dailyAllocation: z.number().int().min(1).max(100).optional(),
});

export async function updateGroupDetails(
  groupId: string,
  data: { name?: string; timezone?: string; dailyAllocation?: number }
): Promise<{ success: true }> {
  const session = await verifyAdmin(groupId);
  void session; // used only for auth check

  const parsed = groupDetailsSchema.parse(data);
  await prisma.group.update({ where: { id: groupId }, data: parsed });
  revalidatePath('/admin/settings');
  return { success: true };
}

// ─────────────────────────────────────────────
// ADMN-02: remove member from group
// ─────────────────────────────────────────────

export async function removeMember(
  groupId: string,
  userId: string
): Promise<{ success: true }> {
  const session = await verifyAdmin(groupId);

  // Cannot remove self
  if (session.user?.id === userId) {
    throw new Error('You cannot remove yourself from the group.');
  }

  await prisma.groupMembership.delete({
    where: { userId_groupId: { userId, groupId } },
  });

  revalidatePath('/admin/settings');
  return { success: true };
}

// ─────────────────────────────────────────────
// ADMN-03: update summary channel
// ─────────────────────────────────────────────

export async function updateChannel(
  groupId: string,
  channelConversationId: string
): Promise<{ success: true }> {
  await verifyAdmin(groupId);

  await prisma.group.update({
    where: { id: groupId },
    data: { summaryChannelConversationId: channelConversationId },
  });

  revalidatePath('/admin/settings');
  return { success: true };
}

// ─────────────────────────────────────────────
// ADMN-04, ADMN-05, ADMN-06: summary configuration
// ─────────────────────────────────────────────

const summaryConfigSchema = z.object({
  summaryTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  minSummaryThreshold: z.number().int().min(1).max(100).optional(),
  customEmoji: z.string().nullable().optional(),
});

export async function updateSummaryConfig(
  groupId: string,
  data: {
    summaryTime?: string;
    minSummaryThreshold?: number;
    customEmoji?: string | null;
  }
): Promise<{ success: true }> {
  await verifyAdmin(groupId);

  const parsed = summaryConfigSchema.parse(data);
  await prisma.group.update({ where: { id: groupId }, data: parsed });

  revalidatePath('/admin/settings');
  return { success: true };
}

// ─────────────────────────────────────────────
// Group deactivation / reactivation
// ─────────────────────────────────────────────

export async function toggleGroupActive(
  groupId: string,
  active: boolean
): Promise<{ success: true }> {
  await verifyAdmin(groupId);

  await prisma.group.update({ where: { id: groupId }, data: { active } });

  revalidatePath('/admin/settings');
  return { success: true };
}
