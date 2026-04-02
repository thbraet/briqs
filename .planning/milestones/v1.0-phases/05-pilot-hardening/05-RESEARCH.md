# Phase 05: Pilot Hardening - Research

**Researched:** 2026-04-02
**Domain:** Production deployment hardening: Railway/Vercel hosting, Azure AD admin consent, proactive DM queue fallback, load testing, smoke tests
**Confidence:** HIGH (core topics), MEDIUM (Railway-specific config details)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** DM fallback — retry once immediately, then queue to DB. Queued messages delivered on next bot interaction. No channel mention. Overrides Phase 2 D-03 silent-log behavior.
- **D-02:** Admin panel shows "DM delivery health" indicator (count of users with pending messages). No message content exposed to admins.
- **D-03:** One-click admin consent URL — standard Azure AD admin consent flow. IT admin opens link, grants permissions tenant-wide, bot becomes available.
- **D-04:** Admin consent link integrated into web panel (setup wizard or standalone deployment page). Shows required permissions and guides admin.
- **D-05:** After consent, web panel runs connectivity check (bot endpoint ping or Graph API check). Shows green/red status.
- **D-06:** Bot hosted on Railway — always-on container, no cold starts. Git-based deployment.
- **D-07:** Web app (Next.js) hosted on Vercel — zero-config. Edge functions acceptable for web app (no 5s constraint).
- **D-08:** Shared PostgreSQL database accessible from Railway (bot) and Vercel (web app). Connection pooling as needed.
- **D-09:** Simple load test script — N concurrent simulated command requests, p95 latency measurement, validates 5-second target.
- **D-10:** Separate smoke test suite (`pnpm test:smoke`) — economy invariant, privacy boundary, idempotency. Runs against deployed bot and web app.
- **D-11:** Smoke tests triggered manually via CLI. Can be integrated into CI later.

### Claude's Discretion

- DM queue storage schema and delivery-on-interaction implementation
- Exact admin consent URL generation and permission scope list
- Connectivity check implementation (Graph API call vs bot endpoint ping)
- Railway deployment configuration (Dockerfile, env vars, health check)
- Vercel deployment configuration for web app
- Load test tooling choice (k6, autocannon, custom script)
- Smoke test framework and assertion patterns
- Database connection pooling strategy for multi-host access
- Health check endpoint design for the bot

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.

</user_constraints>

---

## Summary

Phase 5 is a hardening phase with four parallel concerns: (1) enterprise admin consent flow so restrictive IT departments can approve the bot without manual intervention beyond standard app approval; (2) Railway deployment with always-on compute, health checks, and zero cold-start latency; (3) proactive DM queue fallback replacing the current silent-fail behavior; and (4) smoke tests that validate the economy invariant, privacy boundary, and idempotency against the live production environment.

The existing codebase has a clean extension point: `sendDm()` in `apps/bot/src/notifications/dm.ts` already performs a single retry; it needs a third code path that writes a `PendingMessage` to the database when both attempts fail. Delivery-on-interaction is a new hook in the `app.on('message')` handler in `index.ts` — check for queued messages at the start of every user interaction and flush them before processing the command.

