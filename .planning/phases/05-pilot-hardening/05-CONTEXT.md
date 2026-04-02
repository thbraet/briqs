# Phase 5: Pilot Hardening - Context

**Gathered:** 2026-04-02
**Status:** Ready for planning

<domain>
## Phase Boundary

The complete Briq system can be installed in a real corporate Teams tenant with restrictive IT policies, survives production traffic, and recovers gracefully when proactive messaging fails — ready to invite the first pilot organisation. This phase hardens what exists; no new user-facing features.

</domain>

<decisions>
## Implementation Decisions

### DM Fallback Strategy
- **D-01:** When a proactive DM fails (no conversation reference), retry once immediately, then queue the message in the database. Queued messages are delivered when the user next interacts with the bot (any command). No public channel mention — privacy preserved. This overrides the Phase 2 D-03 "silent log" behavior with a queue-based recovery.
- **D-02:** Admin panel shows a "DM delivery health" indicator — e.g., "3 users with pending messages." Helps admins spot users who haven't installed the bot or have blocked it. No message content exposed to admins.

### Admin Consent Flow
- **D-03:** Provide a one-click admin consent URL for IT admins. Standard Azure AD admin consent flow — IT admin opens the link, grants permissions for the whole tenant, and the bot becomes available to all users.
- **D-04:** The admin consent link is integrated into the web panel — either as a "Deploy to Teams" step in the setup wizard or as a standalone deployment page. Shows what permissions are needed and guides the admin through the process.
- **D-05:** After consent is granted, the web panel runs a connectivity check — pings the bot endpoint or checks Graph API to confirm the bot is installed and reachable. Shows green/red status to the admin.

### Deployment & Hosting
- **D-06:** Bot hosted on Railway — always-on container, no cold starts. Simple Git-based deployment. Can migrate to Azure App Service later if enterprise requirements demand it.
- **D-07:** Web app (Next.js) hosted on Vercel — zero-config deployment, edge functions. Web app doesn't have the 5-second constraint that the bot does.
- **D-08:** Shared PostgreSQL database accessible from both Railway (bot) and Vercel (web app). Connection pooling as needed.

### Performance Validation
- **D-09:** Include a simple load test script that sends N concurrent simulated command requests and measures p95 latency. Validates the 5-second target under moderate load. Doesn't need to be sophisticated — just enough to confirm no timeouts.

### Production Test Strategy
- **D-10:** Separate smoke test suite (`pnpm test:smoke`) that runs against the deployed bot and web app. Tests: economy invariant check, privacy boundary test (request User B's data as User A returns error), idempotency test (send same activity ID twice results in one entry).
- **D-11:** Smoke tests triggered manually via CLI. For a pilot, manual is sufficient — deploys are infrequent. Can be integrated into CI later.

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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements & Success Criteria
- `.planning/ROADMAP.md` §Phase 5 — Success criteria: admin consent in restrictive tenant, 5s p95 response, proactive DM fallback, production test suite
- `.planning/REQUIREMENTS.md` §Phase 5 note — Cross-cutting delivery validation; all prior requirements must be production-ready
- `.planning/PROJECT.md` — Core values, constraints (privacy non-negotiable, no competition mechanics, no unsolicited nudges)

### Prior Phase Decisions (affecting this phase)
- `.planning/phases/02-core-bot-commands/02-CONTEXT.md` — D-01: org-wide bot install; D-02: conversation reference on install; D-03: DM failure handling (overridden by D-01 above)
- `.planning/phases/04-web-application/04-CONTEXT.md` — D-13: identity linking via Azure AD Object ID; admin wizard pattern

### Existing Infrastructure
- `apps/bot/src/notifications/dm.ts` — Current sendDm() implementation (retry once, silent fail). Must be extended with queue fallback.
- `apps/bot/src/notifications/onboarding.ts` — Install event handler storing conversation references
- `apps/bot/src/index.ts` — Bot entry point, command routing, scheduler init
- `packages/db/prisma/schema.prisma` — Full data model including UserConversation
- `packages/services/src/economy.ts` — Economy invariant check function (reusable for smoke tests)

### Technology Stack
- `CLAUDE.md` §Technology Stack — Teams SDK v2 (`@microsoft/teams.apps`), Prisma 7, PostgreSQL, Node 22 LTS, Next.js 15, Auth.js v5

### Research Flags
- `.planning/STATE.md` §Research Flags — "Enterprise tenant admin consent flow — validate against a restrictive dev tenant before scheduling pilot"

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `sendDm()` in `apps/bot/src/notifications/dm.ts` — Current retry-once pattern. Extend with queue fallback rather than rewriting.
- `checkEconomyInvariant()` in `packages/services/src/economy.ts` — Economy invariant already implemented. Reusable for smoke test suite.
- `handleInstall()` in `apps/bot/src/notifications/onboarding.ts` — Install event handler storing UserConversation. Admin consent flow will trigger this for all users.
- Vitest test suite in `packages/services/src/__tests__/` — 6 test files covering economy, ledger, praise. Patterns to follow for smoke tests.

### Established Patterns
- Monorepo with pnpm workspaces: `apps/bot`, `apps/web`, `packages/services`, `packages/db`
- Prisma 7 with `@prisma/adapter-pg` — shared database across bot and web app
- Long-running Node.js server (`app.start(port)`) — no serverless cold start concern for bot
- Scheduler pattern in `apps/bot/src/scheduler/` — cron-based jobs for daily reset, praise settlement, community summary
- UserConversation model for conversation reference storage — keyed by userId (Azure AD Object ID)

### Integration Points
- `apps/bot/src/notifications/dm.ts` — Primary file to extend with queue-based fallback
- `packages/db/prisma/schema.prisma` — May need a `PendingMessage` model for DM queue
- `apps/web/` — Admin panel needs deployment health page / consent flow integration
- `apps/bot/src/index.ts` — May need health check endpoint and queued message delivery hook on user interaction

</code_context>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-pilot-hardening*
*Context gathered: 2026-04-02*
