---
phase: 05-pilot-hardening
plan: 03
subsystem: ui
tags: [next.js, teams, microsoft-entra, consent, admin, prisma]

requires:
  - phase: 05-01
    provides: PendingMessage model and DM queue infrastructure

provides:
  - Admin consent URL helper (buildConsentUrl) for Microsoft Entra tenant-wide consent
  - CSRF state generation and validation helpers (generateConsentState, validateConsentState)
  - REQUIRED_PERMISSIONS constant listing the 3 bot permission scopes
  - GET /api/consent/callback route validating CSRF state and redirecting to deployment page
  - checkConnectivity server action pinging BOT_HEALTH_URL with 5s timeout
  - getPendingMessageCount server action returning distinct user count with pending messages
  - /admin/deployment page with permissions list, consent button, connectivity check, DM health
  - ConnectivityChecker client component for interactive bot health check
  - Sidebar "Deploy to Teams" nav item
  - Sidebar DM health indicator showing distinct pending user count

affects: [admin-ux, deployment, bot-connectivity]

tech-stack:
  added: []
  patterns:
    - "Consent URL generation: buildConsentUrl(tenantId, csrfState) with base64url CSRF state"
    - "Bot health check: fetch with AbortSignal.timeout(5000) to BOT_HEALTH_URL env var"
    - "Server actions: verifyAdmin() guard (no groupId required — checks any admin membership)"
    - "Distinct user count: prisma.pendingMessage.findMany({ select: { userId: true }, distinct: ['userId'] })"
    - "anchor + buttonVariants() pattern for styled links (base-ui Button has no asChild)"

key-files:
  created:
    - apps/web/lib/consent.ts
    - apps/web/app/api/consent/callback/route.ts
    - apps/web/app/admin/deployment/actions.ts
    - apps/web/app/admin/deployment/page.tsx
    - apps/web/app/admin/deployment/connectivity-checker.tsx
  modified:
    - apps/web/components/sidebar-nav.tsx
    - apps/web/app/admin/layout.tsx
    - packages/db/src/index.ts

key-decisions:
  - "anchor + buttonVariants() used for consent CTA — base-ui Button has no asChild prop (matches Phase 4 decision)"
  - "TooltipTrigger used without asChild — base-ui tooltip trigger wraps child directly"
  - "verifyAdmin() in deployment/actions.ts checks any admin membership (no groupId param) unlike settings/actions.ts pattern"
  - "Consent callback does not persist consentGrantedAt on Organisation — schema has no such field; redirect with ?consent=success suffices for pilot"

patterns-established:
  - "anchor + buttonVariants(): use for any styled link that must look like a Button (base-ui has no asChild)"

requirements-completed:
  - SC-1

duration: 6min
completed: 2026-04-02
---

# Phase 05 Plan 03: Admin Consent Flow and Deployment Page Summary

**Microsoft Entra admin consent URL helper, consent callback route with CSRF validation, deployment page with connectivity check and DM delivery health, and sidebar "Deploy to Teams" nav with pending count indicator**

## Performance

- **Duration:** 6 min
- **Started:** 2026-04-02T04:59:43Z
- **Completed:** 2026-04-02T05:06:00Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- Admin consent URL generation (buildConsentUrl) builds correct MS Entra adminconsent URL with CSRF state encoded as base64url
- Consent callback route validates CSRF state against session, handles error redirects, redirects to `/admin/deployment?consent=success`
- Deployment page renders permissions list with tooltips, consent button (opens new tab), interactive connectivity checker, and DM health section showing distinct user count
- Sidebar shows "Deploy to Teams" nav item and amber DM health indicator when pendingDmCount > 0
- Admin layout fetches pending message count and passes it to SidebarNav on every admin page load

## Task Commits