The admin consent flow is fully standardised by Microsoft Entra ID. The URL format is `https://login.microsoftonline.com/{tenant}/adminconsent?client_id={appId}` and requires a Cloud Application Administrator or higher to approve. No custom OAuth flow is needed — the web panel generates this URL from env vars and guides the admin through a browser redirect. The connectivity check after consent is a lightweight Graph API call (`GET /me` with the bot's managed identity token, or a bot endpoint ping).

**Primary recommendation:** Build in this order — DM queue (unblocks privacy-safe notification fallback), Railway deployment config (unblocks production validation), smoke test suite (validates production), admin consent UI (last, depends on hosting being live), then load test script.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `autocannon` | 8.0.0 | HTTP load test tool | Pure Node.js, programmatic API, p95/p99 metrics out-of-box, no external binary required; already installable in monorepo dev deps |
| `vitest` | 4.1.2 (already installed) | Smoke test runner | Already the project test framework; `--reporter=verbose` gives clear pass/fail; `fileParallelism: false` already set to avoid DB race |
| `@prisma/client` | 7.6.0 (already installed) | DM queue and smoke test DB access | Already in use; PendingMessage model added to existing schema |
| `pg` | 8.20.0 (already installed) | PostgreSQL driver | Already used via Prisma adapter; relevant for direct pool config |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@microsoft/teams.api` | 2.0.6 (already installed) | Graph API calls for connectivity check | Use for the post-consent verification that checks bot installation status via `GET /users/{userId}/teamwork/installedApps` |
| `dotenv` | 16.x (already installed) | Env var loading in smoke test script | Already used project-wide; smoke tests need `SMOKE_BOT_URL`, `SMOKE_DATABASE_URL` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| autocannon (Node.js, no binary) | k6 (Go binary) | k6 requires a separate binary install; autocannon is pure npm and fits the monorepo dev dependency pattern better for this project scope |
| autocannon | custom `fetch` loop | autocannon handles concurrent connections and latency percentile math correctly; hand-rolled loops miss p95 accuracy |
| Railway always-on | Azure App Service | Railway is simpler for Git-push deployment; Azure App Service has better enterprise SLA if the pilot demands it; migration path exists per D-06 |

### Installation

```bash
# In root devDependencies (load test and smoke test tooling)
pnpm add -D autocannon --filter @briqs/bot
# No other new packages required — vitest, prisma, pg already installed
```

**Version verification:** `autocannon` 8.0.0 verified via `npm view autocannon version` on 2026-04-02.

---

## Architecture Patterns

### Recommended Project Structure (additions only)

```
apps/bot/
├── src/
│   ├── notifications/
│   │   └── dm.ts            # extend: add queue fallback path
│   ├── index.ts             # extend: flush pending DMs at interaction start
│   │                        # extend: add /health endpoint
│   └── load-test/
│       └── bot-load.ts      # new: autocannon script measuring p95 latency
packages/db/prisma/
│   └── schema.prisma        # extend: add PendingMessage model
apps/web/app/admin/
│   └── deployment/          # new: page with consent URL + connectivity status
scripts/
└── smoke-test.ts            # new: pnpm test:smoke entry point
```

### Pattern 1: DM Queue (Pending Message Model)

**What:** When both `sendDm()` attempts fail, write to `PendingMessage` table keyed by `(userId, text, createdAt)`. On next user interaction in `index.ts`, flush all pending messages for that userId before routing the command.

**When to use:** Any time `sendDm()` fails both the primary send and the immediate retry.

**Schema addition:**

```prisma
model PendingMessage {
  id        String   @id @default(cuid())
  userId    String
  text      String
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id])

  @@index([userId, createdAt])
  @@map("pending_messages")
}
```

**Flush pattern in index.ts (before command routing):**

```typescript
// At the top of app.on('message') handler, before command routing:
const pending = await prisma.pendingMessage.findMany({
  where: { userId: activity.from.id },
  orderBy: { createdAt: 'asc' },
});
for (const msg of pending) {
  await send(msg.text);
  await prisma.pendingMessage.delete({ where: { id: msg.id } });
}
```

**Extended sendDm() third path:**

```typescript
// After both retries fail — queue to database:
await prisma.pendingMessage.create({
  data: { userId, text },
});
console.warn(`DM queued for ${userId} — will deliver on next interaction`);
```

**Confidence:** HIGH — standard pattern; Prisma model is minimal; flush-on-interaction is low-risk.

### Pattern 2: Railway Deployment (railway.toml)

**What:** `railway.toml` at `apps/bot/` root defines start command, health check path, and restart policy.

**When to use:** Always in a Railway service — configuration-as-code ensures reproducible deploys.

```toml
# apps/bot/railway.toml
[deploy]
startCommand = "node dist/index.js"
healthcheckPath = "/health"
healthcheckTimeout = 30
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3
```

**Health endpoint to add to index.ts:**

```typescript
import express from 'express'; // or use built-in http module
// Teams SDK v2 starts its own HTTP server via app.start(port)
// Add a /health route before app.start():
// Option: use the SDK's express instance if exposed, or add a parallel minimal Express health server

