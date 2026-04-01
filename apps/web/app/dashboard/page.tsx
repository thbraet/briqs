import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getReceivedBalance, getGiveableBalance } from '@briqs/services';
import { BalanceCards } from '@/components/balance-cards';
import { GroupSwitcher } from '@/components/group-switcher';

interface DashboardPageProps {
  searchParams: Promise<{ group?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  // Fetch user's group memberships — privacy: always uses session.user.id, never a URL param
  const memberships = await prisma.groupMembership.findMany({
    where: { userId: session.user.id },
    include: { group: true },
    orderBy: { joinedAt: 'asc' },
  });

  // Empty state: user not in any group
  if (memberships.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '320px',
          textAlign: 'center',
          gap: '12px',
        }}
      >
        <h2 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--color-text)', lineHeight: 1.2 }}>
          You&apos;re not in any briq groups yet.
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--color-muted)', maxWidth: '360px', lineHeight: 1.5 }}>
          Ask your admin to add you, or create a group to get started.
        </p>
        <Link
          href="/admin/wizard"
          style={{
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--color-accent)',
            textDecoration: 'none',
          }}
        >
          Create a group
        </Link>
      </div>
    );
  }

  const groups = memberships.map((m) => ({ id: m.groupId, name: m.group.name }));

  // Resolve selected group from search params — default to first group
  const resolvedParams = await searchParams;
  const selectedGroupId =
    resolvedParams.group && groups.some((g) => g.id === resolvedParams.group)
      ? resolvedParams.group
      : groups[0].id;

  const selectedGroup = groups.find((g) => g.id === selectedGroupId)!;

  // Fetch balances — privacy: always uses session.user.id, never a URL param
  const [receivedBalance, giveableBalance] = await Promise.all([
    getReceivedBalance(session.user.id, selectedGroupId),
    getGiveableBalance(session.user.id, selectedGroupId),
  ]);

  return (
    <div>
      {/* Group switcher (hidden for single-group users) */}
      {groups.length > 1 && (
        <Suspense fallback={null}>
          <GroupSwitcher groups={groups} selectedGroupId={selectedGroupId} />
        </Suspense>
      )}

      {/* Balance cards (DASH-01, DASH-02) */}
      <BalanceCards
        receivedBalance={receivedBalance}
        giveableBalance={giveableBalance}
        groupName={selectedGroup.name}
      />
    </div>
  );
}
