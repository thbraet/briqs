import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import WizardShell from '@/components/wizard/wizard-shell';

export default async function WizardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect('/sign-in');
  }

  // Check if user has a draft group to resume
  const draftMembership = await prisma.groupMembership.findFirst({
    where: {
      userId: session.user.id,
      role: 'admin',
      group: {
        active: false,
      },
    },
    include: {
      group: true,
    },
    orderBy: {
      joinedAt: 'desc',
    },
  });

  const draftGroupId = draftMembership?.groupId ?? null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FAFAF7' }}>
      <div className="container mx-auto">
        <div className="pt-8 pb-4 px-4">
          <h1 className="text-xl font-semibold" style={{ color: '#1C1917' }}>
            Set Up Your Group
          </h1>
          <p className="text-sm mt-1" style={{ color: '#78716C' }}>
            Complete these steps to get your group live in Microsoft Teams.
          </p>
        </div>
        <WizardShell groupId={draftGroupId} />
      </div>
    </div>
  );
}