// Minimal approach using Node's built-in http:
import { createServer } from 'node:http';
const healthServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
  } else {
    res.writeHead(404);
    res.end();
  }
});
healthServer.listen(parseInt(process.env.HEALTH_PORT ?? '3979'));
```

**Note:** Railway uses `PORT` env var. Teams SDK bot runs on `PORT` (default 3978). Health check should run on a separate port (e.g., `HEALTH_PORT=3979`) or on the same port if the SDK exposes an Express instance. Verify whether `@microsoft/teams.apps` exposes its underlying Express app for route registration — if yes, add `/health` directly to the SDK's app rather than a second server.

**Confidence:** MEDIUM — railway.toml format confirmed via official docs; health endpoint port strategy requires verification against Teams SDK v2 internals.

### Pattern 3: Admin Consent URL (Entra ID Standard Flow)

**What:** Generate a one-click URL that directs the tenant IT admin to Microsoft's standard admin consent page.

**URL format (verified from official Microsoft Entra docs, March 2025):**

```
https://login.microsoftonline.com/{tenantId}/adminconsent
  ?client_id={MICROSOFT_APP_ID}
  &redirect_uri={WEB_APP_URL}/api/consent/callback
  &state={csrfToken}
```

- `{organization}` can also be `common` if the bot is multi-tenant (but per CLAUDE.md, new multi-tenant bot registration is deprecated; use single-tenant)
- Requires IT admin with **Cloud Application Administrator** role or higher (not Global Admin required for non-Graph-app-role permissions)
- After consent, Microsoft redirects to `redirect_uri` with `?admin_consent=True&tenant={tenantId}&state={csrfToken}`
- CSRF state param is mandatory — validate on callback

**Required permissions that must be pre-declared in the app registration manifest:**

| Permission | Type | Why Required |
|------------|------|-------------|
| `TeamsAppInstallation.ReadWriteSelfForUser.All` | Application | Bot can install itself for users; required for proactive DM fallback via Graph API if needed |
| `User.Read.All` | Application | Identify users when they interact with the bot; required for Graph API user lookups |
| `Chat.ReadWrite` | Delegated (per user) | Read/send messages in personal chat scope |

**Post-consent connectivity check options:**

1. **Graph API ping** — call `GET https://graph.microsoft.com/v1.0/servicePrincipals?$filter=appId eq '{MICROSOFT_APP_ID}'` with an app-credential token. If it returns the service principal, the bot registration is visible in the tenant.
2. **Bot endpoint ping** — call `GET {BOT_URL}/health` from the web app server-side. Verifies bot is reachable. Simpler, no Graph token needed.

**Recommendation:** Use bot endpoint ping for connectivity (simpler, no Graph credential complexity in the web app). Add Graph API check only if tenant-visibility confirmation is needed.

**Confidence:** HIGH — URL format and role requirements confirmed from official Microsoft Entra docs (updated March 2025 / March 2026).

### Pattern 4: Vercel Deployment (Next.js Web App)

**What:** Next.js 15 deploys to Vercel zero-config when the root is the monorepo root with `apps/web` as the target directory.

**Key configuration:**
- Set Vercel project root directory to `apps/web`
- `DATABASE_URL` must use a pooled connection string (Vercel serverless functions spawn many connections)
- `DIRECT_URL` in `prisma.config.ts` for migrations — Vercel cannot run migrations at deploy time; run them separately or via CI

**Prisma 7 connection config for Vercel:**

```typescript
// packages/db/prisma/prisma.config.ts (already exists — extend it)
// Use pooled URL for runtime, direct URL for Prisma CLI
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")       // pooled (e.g., via pgBouncer or Prisma Accelerate)
  directUrl = env("DATABASE_DIRECT_URL") // direct for migrations
}
```

**For the pilot (low traffic), connection pooling via pgBouncer is not strictly required** — a single direct PostgreSQL URL works. Add pooling when concurrent admin users cause connection exhaustion. Railway also supports a single direct PostgreSQL URL without pooling for the bot's long-running process.

**Confidence:** HIGH for Vercel deployment pattern; MEDIUM for specific connection pooling recommendation (low-traffic pilot likely fine without pgBouncer).

### Pattern 5: Smoke Test Suite (pnpm test:smoke)

**What:** A separate Vitest config targeting `scripts/smoke-test.ts` (or `tests/smoke/`). Tests run against the deployed environment via HTTP and direct database queries.

**Key tests per CONTEXT.md D-10:**

