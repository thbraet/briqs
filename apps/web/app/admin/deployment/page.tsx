import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { ShieldCheck, ExternalLink } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import {
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { buttonVariants } from '@/components/ui/button';
import {
  buildConsentUrl,
  generateConsentState,
  REQUIRED_PERMISSIONS,
} from '@/lib/consent';
import { checkConnectivity, getPendingMessageCount } from './actions';
import { ConnectivityChecker } from './connectivity-checker';

interface DeploymentPageProps {
  searchParams: Promise<{ consent?: string; message?: string }>;
}

export default async function DeploymentPage({ searchParams }: DeploymentPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  const params = await searchParams;

  // Find admin's group (first admin group — multi-group UI is v2 scope)
  const adminMembership = await prisma.groupMembership.findFirst({
    where: { userId: session.user.id, role: 'admin' },
    include: {
      group: {
        include: { org: true },
      },
    },
  });

  const group = adminMembership?.group ?? null;
  const org = group?.org ?? null;

  // Generate consent URL (will throw if MICROSOFT_APP_ID not set)
  let consentUrl: string | null = null;
  let consentUrlError: string | null = null;

  if (org?.tenantId) {
    try {
      const csrfState = generateConsentState(session.user.id);
      consentUrl = buildConsentUrl(org.tenantId, csrfState);
    } catch (err) {
      consentUrlError = err instanceof Error ? err.message : 'Could not generate consent URL';
    }
  }

  const pendingCount = await getPendingMessageCount();

  return (
    <TooltipProvider>
      <div>
        {/* Consent callback status alert */}
        {params.consent === 'success' && (
          <div
            className="mb-6 rounded-lg p-4 text-sm"
            style={{
              backgroundColor: '#DCFCE7',
              color: '#16A34A',
              border: '1px solid #16A34A',
            }}
          >
            Admin consent granted successfully.
          </div>
        )}
        {params.consent === 'error' && (
          <div
            className="mb-6 rounded-lg p-4 text-sm"
            style={{
              backgroundColor: '#FEE2E2',
              color: 'var(--color-destructive)',
              border: '1px solid var(--color-destructive)',
            }}
          >
            Consent error: {params.message ?? 'Unknown error'}
          </div>
        )}

        {/* Page heading */}
        <div className="mb-2 flex items-center gap-3">
          <ShieldCheck size={20} aria-hidden={true} style={{ color: 'var(--color-text)' }} />
          <h1 className="text-xl font-semibold" style={{ color: 'var(--color-text)' }}>
            Deploy to Teams
          </h1>
        </div>

        <Separator style={{ marginTop: '8px', marginBottom: '8px', backgroundColor: 'var(--color-border)' }} />

        <div className="flex flex-col gap-12 mt-6">
          {/* Required Permissions card */}
          <div
            className="rounded-lg p-6"
            style={{
              backgroundColor: 'var(--color-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2 className="text-base font-medium mb-4" style={{ color: 'var(--color-text)' }}>
              Admin permissions required
            </h2>
            <ul className="flex flex-col gap-3">
              {REQUIRED_PERMISSIONS.map((perm) => (
                <li key={perm.scope} className="flex items-start gap-2">
                  <Tooltip>
                    <TooltipTrigger>
                      <span
                        className="text-sm font-medium cursor-help underline decoration-dotted"
                        style={{ color: 'var(--color-text)' }}
                      >
                        {perm.scope}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{perm.description}</TooltipContent>
                  </Tooltip>
                  <span
                    className="text-xs rounded px-1.5 py-0.5 shrink-0"
                    style={{
                      backgroundColor: 'var(--color-accent-surface)',
                      color: 'var(--color-accent)',
                    }}
                  >
                    {perm.type}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Grant Admin Consent card */}
          <div
            className="rounded-lg p-6"
            style={{
              backgroundColor: 'var(--color-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2 className="text-base font-medium mb-4" style={{ color: 'var(--color-text)' }}>
              Grant admin consent
            </h2>

            {!group ? (
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Set up your group first before deploying to Teams.{' '}
                <a href="/admin/wizard" style={{ color: 'var(--color-accent)', textDecoration: 'underline' }}>
                  Go to wizard
                </a>
              </p>
            ) : consentUrlError ? (
              <p className="text-sm" style={{ color: 'var(--color-destructive)' }}>
                Could not generate the consent link. Check that MICROSOFT_APP_ID is set in environment variables.
              </p>
            ) : (
              <>
                <p className="text-sm mb-3" style={{ color: 'var(--color-muted)' }}>
                  Your IT admin needs to approve Briq for your organisation. Send them this link — it
                  takes about two minutes.
                </p>
                <p className="text-sm mb-4" style={{ color: 'var(--color-muted)' }}>
                  Have your IT admin open this link and sign in with their admin account.
                </p>
                <a
                  href={consentUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'outline' })}
                >
                  <ExternalLink size={14} aria-hidden={true} />
                  Grant Admin Consent
                </a>
              </>
            )}
          </div>

          <Separator style={{ backgroundColor: 'var(--color-border)' }} />

          {/* Connectivity Status card */}
          <div
            className="rounded-lg p-6"
            style={{
              backgroundColor: 'var(--color-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2 className="text-base font-medium mb-4" style={{ color: 'var(--color-text)' }}>
              Connection check
            </h2>
            <ConnectivityChecker checkConnectivity={checkConnectivity} />
          </div>

          {/* DM Delivery Health */}
          <div
            className="rounded-lg p-6"
            style={{
              backgroundColor: 'var(--color-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2 className="text-base font-medium mb-4" style={{ color: 'var(--color-text)' }}>
              DM delivery health
            </h2>
            {pendingCount === 0 ? (
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                All messages delivered
              </p>
            ) : (
              <p className="text-sm" style={{ color: 'var(--color-accent)' }}>
                {pendingCount} user{pendingCount !== 1 ? 's' : ''} have undelivered messages — they&apos;ll
                receive them next time they interact with the bot
              </p>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
