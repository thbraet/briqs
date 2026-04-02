---
phase: 02-core-bot-commands
plan: 02
subsystem: bot
tags: [typescript, vitest, tdd, teams-sdk, prisma]

# Dependency graph
requires:
  - phase: 02-core-bot-commands-01
    provides: "give-parser, sendDm utility, pending-selection state, DB onboarding flags (hasReceivedFirstBriq, nudgeSentAt)"
provides:
  - /give command handler: full flow from parse → shared-group resolution → single/multi-group dispatch → ledger recording → sender confirmation → recipient DM
  - handleGroupSelection: resolves pending numeric replies for give commands
  - First-briq detection flow: warm DM (surface 9) + 30-second one-time nudge (surface 10)
  - index.ts pending-selection check wired before command routing
affects: [02-03-convert-command, 02-04-status-help]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "TDD with Vitest: RED (failing tests committed) → GREEN (implementation to pass)"
    - "SendFn typed as Promise<any> to be compatible with Teams SDK send() returning Promise<SentActivity>"
    - "executeGive private function extracted for reuse between handleGive and handleGroupSelection"
    - "setTimeout nudge with race-condition guard: re-fetch nudgeSentAt before sending"

key-files:
  created:
    - apps/bot/src/commands/give.ts
    - apps/bot/src/commands/__tests__/give.test.ts
  modified:
    - apps/bot/src/index.ts

key-decisions:
  - "SendFn typed as Promise<any> not Promise<void> — Teams SDK send() returns Promise<SentActivity>; void is not assignable to SentActivity"
  - "executeGive extracted as private function — shared by handleGive (direct) and handleGroupSelection (after selection resolution)"
  - "Nudge race-condition guard: re-query nudgeSentAt inside setTimeout before sending to prevent double-fire on concurrent first-briq events"

patterns-established:
  - "Command handler accepts (app, activity, send) — same signature as index.ts destructured event handler"
  - "Group intersection: query all memberships for both users, filter by shared groupId — avoids complex join"

requirements-completed: [GIVE-01, GIVE-02, GIVE-03, GIVE-04, GIVE-05, GIVE-06, INFO-04, ONBD-02, ONBD-03, ONBD-04, ONBD-05, ONBD-06]

# Metrics
duration: 3min
completed: 2026-04-01
---

# Phase 02 Plan 02: /give Command Handler Summary

**/give handler with multi-group selection, first-briq warm DM, and 30-second one-time nudge — wired into bot index.ts**

## Performance

- **Duration:** 3 min
- **Started:** 2026-04-01T05:25:50Z
- **Completed:** 2026-04-01T05:28:51Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Complete /give command flow: parse → resolve recipient via mention entities → find shared groups → single/multi-group dispatch → recordGive → sender confirmation → recipient DM
- First-briq detection using hasReceivedFirstBriq flag; sends distinct warm first-briq DM (surface 9) then schedules 30-second nudge (surface 10) with race-condition guard
- Group selection handler (handleGroupSelection) processes pending numeric replies with command='give' discriminator — convert commands are not consumed
- index.ts updated with pending-selection check before command routing, /give stub replaced with real dispatch
- 15 test cases all passing; no regressions in services (28 tests) or other bot tests

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: Failing tests** - `37bdf52` (test)
2. **Task 1 GREEN: /give handler implementation** - `e7c5a12` (feat)
3. **Task 2: Wire into index.ts** - `2ddedd3` (feat)

**Plan metadata:** (docs commit follows)

_Note: TDD task has separate test (RED) and implementation (GREEN) commits_

## Files Created/Modified

- `apps/bot/src/commands/give.ts` - handleGive + handleGroupSelection + executeGive + sendRecipientNotification
- `apps/bot/src/commands/__tests__/give.test.ts` - 15 test cases (13 in handleGive, 5 in handleGroupSelection)
- `apps/bot/src/index.ts` - Added pending-selection check before routing; replaced /give stub

## Decisions Made

- `SendFn` typed as `Promise<any>` rather than `Promise<void>` — Teams SDK `send()` returns `Promise<SentActivity>`, which TypeScript cannot assign to `void`; using `any` keeps the type safe while allowing both real SDK and test mocks
- `executeGive` extracted as a private function shared by `handleGive` (single-group path) and `handleGroupSelection` (after user selects a group) — prevents duplication of confirmation + DM logic
- Nudge race-condition guard: re-fetch `nudgeSentAt` inside the 30-second `setTimeout` callback before sending, to prevent double-fire in case two concurrent /give commands both trigger the first-briq flow for the same recipient

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed SendFn type incompatibility with Teams SDK**
- **Found during:** Task 2 (TypeScript compilation check)
- **Issue:** `SendFn` was typed as `(text: string) => Promise<void>` but the SDK `send()` returns `Promise<SentActivity>` — TypeScript rejected the argument with `Type SentActivity is not assignable to type void`
- **Fix:** Changed `SendFn` return type from `Promise<void>` to `Promise<any>`
- **Files modified:** `apps/bot/src/commands/give.ts`
- **Verification:** `tsc --noEmit` exits 0
- **Committed in:** `2ddedd3` (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** TypeScript type fix required for compilation. No scope creep.

## Issues Encountered

- Teams SDK `send()` returns `Promise<SentActivity>` not `Promise<void>` — found during `tsc --noEmit` check in Task 2. Fixed inline (Rule 1).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `handleGive` and `handleGroupSelection` ready for integration testing once Azure Bot Service is configured
- `pending.command === 'convert'` branch in index.ts is stubbed with a comment — Plan 02-03 will add the convert selection handler
- All 47 bot tests + 28 services tests green

## Self-Check: PASSED

All created/modified files exist on disk. All task commits (37bdf52, e7c5a12, 2ddedd3) verified in git log.

---
*Phase: 02-core-bot-commands*
*Completed: 2026-04-01*