| Test | What it validates | How |
|------|------------------|-----|
| Economy invariant | `checkEconomyInvariant(groupId)` returns valid for all groups | Direct DB query via Prisma; reuses existing `checkEconomyInvariant()` from `packages/services/src/economy.ts` |
| Privacy boundary | Request User B's data as User A via web app API returns 403/404 | HTTP request to web app with User A's auth token |
| Idempotency | POST same activity ID twice results in exactly one ledger entry | Direct DB count query after sending duplicate activity to bot HTTP endpoint |

**Smoke test vitest config (new file `vitest.smoke.config.ts` at root):**

```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['scripts/smoke/**/*.test.ts'],
    fileParallelism: false, // serial to avoid DB race conditions
    env: {
      DATABASE_URL: process.env.SMOKE_DATABASE_URL ?? '',
      BOT_URL: process.env.SMOKE_BOT_URL ?? '',
      WEB_URL: process.env.SMOKE_WEB_URL ?? '',
    },
    testTimeout: 30000, // network calls need longer timeout
  },
});
```

**Root package.json script addition:**

```json
{
  "scripts": {
    "test:smoke": "vitest run --config vitest.smoke.config.ts"
  }
}
```

### Pattern 6: Load Test Script (autocannon)

**What:** A Node.js/TypeScript script using `autocannon` programmatic API. Sends N concurrent simulated `/status` command requests to the bot's HTTP endpoint and asserts p95 < 5000ms.

```typescript
// apps/bot/src/load-test/bot-load.ts
import autocannon from 'autocannon';

const BOT_URL = process.env.BOT_URL ?? 'http://localhost:3978';
const CONNECTIONS = parseInt(process.env.LOAD_CONNECTIONS ?? '20');
const DURATION = parseInt(process.env.LOAD_DURATION ?? '15');

const result = await autocannon({
  url: `${BOT_URL}/api/messages`,
  connections: CONNECTIONS,
  duration: DURATION,
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'message',
    text: '/status',
    // minimal activity payload — bot will reject invalid HMAC but timing is measured
  }),
});

console.log('p95 latency (ms):', result.latency.p97_5);
if (result.latency.p97_5 > 5000) {
  console.error('FAIL: p95 exceeds 5000ms target');
  process.exit(1);
} else {
  console.log('PASS: p95 within 5000ms target');
}
```

**Note on load test methodology:** The bot requires HMAC signature validation on incoming messages. For a realistic load test, either: (a) disable HMAC validation in a test mode via env var flag, or (b) use a valid signed request body. For the pilot, option (a) is acceptable — the test's goal is latency validation, not security testing.

**Confidence:** HIGH for autocannon API shape (confirmed via npm docs and version 8.0.0 installed); MEDIUM for HMAC bypass approach (requires checking Teams SDK v2 middleware).

### Anti-Patterns to Avoid

- **Storing pending DM queue in memory:** Process restart loses queue. Must be in the database (D-01 decision).
- **Sending bot endpoint ping from client-side:** CORS and network topology may block this. Connectivity check must be server-side (Next.js Server Action or API route).
- **Using Vercel serverless for the bot:** Cold starts exceed Teams' 5-second response window. Bot is on Railway (D-06).
- **Running `prisma migrate deploy` from Vercel build command:** Serverless functions don't have reliable DB access at build time. Run migrations as a separate step before deploying.
- **Multi-tenant bot registration:** Deprecated as of July 2025 per CLAUDE.md. Use Single Tenant Azure Bot registration.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTTP load testing with p95 metrics | Custom fetch loop with timing | `autocannon` programmatic API | autocannon handles connection pooling, pipelining, and percentile math correctly; a manual loop underestimates concurrency effects |
| Admin consent URL format | Custom OAuth endpoint | Standard Entra ID `/adminconsent` redirect URL | Microsoft defines this exactly; custom implementations introduce security risks and may not work in restrictive tenants |
| Database connection pooling | Custom pg pool singleton | Prisma's built-in connection pool or PgBouncer | Prisma 7 manages its own connection pool; adding a hand-rolled pool creates double-pooling which exhausts connections faster |
| p95 latency percentile calculation | Manual array sort and index | autocannon result object (`result.latency.p97_5`) | Percentile math under load requires careful statistical handling |

**Key insight:** The admin consent flow is entirely browser-based once the URL is constructed. Zero custom OAuth code is needed in the bot or web app — just URL generation + callback state validation.

