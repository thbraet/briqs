/**
 * Admin consent URL helpers for Microsoft Entra tenant-wide consent flow.
 * Used by the deployment page to generate the admin consent URL and validate CSRF state.
 */

export const REQUIRED_PERMISSIONS = [
  {
    scope: 'TeamsAppInstallation.ReadWriteSelfForUser.All',
    type: 'Application',
    description: 'Install the bot for users — lets Briq reach people via direct message',
  },
  {
    scope: 'User.Read.All',
    type: 'Application',
    description: 'Look up user details — so Briq knows who to notify',
  },
  {
    scope: 'Chat.ReadWrite',
    type: 'Delegated',
    description: 'Send and read messages in personal chats — for DM notifications',
  },
] as const;

/**
 * Build the Microsoft Entra admin consent URL for a given tenant.
 * Throws if MICROSOFT_APP_ID is not set.
 */
export function buildConsentUrl(tenantId: string, csrfState: string): string {
  const clientId = process.env.MICROSOFT_APP_ID;
  if (!clientId) {
    throw new Error('MICROSOFT_APP_ID environment variable is not set');
  }

  const redirectUri = `${process.env.NEXTAUTH_URL}/api/consent/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    state: csrfState,
  });

  return `https://login.microsoftonline.com/${tenantId}/adminconsent?${params.toString()}`;
}

/**
 * Generate a CSRF state token for the admin consent flow.
 * Encodes sessionId + timestamp as base64 for pilot simplicity.
 * Production use: replace with HMAC-signed token.
 */
export function generateConsentState(sessionId: string): string {
  const payload = `${sessionId}:${Date.now()}`;
  return Buffer.from(payload).toString('base64url');
}

/**
 * Validate a consent state token against the current session.
 * Returns true if the state was generated for this sessionId.
 */
export function validateConsentState(state: string, sessionId: string): boolean {
  try {
    const decoded = Buffer.from(state, 'base64url').toString('utf8');
    return decoded.startsWith(`${sessionId}:`);
  } catch {
    return false;
  }
}
