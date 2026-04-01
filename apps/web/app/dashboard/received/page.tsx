import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { HistoryList } from '@/components/history-list';

interface ReceivedPageProps {
  searchParams: Promise<{ group?: string }>;
}

export default async function ReceivedPage({ searchParams }: ReceivedPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  const memberships = await prisma.groupMembership.findMany({
    where: { userId: session.user.id },
    include: { group: true },
    orderBy: { joinedAt: 'asc' },
  });

  if (memberships.length === 0) redirect('/dashboard');

  const groups = memberships.map((m) => ({ id: m.groupId, name: m.group.name }));

  const resolvedParams = await searchParams;
  const groupId =
    resolvedParams.group && groups.some((g) => g.id === resolvedParams.group)
      ? resolvedParams.group
      : groups[0].id;

  return (
    <div>
      <h1
        style={{
          fontSize: '20px',
          fontWeight: 600,
          lineHeight: 1.2,
          color: 'var(--color-text)',
        }}
      >
        Received
      </h1>
      <div style={{ marginTop: '24px' }}>
        <Suspense fallback={null}>
          <HistoryList tab="received" groupId={groupId} />
        </Suspense>
      </div>
    </div>
  );
}