---

## Common Pitfalls

### Pitfall 1: Pending DM flush creates duplicate delivery

**What goes wrong:** User has 3 queued messages. Bot starts flushing, sends 2, crashes midway. On next interaction, bot re-queries and resends those 2 already-delivered messages.
**Why it happens:** Delete-after-send is not atomic with the send itself.
**How to avoid:** Delete the `PendingMessage` row before sending, not after. If send fails, re-queue it. Alternatively, add a `sentAt` timestamp column and filter `WHERE sentAt IS NULL` — mark as sent immediately, clean up in a separate cron.
**Warning signs:** Users report receiving duplicate notifications.

### Pitfall 2: Railway health check port mismatch

**What goes wrong:** Railway's health check queries port 8080 (default) but bot runs on 3978. Health check always fails, deploys never go live.
**Why it happens:** Railway infers the port from `PORT` env var. If `PORT=3978` but the health server listens on a different port, Railway can't reach it.
**How to avoid:** Set `healthcheckPath = "/health"` in `railway.toml` and ensure the health endpoint is on the same `PORT` value. If using a separate health port, configure `PORT` in Railway env vars and set `HEALTH_PORT` explicitly, then update `railway.toml` or use the Railway service settings to specify the port explicitly.
**Warning signs:** Deploy logs show "Healthcheck failed" repeatedly.

### Pitfall 3: Admin consent URL with wrong tenant ID

**What goes wrong:** Admin consent URL uses `{tenantId}` from env vars, but `tenantId` is the Briq app's home tenant, not the customer's restrictive tenant. Admin opens URL, consents in wrong tenant.
**Why it happens:** The URL format needs the customer tenant ID, not the app publisher tenant ID.
**How to avoid:** The consent URL's `{organization}` segment should be the customer's tenant ID (input by the admin in the setup wizard) OR use `organizations` as a generic value that resolves to the admin's home tenant at sign-in time. For Briq's single-tenant bot setup, use `{tenantId}` where tenantId comes from the admin's Organisation record in the database.
**Warning signs:** Consent page shows wrong organization name.

### Pitfall 4: Vercel serverless + Prisma connection pool exhaustion

**What goes wrong:** Vercel spawns multiple serverless function instances; each creates a Prisma client with its own pool. PostgreSQL hits `max_connections` (default 100) during traffic spikes.
**Why it happens:** Serverless invocations don't share connection pools.
**How to avoid:** Use the singleton Prisma client pattern (check `globalThis.__prisma` before instantiating). For the pilot (low traffic), this is sufficient. If connection errors appear in Vercel logs, add PgBouncer or Prisma Accelerate.
**Warning signs:** Vercel function logs show `P1017: Server has closed the connection` or `too many connections`.

### Pitfall 5: Smoke test idempotency test sends real activities to bot

**What goes wrong:** Smoke test hits the production bot with a duplicate activity, causing actual ledger entries that corrupt real user balances.
**Why it happens:** The idempotency test requires sending the same `activityId` twice; if the bot processes it as a real command, it modifies production data.
**How to avoid:** Use a reserved test user ID (not a real Teams user) and a test group created specifically for smoke tests. Clean up test data after the smoke run. Alternatively, the idempotency test can be database-only: insert a ledger entry directly with a known idempotencyKey, attempt a duplicate insert, verify the unique constraint prevents it.
**Warning signs:** Real user balances change after smoke test runs.

### Pitfall 6: "Do not allow user consent" policy blocks bot after admin consent

**What goes wrong:** IT admin completes admin consent flow. But the Teams admin policy "User consent to apps" is also set to "Do not allow." Users still cannot install the bot.
**Why it happens:** Admin consent grants API permissions at the Entra level. Teams app installation policies are a separate control in the Teams Admin Center. Both must be configured.
**How to avoid:** The admin consent flow documentation (D-04) must include instructions for the Teams Admin Center step: Policies > App permission policies > allow the specific app OR add it to the org-wide app catalog and set it to "Allowed."
**Warning signs:** Admin reports completing consent but users still see "You need admin approval" in Teams.

---

## Code Examples

### Admin Consent URL Generation (Next.js Server Component)

