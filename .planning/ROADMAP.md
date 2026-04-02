# Roadmap: Briq

## Overview

Briq is built in five phases that follow the hard dependency order the architecture demands. The database ledger and SDK choices come first because they are irreversible — getting them wrong means a full rewrite before launch. Core bot commands follow once the foundation is solid. Public appreciation (/praise, community summary) comes after the give loop is proven. The web app depends on a stable REST API which depends on the service layer. Pilot hardening comes last, once the complete system exists to harden. The result is a platform that is correct before it is complete.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - SDK selection, ledger data model, economy infrastructure, and monorepo skeleton (completed 2026-03-31)
- [x] **Phase 2: Core Bot Commands** - /give, /status, /help, /convert commands with notification architecture and onboarding (completed 2026-04-01)
- [ ] **Phase 3: Public Appreciation** - /praise command, emoji-reaction settlement, community summary, and custom emoji
- [x] **Phase 4: Web Application** - Admin panel and personal stats dashboard with Entra ID SSO (completed 2026-04-01)
- [x] **Phase 5: Pilot Hardening** - Enterprise deployment, admin consent flow, proactive messaging reliability, and load validation (completed 2026-04-02)

## Phase Details

### Phase 1: Foundation
**Goal**: The monorepo, correct Teams SDK, and briq ledger are operational — the economy is correctly modelled and protected against supply inflation and duplicate awards from day one
**Depends on**: Nothing (first phase)
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, ECON-01, ECON-02, ECON-03, ECON-04, ECON-06, ECON-07, MGRP-01, MGRP-02, MGRP-03
**Success Criteria** (what must be TRUE):
  1. Bot adapter connects to Teams using `@microsoft/teams.apps` v2 — no `botbuilder` or `@microsoft/teamsfx` imports exist anywhere in the codebase
  2. A briq transaction (give, receive, convert) can be recorded and retrieved as an immutable ledger entry, never as a mutable balance field
  3. Submitting the same activity ID twice results in exactly one ledger entry — duplicate requests from Teams retries are silently discarded
  4. The economy invariant test passes: total briqs in circulation equals (X × active users × days active) at all times, and this test runs automatically on every commit
  5. Daily allocation reset fires on schedule and correctly expires unused giveable briqs without touching received balances
**Plans:** 3/3 plans complete

Plans:
- [x] 01-01-PLAN.md — Monorepo scaffold with pnpm workspaces, Turborepo, Prisma schema, and initial DB migration
- [x] 01-02-PLAN.md — Economy service layer TDD: ledger operations, balance queries, daily reset, and economy invariant
- [x] 01-03-PLAN.md — Teams SDK v2 bot adapter, per-group timezone scheduler, and full phase verification

### Phase 2: Core Bot Commands
**Goal**: Users can give appreciation, check their balance, convert received briqs, and get help — entirely within Teams — and the first-briq-received moment is warm and reliable
**Depends on**: Phase 1
**Requirements**: GIVE-01, GIVE-02, GIVE-03, GIVE-04, GIVE-05, GIVE-06, GIVE-07, ECON-05, INFO-01, INFO-02, INFO-03, INFO-04, ONBD-01, ONBD-02, ONBD-03, ONBD-04, ONBD-05, ONBD-06
**Success Criteria** (what must be TRUE):
  1. User can type `/give 3 to @Alice for helping with the launch` in Teams and Alice receives an immediate private DM with the sender's name, briq count, and reason
  2. User who tries to give more briqs than their remaining daily allocation receives a clear, friendly error — not a crash or cryptic message
  3. User can type `/status` and see their current received balance and remaining daily allocation, broken down by group if they belong to more than one
  4. User can type `/convert 5` and have 5 received briqs become 5 giveable briqs without any change to total supply
  5. The first time a user receives a briq, they get a distinctly warm notification — not the same generic DM that subsequent gives produce — followed by a single nudge 30 seconds later, never repeated
**Plans:** 4/4 plans complete

Plans:
- [x] 02-01-PLAN.md — Database schema migration (UserConversation, onboarding flags) and shared infrastructure (give-parser, DM utility, pending-selection state)
- [x] 02-02-PLAN.md — /give command handler with multi-group selection, recipient DM, first-briq onboarding, and 30-second nudge
- [x] 02-03-PLAN.md — /status, /convert, and /help command handlers
- [x] 02-04-PLAN.md — Install event handler (welcome DM, conversation reference storage) and final index.ts integration wiring

