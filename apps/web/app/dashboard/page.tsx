import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  return (
    <div>
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <p className="mt-2" style={{ color: 'var(--color-muted)' }}>
        Welcome, {session.user.name ?? 'there'}.
      </p>
    </div>
  );
}