```typescript
// apps/web/app/admin/deployment/page.tsx (Server Component)
// Source: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/grant-admin-consent

import { auth } from '@/auth';
import { prisma } from '@briqs/db';

export default async function DeploymentPage() {
  const session = await auth();
  // Get the tenant ID from the admin's organisation record
  const org = await prisma.organisation.findFirst({
    where: { /* admin's org */ },
  });

  const adminConsentUrl = new URL(
    `https://login.microsoftonline.com/${org.tenantId}/adminconsent`
  );
  adminConsentUrl.searchParams.set('client_id', process.env.MICROSOFT_APP_ID!);
  adminConsentUrl.searchParams.set(
    'redirect_uri',
    `${process.env.NEXTAUTH_URL}/api/consent/callback`
  );
  adminConsentUrl.searchParams.set('state', generateCsrfToken(session));

  return (
    <a href={adminConsentUrl.toString()}>
      Grant Admin Consent
    </a>
  );
}
```

### Consent Callback API Route

```typescript
// apps/web/app/api/consent/callback/route.ts
// Source: standard OAuth2 callback pattern
export async function GET(req: Request) {
  const url = new URL(req.url);
  const adminConsent = url.searchParams.get('admin_consent'); // 'True' on success
  const tenant = url.searchParams.get('tenant');
  const state = url.searchParams.get('state');
  // Validate CSRF state, update org.consentGranted = true in DB
  // Redirect to deployment page with success/error status
}
```

### Railway Health Endpoint (appended to index.ts)

```typescript
// Source: Railway docs https://docs.railway.com/deployments/healthchecks
// Add before app.start(port):
import { createServer } from 'node:http';
const HEALTH_PORT = parseInt(process.env.HEALTH_PORT ?? String(port + 1));
createServer((req, res) => {
  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
  } else {
    res.writeHead(404); res.end();
  }
}).listen(HEALTH_PORT);
```

**Alternative:** If Teams SDK v2 `App` exposes its internal Express instance, register `/health` directly on it to avoid a second port. Verify `app.http` or similar property in SDK source before implementing.

### Extended sendDm() with Queue Fallback

```typescript
// apps/bot/src/notifications/dm.ts — extended version
export async function sendDm(app: App, userId: string, text: string): Promise<void> {
  const record = await prisma.userConversation.findUnique({ where: { userId } });
  if (!record) {
    // No conversation reference at all — queue for delivery on first interaction
    await prisma.pendingMessage.create({ data: { userId, text } });
    console.warn(`No conversation reference for ${userId} — message queued`);
    return;
  }

  const attempt = async () => app.send(record.conversationId, { type: 'message', text });

  try {
    await attempt();
    return;
  } catch {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      await attempt();
      return;
    } catch (retryErr) {
      console.error(`DM delivery failed for ${userId} after retry:`, retryErr);
      // D-01: queue to database for delivery on next interaction
      await prisma.pendingMessage.create({ data: { userId, text } });
      console.warn(`DM queued for ${userId} — will deliver on next user interaction`);
    }
  }
}
```

### Smoke Test: Economy Invariant

```typescript
// scripts/smoke/economy.test.ts
import { describe, it, expect } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { checkEconomyInvariant } from '@briqs/services';

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

