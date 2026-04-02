import { auth } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SidebarNav } from '@/components/sidebar-nav';
import { getPendingMessageCount } from './deployment/actions';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  // Check if user is admin in any group
  const adminMembership = await prisma.groupMembership.findFirst({
    where: { userId: session.user.id, role: 'admin' },
  });

  // D-12: Return 404 for non-admins (don't confirm admin pages exist)
  if (!adminMembership) notFound();

  const pendingCount = await getPendingMessageCount();

  return (
    <div className="flex min-h-screen">
      <SidebarNav
        user={{
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image,
        }}
        isAdmin={true}
        pendingDmCount={pendingCount}
      />
      <main className="flex-1" style={{ maxWidth: '960px', margin: '0 auto' }}>
        <div style={{ padding: '32px' }}>{children}</div>
      </main>
    </div>
  );
}
