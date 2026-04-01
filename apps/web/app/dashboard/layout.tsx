import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { SidebarNav } from '@/components/sidebar-nav';

export default async function DashboardLayout({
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

  return (
    <div className="flex min-h-screen">
      <SidebarNav
        user={{
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image,
        }}
        isAdmin={!!adminMembership}
      />
      <main className="flex-1" style={{ maxWidth: '960px', margin: '0 auto' }}>
        <div style={{ padding: '32px' }}>{children}</div>
      </main>
    </div>
  );
}
