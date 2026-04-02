import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { groupId } = await params;

  // Verify the caller is an admin of this group (privacy guard)
  const membership = await prisma.groupMembership.findFirst({
    where: {
      groupId,
      userId: session.user.id,
      role: 'admin',
    },
  });

  if (!membership) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      name: true,
      timezone: true,
      dailyAllocation: true,
      summaryTime: true,
      summaryChannelConversationId: true,
      customEmoji: true,
      minSummaryThreshold: true,
    },
  });

  if (!group) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const memberCount = await prisma.groupMembership.count({
    where: { groupId },
  });

  return NextResponse.json({ group, memberCount });
}
