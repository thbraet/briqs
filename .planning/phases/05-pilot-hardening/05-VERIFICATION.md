---
phase: 05-pilot-hardening
verified: 2026-04-02T07:17:00Z
status: human_needed
score: 14/14 automated must-haves verified
re_verification: false
human_verification:
  - test: "Admin consent in restrictive tenant"
    expected: "IT admin opens the generated consent URL, grants permissions for the whole tenant, bot appears in Enterprise Applications, consent callback redirects to /admin/deployment?consent=success"
    why_human: "Requires a real Azure tenant configured with 'Do not allow user consent' policy — cannot be verified programmatically against local codebase"
  - test: "Full Teams command latency under load (SC-2 complete validation)"
    expected: "All bot commands respond within 5 seconds at p95 from a deployed Railway instance under concurrent Teams traffic"
    why_human: "Load test targets /health endpoint as a proxy metric — real Teams command latency includes HMAC validation, SDK message parsing, DB queries, and response formatting, none of which are testable without a live deployment"
  - test: "Authenticated cross-user privacy test (SC-4b full coverage)"
    expected: "Authenticated request with User A's session cookie and User B's userId query parameter returns only User A's own data — User B's data is inaccessible"
    why_human: "Requires SMOKE_SESSION_TOKEN env var with a valid Auth.js session cookie from a deployed instance; test is implemented but skips with console.warn when this is not set"
---

# Phase 05: Pilot Hardening — Verification Report

**Phase Goal:** The complete Briq system can be installed in a real corporate Teams tenant with restrictive IT policies, survives production traffic, and recovers gracefully when proactive messaging fails — ready to invite the first pilot organisation
**Verified:** 2026-04-02T07:17:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | The bot installs successfully in a test tenant with "Do not allow user consent" policy — admin consent flow works without manual IT intervention beyond standard app approval | ? HUMAN | Admin consent URL generation is fully wired (buildConsentUrl, callback route, CSRF validation) but end-to-end flow requires a live Azure tenant |
| 2 | Bot responds to all commands within 5 seconds at p95 from a cold state | ? HUMAN (PARTIAL) | Load test script exists and runs against /health endpoint proxy; real Teams command latency requires deployed validation — documented as manual-only in VALIDATION.md |
| 3 | When a proactive DM fails, the system falls back gracefully rather than silently losing the notification | ✓ VERIFIED | `prisma.pendingMessage.create` on double failure; `flushPendingMessages` on next interaction; 6 unit tests pass; migration creates `pending_messages` table |
| 4 | Economy invariant test, cross-user privacy tests, and idempotency tests pass in the production deployment environment | ? HUMAN (PARTIAL) | Smoke tests are wired and runnable; economy invariant and idempotency tests run against SMOKE_DATABASE_URL; authenticated privacy test (SC-4b) requires SMOKE_SESSION_TOKEN from live deployment |

