# Briq

## What This Is

Briq is an appreciation platform for Microsoft Teams that lets people give each other small tokens of appreciation called briqs via slash commands (/give, /praise) and emoji reactions. A companion web application provides group administration (5-step wizard, settings, deployment) and personal statistics (balance cards, giving/receiving history). The platform redefines social status by making acts of kindness measurable and visible — without enabling comparison between individuals.

## Current Milestone: v2.0 Slack Integration

**Goal:** Extend Briq to Slack with full command parity so organisations using Slack get the same appreciation experience as Teams users.

**Target features:**
- Slack bot with full v1 command parity (/give, /status, /convert, /help, /praise)
- Slack emoji reaction handling for praise
- Slack community summary delivery and onboarding
- Slack OAuth app installation flow
- Cross-platform group membership (research-informed)
- Admin web panel updates for Slack configuration
- Fix v1.0 tech debt (system user seed, scheduler notification, displayName build error)

## Core Value

Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.

## Requirements

### Validated

- ✓ Daily briq allocation system (X briqs per day per user, expires daily, no rollover) — v1.0
- ✓ Received balance tracking (accumulates, never expires, private to owner) — v1.0
- ✓ Conversion mechanic (received → giveable at 1:1 rate, no supply inflation) — v1.0
- ✓ Multi-group support (users can belong to multiple groups, balance selection) — v1.0
- ✓ Teams bot: /give, /status, /convert, /help commands — v1.0
- ✓ Onboarding: welcome DM, guided first /give, first-briq warm moment, 30s nudge — v1.0
- ✓ /praise command with emoji reactions, settlement DMs, and praise cards — v1.0
- ✓ Daily anonymous community summary (configurable time, threshold, no attribution) — v1.0
- ✓ Custom briq emoji per group — v1.0
- ✓ Admin web panel: group wizard, settings, user management, channel config — v1.0
- ✓ Personal dashboard: balance cards, group switcher, given/received history — v1.0
- ✓ DM queue fallback with flush-on-interaction delivery — v1.0
- ✓ Admin consent flow for restrictive enterprise tenants — v1.0
- ✓ Deployment config: Railway (bot) + Vercel (web) — v1.0
- ✓ Smoke test suite + load test script — v1.0

### Active

- [ ] Slack bot integration with all v1 commands — v2.0 target
- [ ] Store threshold notification when balance crosses item cost (max once/day) — deferred, notification infra should be ready

### Out of Scope

- WhatsApp integration — deferred, requires API feasibility investigation
- Briq store and gift redemption — deferred to v2 (core value is in giving, not redeeming)
- Store fulfilment/webshop backend — deferred with store
- Leaderboards, rankings, or any public user comparison — against core values, will never be built
- Anonymous giving — sender is always visible to recipient
- Performance review or structured feedback features — Briq is not an HR tool
- Cash or cash-equivalent redemption items — against core values
- External company advertising in stores — against core values
- Mobile native app — web app (responsive) is sufficient for v1
- Non-digitally-savvy admin support — target admins are digitally comfortable

## Context

- **Platform philosophy:** Not-for-profit, at-cost billing, full financial transparency. This is a social mission, not a business.
- **v1.0 shipped.** 21,600 LOC TypeScript. 181 tests passing. 5 phases, 19 plans, 123 commits over 3 days (2026-03-31 → 2026-04-02). Deployed via Railway (bot) + Vercel (web).
- **Tech stack:** Node 22 + TypeScript + Teams SDK v2 (`@microsoft/teams.apps`) + Prisma 7 + PostgreSQL + Next.js 15 + Auth.js v5 + shadcn/ui + Tailwind 4
- **Known tech debt:** (1) No production seed for 'system' user row — first daily reset will FK-fail on fresh DB. (2) Scheduler not notified on group activation — requires bot restart after go-live. (3) `next build` type error in addMembers action (missing displayName field).
- **Privacy is non-negotiable.** No user can ever see another user's balance, history, or statistics. Structural enforcement via session-only data access.
- **The "first briq received" moment** is the single most critical UX moment — converts passive members into active participants.
- **Daily allocation calibration (X)** is an open question — will be determined through pilot testing.
- **Variable briq amounts per /give** at launch, monitored for whether fixed-at-1 would be better.
- **Slack integration** is the primary v2 target — extends the appreciation platform beyond Teams-only organisations.

## Constraints

- **Platform:** Microsoft Teams (v1) and Slack (v2) for chat integration
- **Privacy:** No user can access another user's balance, history, or statistics under any circumstances
- **No competition mechanics:** No leaderboards, streaks, rankings, or comparative nudges — ever
- **No unsolicited nudges:** Platform never sends "you haven't given briqs today" or any reminder to give
- **Financial model:** At-cost billing, no margin, full financial transparency
- **Store threshold notifications:** Max once per day even if multiple thresholds crossed

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Teams first (not Slack or WhatsApp) | Corporate teams are the initial target; Teams has good bot framework support | ✓ Good — v1.0 shipped Teams-only |
| Defer briq store to v2 | Core value is in giving, not redeeming; reduces v1 complexity significantly | ✓ Good — kept v1 focused |
| Web app included in v1 | Admins need a config surface; users need to see own stats; chat-only is too limited | ✓ Good — admin wizard + dashboard shipped |
| Node 22 + TypeScript + Teams SDK v2 + Prisma 7 + PostgreSQL | Research-driven; Teams SDK v2 is the only non-deprecated option; Prisma 7 pure TS | ✓ Good — 181 tests, clean builds |
| Next.js 15 + Auth.js v5 + shadcn/ui | Best ecosystem fit for Entra ID SSO + Prisma + server components | ✓ Good — SSO identity bridge works |
| Immutable ledger (not mutable balances) | Audit trail, supply integrity, no double-spend bugs | ✓ Good — economy invariant holds |
| SUM-based balance queries | No balance column to go stale; always computed from ledger | ✓ Good — correct by construction |
| Variable briq amounts at launch | Monitor whether fixed-at-1 would reduce wrong incentives; decide based on pilot data | — Pending |
| Railway + Vercel split deployment | Bot needs long-running server (Teams 5s timeout); web is serverless-friendly | ✓ Good — config shipped |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-04-02 after v2.0 milestone started — Slack integration with full command parity + v1.0 tech debt fixes.*
