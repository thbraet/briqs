# Briq

## What This Is

Briq is an appreciation platform that integrates into Microsoft Teams (v1) and later Slack and WhatsApp, allowing people within a community to give each other small tokens of appreciation called briqs. A companion web app handles administration, personal statistics, and gift redemption. The platform is non-profit: all costs are billed to clients at cost price.

## Core Value

Giving appreciation must be frictionless, spontaneous, and genuinely warm — if `/give` and `/praise` don't feel effortless and meaningful inside Teams, nothing else matters.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Users can give briqs to each other via `/give` command in Teams
- [ ] Users can start public praise via `/praise` command; others join by reacting with the briq emoji
- [ ] Each user receives a daily allocation of giveable briqs that expires at end of day
- [ ] Users receive private notifications when they get briqs (with sender name and reason)
- [ ] Users can check their balance and remaining allocation via `/status`
- [ ] Users can convert received briqs to giveable briqs at 1:1 via `/convert`
- [ ] Daily anonymous community summary is posted to a dedicated channel
- [ ] Web app: users can view their own statistics (balance, give/receive history, redemption history)
- [ ] Web app: users can browse group's briq store and redeem briqs for gifts
- [ ] Web app: group admins can create groups, add users, configure store, set gift budget, set daily summary time
- [ ] Onboarding: welcome message, guided first give, first-briq-received moment with delayed second nudge
- [ ] Store threshold nudge when user can afford new items (max once per day)
- [ ] Admin onboarding completable in under 10 minutes
- [ ] Manual gift fulfillment (admin notified of redemptions) — automated fulfillment deferred

### Out of Scope

- Slack integration — deferred to v2
- WhatsApp integration — deferred to v2 (API limitations require investigation)
- Native mobile app — web app is responsive, works on mobile via browser
- Leaderboards, rankings, or any public comparison between users — core principle
- Anonymous giving — sender is always visible to recipient
- Structured feedback forms or performance review features — not a performance tool
- Cash or cash-equivalent redemption items — against platform values
- External company advertising in the store — never
- Support for non-digitally-savvy admins — not the target user
- Automated webshop fulfillment backend — deferred to after manual fulfillment proves out
- Profit mechanism — non-profit by design

## Context

- **Pilot approach:** Founder will test with a small personal group first (friends/colleagues) before external pilots
- **Teams first:** Microsoft Teams is the first integration target — good bot framework support, relevant for corporate pilot
- **Web app only for v1:** Admin panel, personal stats, and store are browser-based. Responsive design serves mobile use cases
- **Store fulfillment:** Starts manual (admin handles redemptions), with path to automated fulfillment later
- **Non-profit model:** Clients billed at cost — no margin. Financial transparency is a core value
- **Privacy by design:** No user can ever see another user's balance, history, or statistics. Community warmth is visible; individual scores are not
- **Briq economy:** Daily allocation (X, to be calibrated), received balance never expires, 1:1 conversion received-to-giveable, redemption reduces received balance
- **The critical moment:** First briq received is the most important conversion event — must feel warm, personal, and surprising

## Constraints

- **Integration:** Teams Bot Framework for v1 chat integration
- **Hosting:** Cloud-hosted (flexible — no specific provider locked in)
- **Privacy:** No user can access another user's data under any circumstances
- **Store rules:** No cash, no status symbols, no paid placement by external companies
- **Economy:** Daily allocation expires; total supply always proportional to (X x active users)
- **Timeline:** ASAP — want a working MVP as fast as possible

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Teams first (not Slack or WhatsApp) | Good bot framework, relevant for corporate pilot, fewer API unknowns than WhatsApp | — Pending |
| Web app only (no native mobile) | Responsive web covers mobile use cases; reduces build complexity for v1 | — Pending |
| Manual store fulfillment for v1 | Prove the redemption flow works before investing in automation | — Pending |
| Cloud-flexible hosting | No reason to lock in a provider yet; decision can be made during research | — Pending |
| Non-profit, at-cost billing | Core business model — not a feature toggle, a foundational constraint | — Pending |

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
*Last updated: 2026-03-31 after initialization*