**Automated score:** 14/14 artifact and link checks pass
**Truth score:** 1/4 fully verified without human input; 3/4 have substantial automated infrastructure with human-only final validation gate

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/db/prisma/schema.prisma` | PendingMessage model | ✓ VERIFIED | Contains `model PendingMessage`, `@@map("pending_messages")`, userId/text/createdAt fields |
| `packages/db/prisma/migrations/20260402045525_add_pending_message/migration.sql` | pending_messages DDL | ✓ VERIFIED | `CREATE TABLE "pending_messages"` with FK constraint to `users` |
| `apps/bot/src/notifications/dm.ts` | Queue fallback on DM failure + flushPendingMessages | ✓ VERIFIED | `prisma.pendingMessage.create` at lines 16 and 30; `export async function flushPendingMessages` at line 42; `prisma.pendingMessage.delete` at line 55 |
| `apps/bot/src/notifications/__tests__/dm.test.ts` | 6 test cases | ✓ VERIFIED | Tests 1-4 cover sendDm queue paths; Tests 5-6 cover flushPendingMessages delivery and stop-on-failure |
| `apps/bot/src/index.ts` | Flush hook + /health endpoint | ✓ VERIFIED | `flushPendingMessages` imported and called at line 37; `createServer` + `/health` route at lines 101-102 |
| `vitest.smoke.config.ts` | Smoke vitest config | ✓ VERIFIED | `include: ['scripts/smoke/**/*.test.ts']`, `fileParallelism: false` |
| `scripts/smoke/economy.test.ts` | Economy invariant smoke test | ✓ VERIFIED | Imports `checkEconomyInvariant` from `@briqs/services`; runs against SMOKE_DATABASE_URL |
| `scripts/smoke/privacy.test.ts` | Privacy boundary smoke test | ✓ VERIFIED | Checks 401/302/404 on unauthenticated access; `it.skipIf(!SMOKE_SESSION_TOKEN)` with `console.warn` for authenticated test |
| `scripts/smoke/idempotency.test.ts` | Idempotency smoke test | ✓ VERIFIED | Inserts duplicate `idempotencyKey`, asserts P2002, verifies count=1, cleans up in afterEach |
| `apps/bot/src/load-test/bot-load.ts` | Autocannon load test | ✓ VERIFIED | `import autocannon`, `TARGET_P95_MS = 5000`, `result.latency.p97_5`, `process.exit(1)` on failure |
| `apps/web/lib/consent.ts` | Consent URL helper + CSRF | ✓ VERIFIED | `buildConsentUrl`, `validateConsentState`, `REQUIRED_PERMISSIONS` with `TeamsAppInstallation.ReadWriteSelfForUser.All` |
| `apps/web/app/api/consent/callback/route.ts` | Consent callback handler | ✓ VERIFIED | `export async function GET`; checks `admin_consent`; validates CSRF state; redirects to `/admin/deployment` |
| `apps/web/app/admin/deployment/actions.ts` | Server actions for connectivity + pending count | ✓ VERIFIED | `'use server'`; `checkConnectivity` with `fetch` + `AbortSignal.timeout(5000)`; `getPendingMessageCount` with `distinct: ['userId']` |
| `apps/web/app/admin/deployment/page.tsx` | Deployment UI page | ✓ VERIFIED | Imports `buildConsentUrl`, `REQUIRED_PERMISSIONS`, `checkConnectivity`, `getPendingMessageCount`; renders "Deploy to Teams" heading, "Grant Admin Consent" button, "Check Connection" button |
| `apps/web/components/sidebar-nav.tsx` | DM health indicator + nav item | ✓ VERIFIED | `pendingDmCount` prop; `AlertCircle`; "Deploy to Teams" nav item; indicator renders when `pendingDmCount > 0` |
| `apps/web/app/admin/layout.tsx` | Admin layout passes pending count | ✓ VERIFIED | Imports `getPendingMessageCount`; calls it; passes `pendingDmCount={pendingCount}` to SidebarNav |
| `apps/bot/railway.toml` | Railway deployment config | ✓ VERIFIED | `restartPolicyType = "ON_FAILURE"`; `builder = "DOCKERFILE"`; TCP health check strategy documented in comments (healthcheckPath intentionally omitted — Teams SDK owns main PORT) |
| `apps/bot/Dockerfile` | Multi-stage Docker build | ✓ VERIFIED | `FROM node:22-slim`; `pnpm install --frozen-lockfile`; `npx prisma generate`; `CMD ["node", "dist/index.js"]` |
| `apps/bot/.env.example` | Bot env var documentation | ✓ VERIFIED | `MICROSOFT_APP_ID`, `DATABASE_URL`, `HEALTH_PORT` all present |
| `apps/web/.env.example` | Web env var documentation | ✓ VERIFIED | `NEXTAUTH_URL`, `AUTH_SECRET` (Auth.js v5 convention), `AZURE_AD_CLIENT_ID`, `BOT_HEALTH_URL`, `DATABASE_URL` all present |
| `apps/web/vercel.json` | Vercel deployment config | ✓ VERIFIED | `buildCommand: "pnpm turbo run build --filter=@briqs/web..."`, `outputDirectory: "apps/web/.next"`, `framework: "nextjs"` |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `apps/bot/src/notifications/dm.ts` | `packages/db/prisma/schema.prisma` | `prisma.pendingMessage.create` on double failure | ✓ WIRED | Pattern found at lines 16 and 30 |
| `apps/bot/src/index.ts` | `apps/bot/src/notifications/dm.ts` | `flushPendingMessages` called in message handler | ✓ WIRED | Imported at line 13, called at line 37 |
| `apps/bot/src/index.ts` | `node:http` | `createServer` + `/health` route on HEALTH_PORT | ✓ WIRED | Lines 2 (import), 101-102 (route), 109 (listen) |
| `scripts/smoke/economy.test.ts` | `packages/services/src/economy.ts` | `import checkEconomyInvariant from '@briqs/services'` | ✓ WIRED | Line 13 of economy.test.ts |
| `package.json` | `vitest.smoke.config.ts` | `test:smoke` script | ✓ WIRED | `"test:smoke": "vitest run --config vitest.smoke.config.ts"` |
| `apps/bot/package.json` | `apps/bot/src/load-test/bot-load.ts` | `load-test` script | ✓ WIRED | `"load-test": "tsx src/load-test/bot-load.ts"` |
| `apps/web/app/admin/deployment/page.tsx` | `apps/web/lib/consent.ts` | `buildConsentUrl` import | ✓ WIRED | Line 14 imports `buildConsentUrl` |
| `apps/web/app/admin/deployment/page.tsx` | `apps/web/app/admin/deployment/actions.ts` | `checkConnectivity` and `getPendingMessageCount` | ✓ WIRED | Line 18 imports both; called at lines 57 and 196 |
| `apps/web/app/api/consent/callback/route.ts` | `apps/web/lib/consent.ts` | `validateConsentState` call | ✓ WIRED | Line 3 imports `validateConsentState`; used at line 53 |
| `apps/web/app/admin/layout.tsx` | `apps/web/app/admin/deployment/actions.ts` | `getPendingMessageCount` passes to SidebarNav | ✓ WIRED | Imported at line 5; called at line 23; passed as prop at line 35 |
| `apps/bot/railway.toml` | `apps/bot/Dockerfile` | `builder = "DOCKERFILE"` | ✓ WIRED | DOCKERFILE builder specified; CMD matches `node dist/index.js` |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `deployment/page.tsx` | `pendingCount` | `getPendingMessageCount()` → `prisma.pendingMessage.findMany({ select: {userId}, distinct: ['userId'] })` | Yes — real DB query with distinct user count | ✓ FLOWING |
| `deployment/page.tsx` | connectivity result | `checkConnectivity()` → `fetch(BOT_HEALTH_URL, { signal: AbortSignal.timeout(5000) })` | Yes — real HTTP fetch against live bot URL | ✓ FLOWING |
| `sidebar-nav.tsx` | `pendingDmCount` prop | Admin layout fetches `getPendingMessageCount()` and passes result | Yes — real DB query flows through layout → component | ✓ FLOWING |
| `apps/bot/src/index.ts` | flushed messages | `flushPendingMessages` → `prisma.pendingMessage.findMany` → `prisma.pendingMessage.delete` | Yes — real DB read/delete operations | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Bot unit tests pass (all 6 DM queue tests + 113 prior tests) | `pnpm --filter @briqs/bot test` | 15 test files, 119 tests passed in 434ms | ✓ PASS |
| `test:smoke` script wired to vitest smoke config | `grep "test:smoke" package.json` | `"test:smoke": "vitest run --config vitest.smoke.config.ts"` | ✓ PASS |
| `load-test` script registered in bot package | `grep "load-test" apps/bot/package.json` | `"load-test": "tsx src/load-test/bot-load.ts"` | ✓ PASS |
| All Phase 05 commits exist in git log | `git log --oneline` | 7 commits verified: c4fd84d, b0003ef, e59f912, 200eae5, 8b34bac, ed4683a, 9a8cb29 | ✓ PASS |
| Run `pnpm test:smoke` against live deployment | Requires SMOKE_DATABASE_URL + SMOKE_WEB_URL | No deployed environment available | ? SKIP |
| Run `pnpm --filter @briqs/bot load-test` against live bot | Requires deployed Railway bot | No deployed environment available | ? SKIP |

### Requirements Coverage

Phase 5 is a delivery validation phase. REQUIREMENTS.md explicitly states: "Phase 5 (Pilot Hardening) does not own discrete new feature requirements — it ensures all prior requirements are production-ready under enterprise deployment conditions."

The plan frontmatter references internal success criteria codes (SC-1 through SC-4) that are defined in ROADMAP.md §Phase 5 success criteria:

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|---------|
| SC-1 | 05-03, 05-04 | Bot installs in restrictive tenant via admin consent flow | ? HUMAN | Admin consent URL generation, CSRF, callback, deployment page all implemented and wired; final validation requires live Azure tenant |
| SC-2 | 05-02, 05-04 | Bot responds within 5s at p95 | ? HUMAN (partial) | Load test script (autocannon, p95 < 5000ms threshold) deployed as proxy; real Teams command latency requires live deployment |
| SC-3 | 05-01 | Proactive DM fallback when no conversation reference | ✓ SATISFIED | PendingMessage schema, sendDm queue fallback, flushPendingMessages flush-on-interaction — all implemented and 6 unit tests pass |
| SC-4a | 05-02 | Economy invariant smoke test passes in production | ? HUMAN (runnable) | Test implemented against real DB; requires SMOKE_DATABASE_URL pointing to deployed DB |
| SC-4b | 05-02 | Cross-user privacy smoke test passes | ? HUMAN | Unauthenticated test automated; authenticated cross-user test requires SMOKE_SESSION_TOKEN from live Auth.js session |
| SC-4c | 05-02 | Idempotency smoke test passes in production | ? HUMAN (runnable) | Test implemented; requires SMOKE_DATABASE_URL pointing to deployed DB |

**Orphaned requirements:** None. REQUIREMENTS.md traceability table confirms Phase 5 owns no discrete requirement IDs — all 57 v1 requirements are mapped to Phases 1-4.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| None found | — | — | — | — |

No TODOs, FIXMEs, placeholder returns, or hollow stubs were detected in any Phase 05 modified files. All data-fetching functions query real database tables or live HTTP endpoints.

### Deviations from Plan (verified as correct)

Two deviations from plan acceptance criteria were made during execution. Both are factually correct corrections, not gaps:

1. **railway.toml omits `healthcheckPath`** — Plan acceptance criteria listed `healthcheckPath` as required content. The executor correctly determined that the Teams SDK occupies the main PORT and does not expose custom route registration, so `/health` runs on a separate HEALTH_PORT. Setting `healthcheckPath` on the main port would return 404s. TCP health check on PORT is the correct strategy and is documented in railway.toml comments.

2. **web .env.example uses `AUTH_SECRET` not `NEXTAUTH_SECRET`** — Plan acceptance criteria referenced `NEXTAUTH_SECRET`. Auth.js v5 (which this project uses) changed the env var name to `AUTH_SECRET`. Using `NEXTAUTH_SECRET` would cause silent auth failures. The .env.example correctly uses `AUTH_SECRET` with a cross-reference comment.

### Human Verification Required

#### 1. Admin Consent in Restrictive Tenant (SC-1 final gate)

**Test:** Configure a test Azure AD tenant with "Do not allow user consent" policy enabled. Navigate to the admin consent URL generated by the deployment page at `/admin/deployment`. Sign in as a Cloud App Admin or Global Admin. Complete the consent flow.
**Expected:** Bot appears in Enterprise Applications for the tenant. Consent callback redirects to `/admin/deployment?consent=success`. Connectivity check shows green status once bot is deployed to Railway.
**Why human:** Requires a real Azure tenant with restrictive IT policies — cannot be simulated locally.

#### 2. Full Teams Command Latency (SC-2 final gate)

**Test:** Deploy bot to Railway. From a Teams client, send `/give`, `/status`, and `/help` commands concurrently or in rapid succession. Measure time from command send to response visible in Teams.
**Expected:** All commands respond within 5 seconds at p95. No Teams "the bot didn't respond" error messages appear.
**Why human:** Real Teams command latency includes HMAC validation, SDK message parsing, database queries, and response serialization — none measurable without a live Teams + Railway deployment. The autocannon load test (`pnpm --filter @briqs/bot load-test`) validates HTTP round-trip capacity as a proxy metric but does not simulate full command processing.

#### 3. Smoke Tests Against Deployed Environment

**Test:** Set `SMOKE_DATABASE_URL` (Railway PostgreSQL connection string) and `SMOKE_WEB_URL` (Vercel deployment URL), then run `pnpm test:smoke`.
**Expected:** Economy invariant test passes for all active groups. Privacy test confirms 401/302/404 on unauthenticated `/api/history` access. Idempotency test confirms P2002 on duplicate ledger entry attempt.
**Why human:** Tests are fully implemented and runnable but require a deployed PostgreSQL database and web app. No local database is available in CI for this verification.

#### 4. Authenticated Privacy Test (SC-4b full coverage)

**Test:** After running the smoke tests, also set `SMOKE_SESSION_TOKEN` to a valid Auth.js session cookie from the deployed web app, then re-run `pnpm test:smoke`.
**Expected:** The `it.skipIf(!SMOKE_SESSION_TOKEN)` test in `scripts/smoke/privacy.test.ts` executes (not skipped). The authenticated request with User A's cookie returns only User A's data regardless of `userId` query parameter.
**Why human:** Requires extracting a valid session cookie from a live deployed Auth.js v5 session — cannot be generated locally.

### Gaps Summary

No functional gaps were found. All automated artifact, wiring, data-flow, and behavioral checks pass. The three items marked ? HUMAN are not gaps in implementation — they are correct by design: SC-1, SC-2 (full), and SC-4b (authenticated path) require a live deployment environment to validate. The implementation infrastructure for all three is complete and wired.

The phase is code-complete and deployment-ready. The remaining human verification items are post-deployment smoke checks, not unfinished implementation work.

---

_Verified: 2026-04-02T07:17:00Z_
_Verifier: Claude (gsd-verifier)_