describe('smoke: economy invariant', () => {
  it('holds for all active groups', async () => {
    const groups = await prisma.group.findMany({ where: { active: true } });
    for (const group of groups) {
      const result = await checkEconomyInvariant(group.id);
      expect(result.valid, result.details).toBe(true);
    }
  });
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Azure Consumption Plan (serverless) for bot | Always-on container (Railway, Azure App Service) | Teams 5s constraint has always existed; Railway emerged 2022 | No cold starts; bot can respond within 1s p95 |
| Multi-tenant bot Azure registration | Single-tenant bot registration | July 2025 (deprecated) | Must use Single Tenant or User-Assigned Managed Identity type |
| Bot Framework SDK (`botbuilder`) | Teams SDK v2 (`@microsoft/teams.apps`) | December 2025 (archived) | Already using v2 per Phase 1 |
| Prisma with Rust engine | Prisma 7 pure TypeScript engine | Prisma 7.0 (2025) | Safe for Next.js/Vercel serverless; already at 7.6.0 |
| Manual ngrok for local dev | Dev Tunnels / Railway preview deployments | 2024+ | For this phase, deploy directly to Railway staging env for integration testing |

---

## Open Questions

1. **Does Teams SDK v2 `App` expose its underlying Express/HTTP instance for route registration?**
   - What we know: `app.start(port)` starts the HTTP server. SDK source is at `github.com/microsoft/teams.ts`.
   - What's unclear: Whether `/health` can be added as a route on the SDK's internal server, or whether a separate health server on a second port is needed.
   - Recommendation: Check `@microsoft/teams.apps` source in `node_modules` before implementing; prefer adding to the SDK's server if possible to keep railway.toml `PORT` simple.

2. **HMAC bypass for load test — does Teams SDK v2 provide a test/bypass mode?**
   - What we know: Teams SDK validates HMAC signatures on incoming activities. Load test bodies won't have valid signatures.
   - What's unclear: Whether the SDK has a `SKIP_AUTH=true` env var or similar.
   - Recommendation: Check SDK source and README for auth bypass options. If none, the load test can target `/health` endpoint only (still validates end-to-end HTTP round-trip) or use a test mode flag added to the bot entry point.

3. **Teams Admin Center policy requirement — separate from Entra admin consent?**
   - What we know: Entra admin consent grants API permissions. Teams app availability is controlled by Teams Admin Center app permission policies separately.
   - What's unclear: Whether the admin consent URL flow implicitly adds the app to the Teams app catalog, or whether the IT admin also needs to allow the app in Teams Admin Center.
   - Recommendation: D-04 admin consent wizard must include explicit step for Teams Admin Center. Research during wave execution to confirm exact steps — this is the "Research Flag" from STATE.md.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Bot and smoke tests | ✓ | v25.7.0 | — |
| PostgreSQL (local) | Smoke test local dev | ✓ | 14.19 (Homebrew) | Use production DB URL directly |
| `autocannon` | Load test | ✓ (npm package) | 8.0.0 | Write basic timing test with `fetch` |
| Railway account + CLI | Bot deployment | Unknown | — | Verify separately; railway CLI installable via `npm install -g @railway/cli` |
| Vercel account + CLI | Web app deployment | Unknown | — | `npm install -g vercel`; web app can run locally too |
| Azure Bot Service registration | Teams routing | Existing from Phase 1 | — | Required; must not create new multi-tenant registration |
| Microsoft Entra App Registration | Admin consent URL, OAuth | Existing from Phase 1 | — | Must already exist from Phase 1 setup |

**Missing dependencies with no fallback:**
- Railway account — required for bot production deployment (D-06); verify account exists before starting deployment tasks.
- Vercel account — required for web app production deployment (D-07); verify account exists.

**Missing dependencies with fallback:**
- Railway CLI — `npm install -g @railway/cli` if not already installed; deployment can also be done via Railway web UI (Git integration).

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 (existing) + new `vitest.smoke.config.ts` |
| Config file | `vitest.smoke.config.ts` (new at repo root) |
| Quick run command | `pnpm -w test:smoke` (smoke tests only) |
| Full suite command | `pnpm test` (all existing unit tests) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SC-1 (admin consent) | Bot installs in restrictive tenant after admin consent | manual | Verified manually against test tenant | — |
| SC-2 (5s p95) | Bot responds within 5s p95 from cold state | load test | `pnpm --filter @briqs/bot load-test` | ❌ Wave 0 |
| SC-3 (DM fallback) | DM failure queues message, delivered on next interaction | integration | `pnpm test` (new dm.test.ts) | ❌ Wave 0 |
| SC-4a (economy invariant) | Economy invariant holds in production | smoke | `pnpm test:smoke` | ❌ Wave 0 |
| SC-4b (privacy boundary) | User B data not accessible as User A | smoke | `pnpm test:smoke` | ❌ Wave 0 |
| SC-4c (idempotency) | Duplicate activityId produces one ledger entry | smoke | `pnpm test:smoke` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `pnpm test` (unit tests in affected package)
- **Per wave merge:** `pnpm test` (full unit suite green)
- **Phase gate:** `pnpm test:smoke` against deployed production environment before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `scripts/smoke/economy.test.ts` — SC-4a economy invariant smoke test
- [ ] `scripts/smoke/privacy.test.ts` — SC-4b privacy boundary smoke test
- [ ] `scripts/smoke/idempotency.test.ts` — SC-4c idempotency smoke test
- [ ] `vitest.smoke.config.ts` — smoke test vitest configuration
- [ ] `apps/bot/src/__tests__/dm.test.ts` — SC-3 DM queue fallback unit test (or extend existing test file)
- [ ] `apps/bot/src/load-test/bot-load.ts` — SC-2 autocannon load test script
- [ ] Root `package.json` `test:smoke` script entry
- [ ] Root `package.json` `load-test` script entry

---

## Project Constraints (from CLAUDE.md)

| Constraint | Impact on This Phase |
|------------|---------------------|
| **No cold starts** — bot must respond within 5s p95 | Enforces D-06 (Railway always-on container, not Vercel serverless for bot) |
| **Privacy: no user can access another user's data** | SC-4b privacy smoke test must exist; DM queue must not expose message content to admins (D-02) |
| **No competition mechanics** | Not affected by this phase |
| **No unsolicited nudges** | Pending DM queue only delivers messages that were already triggered by a legitimate event (give, praise reaction, etc.) — not new outbound nudges |
| **Teams SDK v2 only** (`@microsoft/teams.apps` 2.0.6) | All bot extensions must use SDK v2 patterns — no `botbuilder` shims |
| **Prisma 7** | `datasource url` in `prisma.config.ts`, not `schema.prisma` directly; `@prisma/adapter-pg` required |
| **Single-tenant Azure Bot** | Admin consent URL must use customer's `tenantId`, not `/common/adminconsent` — multi-tenant registration deprecated July 2025 |
| **Auth.js v5** with MicrosoftEntraID | Consent callback and connectivity check in web app must be compatible with App Router auth patterns |
| **GSD workflow** — all file changes through GSD commands | Researcher note only; planner enforces |

---

## Sources

### Primary (HIGH confidence)

- [Grant tenant-wide admin consent — Microsoft Entra ID | Microsoft Learn](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/grant-admin-consent) — URL format, required roles, consent process (updated March 2025 / March 2026)
- [Authorize Proactive Bot Installation — Teams | Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/graph-api/proactive-bots-and-messages/graph-proactive-bots-and-messages) — `TeamsAppInstallation.ReadWriteSelfForUser.All` permission requirements (updated October 2025)
- [Railway Healthchecks | Railway Docs](https://docs.railway.com/deployments/healthchecks) — health check endpoint requirement, 300s default timeout, `healthcheck.railway.app` allowlist requirement
- [Railway Config as Code | Railway Docs](https://docs.railway.com/config-as-code/reference) — `railway.toml` format, `healthcheckPath`, `healthcheckTimeout`, `restartPolicyType` fields
- [Prisma connection pooling docs](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections) — `DATABASE_URL` + `DIRECT_URL` pattern for Vercel/Prisma 7
- Existing codebase: `apps/bot/src/notifications/dm.ts` — current retry-once pattern; `packages/services/src/economy.ts` — `checkEconomyInvariant()` reusable function; `packages/db/prisma/schema.prisma` — current schema without `PendingMessage`

### Secondary (MEDIUM confidence)

- [Deploy to Vercel | Prisma Documentation](https://www.prisma.io/docs/orm/prisma-client/deployment/serverless/deploy-to-vercel) — `POSTGRES_PRISMA_URL` + `POSTGRES_URL_NON_POOLING` pattern (cross-verified with Vercel knowledge base)
- [autocannon npm](https://www.npmjs.com/package/autocannon) — `result.latency.p97_5` API, programmatic usage (confirmed version 8.0.0 installed locally)

### Tertiary (LOW confidence)

- WebSearch results on Railway always-on service behavior — Railway docs confirmed the structure but specific "always-on" terminology was not found in official docs; Railway containers run continuously as long as the process is active (non-cron services)

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages already installed or available via npm; versions verified
- Architecture patterns: HIGH (DM queue, admin consent URL, smoke tests), MEDIUM (Railway health port strategy, HMAC bypass for load test)
- Pitfalls: HIGH — based on official documentation and established production patterns

**Research date:** 2026-04-02
**Valid until:** 2026-05-02 (Railway and Entra ID docs are stable; Teams SDK v2 is new and may have minor updates)
