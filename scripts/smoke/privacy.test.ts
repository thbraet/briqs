/**
 * Privacy Boundary Smoke Test (SC-4b)
 *
 * Validates that:
 * 1. Unauthenticated requests to history API are rejected (401/302/404)
 * 2. Authenticated cross-user data access is not possible (when SMOKE_SESSION_TOKEN set)
 *
 * Required env vars:
 *   SMOKE_WEB_URL — URL of the deployed web app (e.g., https://briq.vercel.app)
 *
 * Optional env vars:
 *   SMOKE_SESSION_TOKEN — Auth.js session cookie for authenticated privacy test
 *                         If not set, the authenticated test is skipped with a warning
 */

import { describe, it, expect } from 'vitest';

const WEB_URL = process.env.SMOKE_WEB_URL;

if (!WEB_URL) {
  throw new Error('SMOKE_WEB_URL env var is required to run smoke tests');
}

describe('Privacy boundary (SC-4b)', () => {
  it('rejects unauthenticated requests to history endpoint', async () => {
    const response = await fetch(`${WEB_URL}/api/history?tab=given&groupId=test-group`, {
      redirect: 'manual',
    });

    // Accepted responses: 401 (unauthorized), 302 (redirect to sign-in), 404 (privacy: D-12)
    const acceptedStatuses = [401, 302, 404];
    expect(
      acceptedStatuses,
      `Expected unauthenticated request to be rejected with 401/302/404, got ${response.status}`,
    ).toContain(response.status);
  });

  it.skipIf(!process.env.SMOKE_SESSION_TOKEN)(
    'does not expose cross-user data when authenticated (SC-4b full)',
    async () => {
      const sessionToken = process.env.SMOKE_SESSION_TOKEN!;

      // Make request as User A with a cross-user query attempt
      // The API always uses session.user.id — URL params cannot override it
      const response = await fetch(`${WEB_URL}/api/history?tab=given&groupId=test-group`, {
        headers: {
          cookie: `authjs.session-token=${sessionToken}`,
        },
      });

      // Acceptable: 200 (own data only), 400 (invalid params), 404 (not in group)
      // Not acceptable: 403 would reveal endpoint exists (D-12), 500 is a server error
      expect([200, 400, 404]).toContain(response.status);

      if (response.status === 200) {
        const data = await response.json();
        // Verify the response is an array of history items (own data)
        // Cannot assert specific content without knowing User A's data,
        // but we confirm the response shape is correct
        expect(data).toHaveProperty('items');
        expect(Array.isArray(data.items)).toBe(true);

        // Verify no userId leak in response items — items should only expose
        // the counterparty name, not internal user IDs
        for (const item of data.items) {
          expect(item).not.toHaveProperty('userId');
          expect(item).not.toHaveProperty('actorId');
          expect(item).not.toHaveProperty('recipientId');
        }
      }
    },
  );
});

// Log warning when SMOKE_SESSION_TOKEN is not set so the skip is visible
if (!process.env.SMOKE_SESSION_TOKEN) {
  console.warn(
    'SMOKE_SESSION_TOKEN not set — skipping authenticated privacy test (SC-4b partial). ' +
      'Set this env var with a valid Auth.js session cookie to enable full coverage.',
  );
}