1. **Task 1: Consent URL helper + callback route + connectivity check server action** - `8b34bac` (feat)
2. **Task 2: Deployment page UI + sidebar DM health indicator** - `ed4683a` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `apps/web/lib/consent.ts` - buildConsentUrl, generateConsentState, validateConsentState, REQUIRED_PERMISSIONS
- `apps/web/app/api/consent/callback/route.ts` - GET handler for MS Entra consent callback with CSRF validation
- `apps/web/app/admin/deployment/actions.ts` - checkConnectivity and getPendingMessageCount server actions
- `apps/web/app/admin/deployment/page.tsx` - Deployment page server component
- `apps/web/app/admin/deployment/connectivity-checker.tsx` - Client component for interactive connectivity check
- `apps/web/components/sidebar-nav.tsx` - Added ShieldCheck/AlertCircle icons, pendingDmCount prop, DM health indicator
- `apps/web/app/admin/layout.tsx` - Imports getPendingMessageCount, passes pendingDmCount to SidebarNav
- `packages/db/src/index.ts` - Exports PendingMessage type from generated client

## Decisions Made

- anchor + buttonVariants() used for the consent CTA instead of `<Button asChild>` — base-ui Button has no asChild prop (matches Phase 4 decision logged in STATE.md)
- verifyAdmin() in deployment/actions.ts checks any admin membership without a groupId parameter, since the deployment page is org-level not group-level
- Consent callback does not persist consentGrantedAt on Organisation — the schema has no such field; the deployment page re-checks connectivity on load, so the success redirect is sufficient for pilot hardening

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Regenerated Prisma client to expose pendingMessage model**
- **Found during:** Task 2 build verification
- **Issue:** prisma.pendingMessage did not exist on the PrismaClient type — the schema had PendingMessage but the generated client hadn't been regenerated after Phase 05-01 added it
- **Fix:** Ran `pnpm --filter @briqs/db exec prisma generate` to regenerate the client
- **Files modified:** packages/db/src/generated/client/* (generated, not tracked), packages/db/src/index.ts (added PendingMessage to exports)
- **Verification:** TypeScript build succeeded after regeneration
- **Committed in:** ed4683a (Task 2 commit)

**2. [Rule 1 - Bug] Fixed pre-existing @base-ui Select onValueChange null type error in step-create-group.tsx**
- **Found during:** Task 2 build verification
- **Issue:** `onValueChange={(value) => setValue('timezone', value)}` — @base-ui Select onValueChange passes `string | null` but React Hook Form setValue expects `string` (pre-existing bug, documented in STATE.md Phase 4 decisions)
- **Fix:** Added null guard: `if (value) setValue('timezone', value, ...)`
- **Files modified:** apps/web/components/wizard/step-create-group.tsx
- **Verification:** Build passes with no type errors
- **Committed in:** ed4683a (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both necessary for build to pass. No scope creep.

## Issues Encountered

None beyond the deviations documented above.

## Known Stubs

None — all consent URL and connectivity check logic is wired. DM health count queries the real PendingMessage table.

Note: `BOT_HEALTH_URL` and `MICROSOFT_APP_ID` environment variables must be set in production for connectivity check and consent URL generation to function. The deployment page shows appropriate error states when these are missing.

## User Setup Required

The following environment variables must be configured for this feature to function:

- `MICROSOFT_APP_ID` — Azure Bot Service app registration client ID (required for consent URL generation)
- `BOT_HEALTH_URL` — URL to the bot's /health endpoint (e.g., `https://briq-bot.up.railway.app/health`)
- `NEXTAUTH_URL` — Already required for Auth.js; also used as the base for the consent callback redirect URI

## Next Phase Readiness

- Admin consent flow is fully wired — IT admin can visit the consent URL from the deployment page
- Connectivity check is ready — runs on demand with a 5s timeout
- DM health indicator shows in the sidebar on every admin page
- Pending: actual admin consent validation in production requires the Azure Bot Service app registration to exist with the 3 declared permission scopes

## Self-Check: PASSED

- FOUND: apps/web/lib/consent.ts
- FOUND: apps/web/app/api/consent/callback/route.ts
- FOUND: apps/web/app/admin/deployment/actions.ts
- FOUND: apps/web/app/admin/deployment/page.tsx
- FOUND: apps/web/app/admin/deployment/connectivity-checker.tsx
- FOUND commit: 8b34bac (Task 1)
- FOUND commit: ed4683a (Task 2)
- FOUND commit: 628649f (docs/metadata)

---
*Phase: 05-pilot-hardening*
*Completed: 2026-04-02*
