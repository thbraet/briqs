import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Badge } from '@/components/ui/badge';
import { GroupDetailsSection } from '@/components/settings/group-details-section';
import { MembersSection } from '@/components/settings/members-section';
import { ChannelSection } from '@/components/settings/channel-section';
import { SummarySection } from '@/components/settings/summary-section';

export default async function AdminSettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  // Find the admin's group (first admin group — multi-group UI is v2 scope)
  const adminMembership = await prisma.groupMembership.findFirst({
    where: { userId: session.user.id, role: 'admin' },
    include: {
      group: {
        include: {
          memberships: {
            include: { user: true },
            orderBy: { joinedAt: 'asc' },
          },
        },
      },
    },
  });

  // No admin group: redirect to wizard
  if (!adminMembership) redirect('/admin/wizard');

  const group = adminMembership.group;

  // Group inactive: redirect to wizard to complete setup or reactivate
  if (!group.active) redirect('/admin/wizard');

  // Map memberships to the shape expected by MembersSection
  const members = group.memberships.map((m) => ({
    userId: m.userId,
    displayName: m.user.displayName,
    email: m.user.email,
    role: m.role as 'admin' | 'member',
  }));

  return (
    <div>
      {/* Page heading */}
      <div className="mb-8 flex items-center gap-3">
        <h1 className="text-xl font-semibold" style={{ color: 'var(--color-text)' }}>
          Group Settings
        </h1>
        <Badge variant="outline" style={{ color: 'var(--color-accent)', borderColor: 'var(--color-accent)' }}>
          {group.name}
        </Badge>
      </div>

      {/* Settings sections with 48px gap between each */}
      <div className="flex flex-col gap-12">
        <GroupDetailsSection
          groupId={group.id}
          name={group.name}
          timezone={group.timezone}
          dailyAllocation={group.dailyAllocation}
          active={group.active}
        />

        <MembersSection
          groupId={group.id}
          currentUserId={session.user.id}
          members={members}
        />

        <ChannelSection
          groupId={group.id}
          currentChannelId={group.summaryChannelConversationId}
        />

        <SummarySection
          groupId={group.id}
          summaryTime={group.summaryTime}
          minSummaryThreshold={group.minSummaryThreshold}
          customEmoji={group.customEmoji}
        />
      </div>
    </div>
  );
}
