---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Slack Integration
status: roadmap-ready
stopped_at: null
last_updated: "2026-04-02T07:30:00.000Z"
last_activity: 2026-04-02
progress:
  total_phases: 7
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-02)

**Core value:** Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.
**Current focus:** v2.0 Slack Integration — roadmap created, ready to plan Phase 6

## Current Position

Phase: 6 of 12 (Slack Foundation — not started)
Plan: —
Status: Ready to plan Phase 6
Last activity: 2026-04-02 — v2.0 roadmap created (7 phases, 30 requirements mapped)

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**

- Total plans completed: 0 (v2.0)
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

*Updated after each plan completion*

## Accumulated Context

### Decisions

- [Pre-Phase 6]: Separate scheduler per platform — slack-bot runs its own cron filtered to `platform: 'slack'`; Teams bot adds `platform: 'teams'` filter
- [Pre-Phase 6]: One Slack workspace = one Briq group for v2 — cross-platform group membership deferred to v3
- [Pre-Phase 6]: HTTP mode for production (not Socket Mode) — Socket Mode capped at 10 WebSocket connections; Railway-incompatible
- [Pre-Phase 6]: `@slack/bolt` 4.x + `@slack/web-api` 7.x — only non-deprecated Slack bot option; no RTM, no `slack-block-builder`
- [Pre-Phase 6]: Identity bridge via email (`UserPlatformId` table) — Slack user IDs are workspace-scoped, never globally unique
- [Pre-Phase 6]: Do not enable Slack token rotation for v2 — one-way door; requires distributed lock; defer to v3

### Research Flags (action required before phase planning)

- Phase 7 (Identity): Enterprise Slack workspace email restriction — document fallback when `users:read.email` returns no email; product decision with admin-onboarding implications needed before Phase 7 design
- Phase 8 (Commands): Confirm Slack allows both `/give` and `/briq give` registered in same app manifest before Phase 8 design
- Phase 11 (Admin panel): Slack OAuth callback route in Next.js App Router — exact route design and Auth.js v5 interaction needs scoping before implementation

### Pending Todos

None yet.

### Blockers/Concerns

None yet.

## Session Continuity

Last session: 2026-04-02
Stopped at: Roadmap created for v2.0 — Phase 6 ready to plan
Resume file: None