### Phase 3: Public Appreciation
**Goal**: Teams members can publicly celebrate colleagues via /praise, emoji reactions become micro-gifts, and the daily community summary creates ambient warmth — all without any individual comparison or attribution
**Depends on**: Phase 2
**Requirements**: PRSE-01, PRSE-02, PRSE-03, PRSE-04, PRSE-05, PRSE-06, PRSE-07, PRSE-08, COMM-01, COMM-02, COMM-03, COMM-04, COMM-05, EMJI-01, EMJI-02, EMJI-03
**Success Criteria** (what must be TRUE):
  1. User can type `/praise @Bob for leading the retrospective` in a group channel and a formatted praise card appears — if attempted in a direct message, the bot rejects it with a friendly explanation
  2. Any group member can react with the briq emoji on the praise card and exactly 1 briq is credited to the recipient — each member can react once, and a member with no daily allocation left receives a private DM warning that is never visible in the group channel
  3. After the reaction window closes, the praised user receives a private DM summary showing who initiated the praise, how many people joined, and the reason — with no further reactions counted
  4. The daily anonymous summary posted to the configured channel contains total briqs given and anonymised reason text — no giver name, no receiver name, no per-user totals appear anywhere in the message
  5. A group with a custom briq emoji configured sees that emoji throughout all praise interactions instead of the default brick emoji
**Plans:** 3/4 plans executed

Plans:
- [x] 03-01-PLAN.md — Schema migration (PraiseMessage, PraiseReaction, SummaryLog tables, Group field additions), praise parser, and praise service layer
- [x] 03-02-PLAN.md — /praise command handler with Adaptive Card posting and emoji reaction handler
- [x] 03-03-PLAN.md — Praise settlement scheduler and community summary scheduler
- [ ] 03-04-PLAN.md — Index.ts wiring for /praise command, reaction catch-all, and scheduler initialization
**UI hint**: yes

### Phase 4: Web Application
**Goal**: Admins can configure and launch a group in under 10 minutes via the web panel, and users can view their own appreciation history and balance — with server-side privacy enforcement making it technically impossible to access another user's data
**Depends on**: Phase 3
**Requirements**: ADMN-01, ADMN-02, ADMN-03, ADMN-04, ADMN-05, ADMN-06, ADMN-07, ADMN-08, ADMN-09, DASH-01, DASH-02, DASH-03, DASH-04, DASH-05
**Success Criteria** (what must be TRUE):
  1. Admin can sign in with their Microsoft account, create a group, add users, configure the Teams channel, set summary timing, configure emoji, and receive a checklist confirmation before going live — all within 10 minutes
  2. User can sign in with their Microsoft account and see their own received balance and remaining daily allocation per group, their history of briqs given (to whom, when, reason), and their history of briqs received (from whom, when, reason)
  3. Every API endpoint returns only the authenticated user's own data — logging in as User A and requesting User B's stats returns an error, not filtered data
  4. The same Microsoft identity (Teams user ID) that receives briqs in the bot is the same identity that sees those briqs on the dashboard — no manual linking required
**Plans:** 4/4 plans complete
**UI hint**: yes

Plans:
- [x] 04-01-PLAN.md — Next.js 15 scaffold, Auth.js v5 with Entra ID, schema migration, and authenticated shell with sidebar
- [x] 04-02-PLAN.md — Dashboard balance cards, group switcher, and infinite-scroll history pages (given/received)
- [x] 04-03-PLAN.md — Admin setup wizard (5-step guided flow with Graph API integration and Go Live)
- [x] 04-04-PLAN.md — Admin settings pages (group details, members, channel, summary config) with human verification

### Phase 5: Pilot Hardening
**Goal**: The complete Briq system can be installed in a real corporate Teams tenant with restrictive IT policies, survives production traffic, and recovers gracefully when proactive messaging fails — ready to invite the first pilot organisation
**Depends on**: Phase 4
**Requirements**: (cross-cutting delivery validation — all prior requirements production-ready)
**Success Criteria** (what must be TRUE):
  1. The bot installs successfully in a test tenant configured with "Do not allow user consent" policy — the admin consent flow works without manual IT intervention beyond standard app approval
  2. Bot responds to all commands within 5 seconds at p95 from a cold state — no Azure consumption plan cold starts causing Teams to retry and create duplicate transactions
  3. When a proactive DM fails because the bot has no conversation reference for a user, the system falls back gracefully (in-channel mention or retry) rather than silently losing the notification
  4. The economy invariant test, cross-user privacy tests, and idempotency tests all pass in the production deployment environment — not just local
**Plans:** 4/4 plans complete

Plans:
- [x] 05-01-PLAN.md — DM queue fallback (PendingMessage schema, sendDm extension, flush-on-interaction) and bot health endpoint
- [x] 05-02-PLAN.md — Smoke test suite (economy invariant, privacy, idempotency) and load test script (autocannon p95)
- [x] 05-03-PLAN.md — Admin consent flow (consent URL, callback, connectivity check) and deployment page UI with DM health indicator
- [x] 05-04-PLAN.md — Railway and Vercel deployment configuration (Dockerfile, env docs) with human verification
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 3/3 | Complete   | 2026-03-31 |
| 2. Core Bot Commands | 4/4 | Complete   | 2026-04-01 |
| 3. Public Appreciation | 3/4 | In Progress|  |
| 4. Web Application | 4/4 | Complete   | 2026-04-01 |
| 5. Pilot Hardening | 4/4 | Complete   | 2026-04-02 |
