---
phase: 03-public-appreciation
plan: "03"
subsystem: bot-scheduler
tags: [scheduler, cron, praise-settlement, community-summary, notifications]
dependency_graph:
  requires: [03-01]
  provides: [praise-settlement-poller, community-summary-scheduler]
  affects: [bot-startup, scheduler/index.ts]
tech_stack:
  added: []
  patterns:
    - node-cron per-group scheduling pattern (from group-reset.ts)
    - TDD RED/GREEN cycle for both scheduler modules
key_files:
  created:
    - apps/bot/src/scheduler/praise-settlement.ts
    - apps/bot/src/scheduler/__tests__/praise-settlement.test.ts
    - apps/bot/src/scheduler/community-summary.ts
    - apps/bot/src/scheduler/__tests__/community-summary.test.ts
  modified: []
decisions:
  - "settleExpiredPraises returns count (not void) to enable logging; cron handler consumes the count internally"
  - "summaryTime HH:mm parsed with parseInt to strip leading zeros for valid cron expressions (e.g. '00' → 0)"
  - "postCommunitySummary uses 23-hour window for double-post guard to handle small clock drift without missing a day"
  - "Pre-existing praise.test.ts (commands/__tests__/praise.test.ts) failure is out of scope — it targets Plan 01 handlePraise implementation, not this plan"
metrics:
  duration_minutes: 3
  completed_date: "2026-04-01"
  tasks_completed: 2
  files_created: 4
  files_modified: 0
---

# Phase 03 Plan 03: Settlement and Community Summary Schedulers Summary

Per-minute praise settlement poller and per-group daily community summary scheduler with anonymisation, threshold guard, and double-post prevention.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Praise settlement scheduler | adf1991 | praise-settlement.ts, __tests__/praise-settlement.test.ts |
| 2 | Community summary scheduler | cf199ed | community-summary.ts, __tests__/community-summary.test.ts |

## What Was Built

### Task 1: Praise settlement scheduler (`apps/bot/src/scheduler/praise-settlement.ts`)

- `startSettlementPoller(app)` — schedules `* * * * *` cron that calls `settleExpiredPraises`
- `settleExpiredPraises(app)` — queries `PraiseMessage` where `windowClosesAt <= now AND settledAt IS NULL`, includes credited reactions and group customEmoji
- DM copy follows UI-SPEC exactly: multi-reactor template (`N people joined...`) vs zero-reactor template (`no one else joined in time, but it still counts!`)
- `reason_clause` omitted when praise has no reason
- Falls back to `'Someone'` when initiator user record is not found
- Marks `settledAt` after sending DM

### Task 2: Community summary scheduler (`apps/bot/src/scheduler/community-summary.ts`)

- `scheduleGroupSummary(group, app)` — per-group cron using `summaryTime` (HH:mm parsed to avoid leading zeros), respects `timezone`; no-op if `summaryTime` or `summaryChannelConversationId` are missing
- `postCommunitySummary(group, app)` — full pipeline:
  1. Double-post guard: checks `SummaryLog` within last 23 hours
  2. Aggregates briqs since last summary (or 24 hours ago)
  3. Threshold guard: skips if total < `minSummaryThreshold`
  4. Fetches reasons, strips member names via regex + name loop, filters empties, truncates to 50 chars
  5. Composes text: `Today, N briqs were shared across the team. Reasons included: ...\\n\\nKeep it going!`
  6. Posts to `summaryChannelConversationId`
  7. Creates `SummaryLog` record
- `startAllSummarySchedulers(app)` — startup initialization for all active groups with `summaryTime` set
- `removeGroupSummarySchedule(groupId)` and `stopAllSummaryJobs()` for shutdown

## Test Results

- Task 1: 7 tests, all passing
- Task 2: 11 tests, all passing
- Total new tests: 18
- Pre-existing tests: 77 (unaffected)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] summaryTime cron expression leading zeros**
- **Found during:** Task 2 — `'17:00'.split(':')` gives `['17', '00']`; cron `'00 17 * * *'` is technically valid but test expected `'0 17 * * *'`
- **Fix:** Parse hour/minute with `parseInt(..., 10)` to strip leading zeros before building cron expression
- **Files modified:** `apps/bot/src/scheduler/community-summary.ts`
- **Commit:** cf199ed (included in implementation commit)

### Out of Scope (pre-existing)

- `src/commands/__tests__/praise.test.ts` fails because `src/commands/praise.ts` doesn't exist yet — this is the Plan 01 implementation file; not created in this plan.

## Known Stubs

None — both schedulers are fully wired. `startAllSummarySchedulers` queries the database and `startSettlementPoller` runs the full settlement pipeline. No hardcoded/empty data flows to output.

## Self-Check: PASSED

- [x] `apps/bot/src/scheduler/praise-settlement.ts` exists
- [x] `apps/bot/src/scheduler/__tests__/praise-settlement.test.ts` exists
- [x] `apps/bot/src/scheduler/community-summary.ts` exists
- [x] `apps/bot/src/scheduler/__tests__/community-summary.test.ts` exists
- [x] Commit 902ed09 (test RED praise-settlement) exists
- [x] Commit adf1991 (feat praise-settlement) exists
- [x] Commit 5da407e (test RED community-summary) exists
- [x] Commit cf199ed (feat community-summary) exists
