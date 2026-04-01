---
phase: 03-public-appreciation
plan: 04
subsystem: bot
tags: [teams-sdk, typescript, scheduler, cron, praise, emoji-reactions]

# Dependency graph
requires:
  - phase: 03-public-appreciation-02
    provides: handlePraise and handlePraiseReaction command handlers in commands/praise.ts
  - phase: 03-public-appreciation-03
    provides: startSettlementPoller in scheduler/praise-settlement.ts and startAllSummarySchedulers in scheduler/community-summary.ts
provides:
  - Bot entry point routes /praise to handlePraise
  - Bot entry point routes messageReaction activities to handlePraiseReaction via catch-all
  - initScheduler starts settlement poller and community summary schedulers at boot
  - All Phase 3 scheduler and praise features are live
affects: [phase-04-web-app, phase-05-testing]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "catch-all activity handler pattern: app.on('activity') with activity.type guard for non-message activity types"
    - "initScheduler accepts App instance to enable passing bot context to schedulers"

key-files:
  created: []
  modified:
    - apps/bot/src/index.ts
    - apps/bot/src/scheduler/index.ts
    - apps/bot/src/commands/praise.ts
    - apps/bot/src/scheduler/community-summary.ts

key-decisions:
  - "TextColor type in @microsoft/teams.cards does not include 'Subtle' — use 'Light' for muted/secondary text styling"
  - "recentSummary?.postedAt after null guard is dead code (TypeScript narrows to never) — removed fallback in favour of fixed 24-hour window"

patterns-established:
  - "Catch-all activity handler: app.on('activity') with activity.type !== 'messageReaction' guard — Teams SDK v2 has no named messageReaction route"
  - "Scheduler init passes App instance: initScheduler(app) enables all scheduler functions to send proactive messages"

requirements-completed: [PRSE-01, PRSE-03, PRSE-06, PRSE-08, EMJI-01, EMJI-02, EMJI-03, COMM-01, COMM-03]

# Metrics
duration: 6min
completed: 2026-04-01
---

# Phase 3 Plan 04: Bot Integration — Wire /praise, Reactions, Settlement, and Summary Summary

**Phase 3 integration complete: /praise routes to handlePraise, messageReaction catch-all dispatches to handlePraiseReaction, and initScheduler now starts the settlement poller and community summary schedulers at bot startup**

## Performance

- **Duration:** 6 min
- **Started:** 2026-04-01T16:44:52Z
- **Completed:** 2026-04-01T16:50:33Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Wired /praise command stub replacement: `handlePraise(app, activity, send)` is now the live handler
- Added `app.on('activity')` catch-all handler that filters on `activity.type === 'messageReaction'` and dispatches to `handlePraiseReaction`
- Updated `initScheduler(app: App)` signature and added `startSettlementPoller(app)` and `startAllSummarySchedulers(app)` calls at startup
- Re-exported all Phase 3 scheduler functions from `scheduler/index.ts`
- Full test suite passes: 117 tests across 15 test files

## Task Commits

Each task was committed atomically:

1. **Task 1: Wire /praise and reaction handler into index.ts** - `20eb378` (feat)
2. **Task 2: Wire settlement and summary schedulers into scheduler/index.ts** - `a8e8a66` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified
- `apps/bot/src/index.ts` - Added handlePraise/handlePraiseReaction imports, replaced stub, added activity catch-all, updated initScheduler call
- `apps/bot/src/scheduler/index.ts` - Updated initScheduler signature, added settlement and summary scheduler calls, added re-exports
- `apps/bot/src/commands/praise.ts` - Fixed TextColor values from 'Subtle' to 'Light' (type compliance)
- `apps/bot/src/scheduler/community-summary.ts` - Removed unreachable recentSummary?.postedAt access after null guard

## Decisions Made
- Used `as unknown as IMessageReactionActivity` cast in the catch-all handler because `app.on('activity')` types `activity` as generic `Activity`; the `activity.type !== 'messageReaction'` guard ensures runtime safety
- `TextColor` in `@microsoft/teams.cards` is a closed union (`Default | Dark | Light | Accent | Good | Warning | Attention`) — `'Subtle'` is not valid; `'Light'` is the closest visual equivalent for secondary/muted text
- In `community-summary.ts`, `recentSummary?.postedAt` on line 109 is dead code — TypeScript correctly narrows `recentSummary` to `never` after `if (recentSummary) return;`. Simplified to use a fixed 24-hour window directly

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TextColor type error in praise.ts ('Subtle' is not assignable to TextColor)**
- **Found during:** Task 1 (TypeScript compile verification)
- **Issue:** `@microsoft/teams.cards` `TextColor` type is a closed union that does not include `'Subtle'` — both instances in praise.ts caused TS2322 errors
- **Fix:** Changed both `color: 'Subtle'` to `color: 'Light'` (the closest semantically appropriate valid value for muted/secondary text)
- **Files modified:** `apps/bot/src/commands/praise.ts`
- **Verification:** TypeScript compilation succeeds with no errors
- **Committed in:** `20eb378` (Task 1 commit)

**2. [Rule 1 - Bug] Fixed unreachable code type error in community-summary.ts**
- **Found during:** Task 1 (TypeScript compile verification)
- **Issue:** After `if (recentSummary) return;`, TypeScript narrows `recentSummary` to `null`/`never`; `recentSummary?.postedAt` on the next line caused TS2339
- **Fix:** Replaced `recentSummary?.postedAt ?? new Date(Date.now() - 24 * 60 * 60 * 1000)` with `new Date(Date.now() - 24 * 60 * 60 * 1000)` directly (the null-coalescing fallback was always the only reachable branch)
- **Files modified:** `apps/bot/src/scheduler/community-summary.ts`
- **Verification:** TypeScript compilation succeeds with no errors
- **Committed in:** `a8e8a66` (Task 2 commit)

**3. [Rule 3 - Blocking] Generated Prisma client in worktree**
- **Found during:** Task 1 (TypeScript compile verification)
- **Issue:** Worktree had no `packages/db/src/generated/client` directory; TypeScript could not resolve `@briqs/db` types
- **Fix:** Ran `npx prisma generate --schema packages/db/prisma/schema.prisma`
- **Files modified:** `packages/db/src/generated/` (generated, not tracked by git)
- **Verification:** TypeScript compilation succeeds with no errors
- **Committed in:** Not committed (generated files are in .gitignore)

---

**Total deviations:** 3 auto-fixed (2 Rule 1 bugs, 1 Rule 3 blocking)
**Impact on plan:** All auto-fixes necessary for TypeScript correctness. No scope creep. Behavior unchanged — `'Light'` renders as muted text in Teams Adaptive Cards, matching the intended 'Subtle' visual effect.

## Issues Encountered
- Worktree environment required `pnpm install` and `prisma generate` before TypeScript compilation was possible — the main repo had generated clients but the worktree checkout started fresh

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 3 public-appreciation is complete: /praise, emoji reactions, settlement, community summaries all wired
- Bot entry point is fully integrated with all Phase 3 features live
- Phase 4 (web app) can begin; bot is in a stable, fully tested state

## Self-Check: PASSED

- `apps/bot/src/index.ts`: FOUND
- `apps/bot/src/scheduler/index.ts`: FOUND
- `.planning/phases/03-public-appreciation/03-04-SUMMARY.md`: FOUND
- Commit `20eb378`: FOUND
- Commit `a8e8a66`: FOUND
- TypeScript compilation: CLEAN (no errors)
- Full test suite: 117 tests PASSED

---
*Phase: 03-public-appreciation*
*Completed: 2026-04-01*
