import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { validateConsentState } from '@/lib/consent';

/**
 * Handles the Microsoft Entra admin consent callback.
 * Microsoft redirects here after an admin grants (or denies) consent.
 *
 * Success redirect: /admin/deployment?consent=success
 * Error redirect:   /admin/deployment?consent=error&message=...
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const adminConsent = searchParams.get('admin_consent');
  const tenant = searchParams.get('tenant');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  // If Microsoft returned an error, redirect with the error details
  if (error) {
    const message = errorDescription ?? error;
    return NextResponse.redirect(
      new URL(
        `/admin/deployment?consent=error&message=${encodeURIComponent(message)}`,
        request.url
      )
    );
  }

  // Consent must be explicitly granted
  if (adminConsent !== 'True') {
    return NextResponse.redirect(
      new URL(
        `/admin/deployment?consent=error&message=${encodeURIComponent('Consent was not granted')}`,
        request.url
      )
    );
  }

  // Validate CSRF state against the current session
  const session = await auth();
  if (!session?.user?.id || !state) {
    return NextResponse.redirect(
      new URL(
        `/admin/deployment?consent=error&message=${encodeURIComponent('Session expired — please try again')}`,
        request.url
      )
    );
  }

  const isValid = validateConsentState(state, session.user.id);
  if (!isValid) {
    return NextResponse.redirect(
      new URL(
        `/admin/deployment?consent=error&message=${encodeURIComponent('Invalid state token')}`,
        request.url
      )
    );
  }

  // Consent granted and state is valid.
  // tenant is provided by Microsoft but Organisation.consentGrantedAt is not in the schema yet.
  // The deployment page re-checks connectivity on load, so a success redirect is sufficient
  // for pilot hardening purposes. A future plan can persist consentGrantedAt on Organisation.
  void tenant; // acknowledged — not persisted in this plan

  return NextResponse.redirect(
    new URL('/admin/deployment?consent=success', request.url)
  );
}
