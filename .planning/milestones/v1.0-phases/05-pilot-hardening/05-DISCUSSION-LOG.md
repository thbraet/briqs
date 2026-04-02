# Phase 5: Pilot Hardening - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-02
**Phase:** 05-pilot-hardening
**Areas discussed:** DM fallback strategy, Admin consent flow, Deployment & performance, Production test strategy

---

## DM Fallback Strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Retry + queue for later | Retry once immediately, then queue the message. Deliver on next user interaction. Privacy preserved. | ✓ |
| In-channel mention | @mention user in group channel with generic notification. Reveals something happened but not content. | |
| Admin alert only | Log failure, surface in admin panel as delivery issue count. No attempt to reach user. | |

**User's choice:** Retry + queue for later
**Notes:** Resolves conflict between Phase 2 D-03 (silent fail) and Phase 5 SC-3 (graceful fallback). Queue preserves privacy while ensuring no notifications are lost.

### Follow-up: Admin visibility of DM failures

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, show delivery health | Admin panel shows "N users with pending messages" indicator. No content exposed. | ✓ |
| No, keep it internal | Failures only in server logs. | |
| You decide | Claude picks. | |

**User's choice:** Yes, show delivery health

---

## Admin Consent Flow

### Installation method

| Option | Description | Selected |
|--------|-------------|----------|
| Admin consent link | One-click URL for IT admin. Standard Azure AD admin consent flow. | ✓ |
| Manual sideload | IT admin uploads .zip to org app catalog. | |
| Both paths | Admin consent as primary, sideload as documented fallback. | |

**User's choice:** Admin consent link

### Consent link location

| Option | Description | Selected |
|--------|-------------|----------|
| Web panel setup wizard | "Deploy to Teams" step integrated into admin wizard. | ✓ |
| Documentation only | Consent URL in a setup guide. | |
| You decide | Claude picks. | |

**User's choice:** Web panel setup wizard

### Post-consent verification

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, connectivity check | Web panel pings bot/Graph API after consent. Shows green/red status. | ✓ |
| No, trust the flow | Assume consent worked. | |
| You decide | Claude picks. | |

**User's choice:** Yes, connectivity check

---

## Deployment & Performance

### Bot hosting

| Option | Description | Selected |
|--------|-------------|----------|
| Railway | Always-on containers, Git deploy, no cold starts. Affordable for pilot. | ✓ |
| Azure App Service | Microsoft PaaS. Enterprise-familiar, more setup. | |
| Docker + any VPS | Maximum flexibility. Self-managed runtime. | |
| You decide | Claude picks. | |

**User's choice:** Railway

### Web app hosting

| Option | Description | Selected |
|--------|-------------|----------|
| Vercel for web app | Zero-config Next.js deployment. Edge functions. No 5s constraint for web. | ✓ |
| Railway for both | Same platform for simplicity. Loses Vercel edge optimizations. | |
| You decide | Claude picks. | |

**User's choice:** Vercel for web app

### Load testing

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, simple load test | Script sending N concurrent requests, measuring p95 latency. | ✓ |
| Manual testing only | Test response times manually in Teams. | |
| You decide | Claude decides level of validation. | |

**User's choice:** Yes, simple load test

---

## Production Test Strategy

### Test approach

| Option | Description | Selected |
|--------|-------------|----------|
| Smoke test suite | Separate script running against deployed services. Economy invariant, privacy, idempotency. | ✓ |
| Same tests, different DB | Run Vitest suite against production connection string. | |
| Manual verification checklist | Step-by-step document run by a human. | |

**User's choice:** Smoke test suite

### Test trigger

| Option | Description | Selected |
|--------|-------------|----------|
| Manual trigger | `pnpm test:smoke` CLI command. Automate in CI later. | ✓ |
| Auto on deploy | Integrated into deployment pipeline. Blocks on failure. | |
| You decide | Claude picks. | |

**User's choice:** Manual trigger

---

## Claude's Discretion

- DM queue storage schema and delivery-on-interaction implementation
- Exact admin consent URL generation and permission scope list
- Connectivity check implementation details
- Railway/Vercel deployment configuration
- Load test tooling choice
- Smoke test framework and assertion patterns
- Database connection pooling strategy
- Health check endpoint design

## Deferred Ideas

None — discussion stayed within phase scope
