# Briq

## What This Is

Briq is an appreciation platform that integrates into Microsoft Teams (v1) and allows people within a community to give each other small tokens of appreciation called briqs. A companion web application provides group administration and personal statistics. The platform redefines social status by making acts of kindness measurable and visible — without enabling comparison between individuals.

## Core Value

Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.

## Requirements

### Validated

- [x] Daily briq allocation system (X briqs per day per user, expires daily, no rollover) — Validated in Phase 01: Foundation
- [x] Received balance tracking (accumulates, never expires, private to owner) — Validated in Phase 01: Foundation
- [x] Conversion mechanic (received → giveable at 1:1 rate, no supply inflation) — Validated in Phase 01: Foundation
- [x] Multi-group support (users can belong to multiple groups, balance selection when giving across shared groups) — Validated in Phase 01: Foundation (data model)
- [x] Teams bot with /give command for private appreciation (variable briq amounts, reason message, immediate recipient notification) — Validated in Phase 02: Core Bot Commands
- [x] /status command showing own balance and remaining daily allocation — Validated in Phase 02: Core Bot Commands
- [x] /convert command to convert received briqs to giveable — Validated in Phase 02: Core Bot Commands
- [x] /help command listing available commands — Validated in Phase 02: Core Bot Commands
- [x] Onboarding flow: welcome message, guided first /give, first-briq-received moment — Validated in Phase 02: Core Bot Commands
- [x] Teams bot with /praise command for public group appreciation (emoji reactions give 1 briq each, praise settlement summary) — Validated in Phase 03: Public Appreciation
- [x] Daily anonymous community summary posted to dedicated channel (total briqs, anonymised reasons, minimum threshold) — Validated in Phase 03: Public Appreciation
- [x] Custom briq emoji per group (Teams supports this) — Validated in Phase 03: Public Appreciation (DB field + bot reads it; admin UI deferred to Phase 04)
- [x] Web app: admin panel for group creation, user management, channel configuration, summary timing — Validated in Phase 04: Web Application
- [x] Web app: personal statistics dashboard (own history of giving, receiving, balance per group) — Validated in Phase 04: Web Application

### Active

- [ ] Onboarding flow: delayed second nudge (30s after first-briq) — deferred to live testing
- [ ] Store threshold notification when balance crosses item cost (max once/day) — even though store is deferred, the notification infrastructure should be ready

### Out of Scope

- Slack integration — deferred to v2 (Teams is the launch platform)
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
- **Pilot-ready.** All 5 phases of v1.0 milestone complete. System can be deployed to Railway (bot) and Vercel (web app) with admin consent flow for restrictive tenants. DM failures queue gracefully; smoke tests and load tests ready.
- **Teams first** because the initial target is corporate teams/departments. Slack and WhatsApp follow in later milestones.
- **Store deferred** to keep v1 focused on the appreciation loop (give → receive → community warmth). Store adds complexity (fulfilment, budget management, item curation) that can wait.
- **The "first briq received" moment** is identified as the single most critical UX moment — it converts passive members into active participants. Must feel warm, personal, and slightly surprising.
- **No tech stack decided yet.** Research phase will determine the optimal stack for Teams bot + web app.
- **Privacy is non-negotiable.** No user can ever see another user's balance, history, or statistics. Sender identity is always visible to recipient.
- **Daily allocation calibration (X)** is an open question — will be determined through pilot testing.
- **Variable briq amounts per /give** at launch, monitored for whether fixed-at-1 would be better.

## Constraints

- **Platform:** Microsoft Teams Bot Framework for chat integration
- **Privacy:** No user can access another user's balance, history, or statistics under any circumstances
- **No competition mechanics:** No leaderboards, streaks, rankings, or comparative nudges — ever
- **No unsolicited nudges:** Platform never sends "you haven't given briqs today" or any reminder to give
- **Financial model:** At-cost billing, no margin, full financial transparency
- **Store threshold notifications:** Max once per day even if multiple thresholds crossed

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Teams first (not Slack or WhatsApp) | Corporate teams are the initial target; Teams has good bot framework support | — Pending |
| Defer briq store to v2 | Core value is in giving, not redeeming; reduces v1 complexity significantly | — Pending |
| Web app included in v1 | Admins need a config surface; users need to see own stats; chat-only is too limited | — Pending |
| No tech stack preference | Let research determine optimal stack for Teams bot + web app | Decided: Node 22 + TypeScript + Teams SDK v2 + Prisma 7 + PostgreSQL |
| Variable briq amounts at launch | Monitor whether fixed-at-1 would reduce wrong incentives; decide based on pilot data | — Pending |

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
*Last updated: 2026-04-02 after Phase 05: Pilot Hardening complete — DM queue fallback, smoke/load tests, admin consent flow, deployment config (Railway + Vercel). All 181 tests passing. v1.0 milestone feature-complete; 3 human UAT items remain (live deployment testing).*
