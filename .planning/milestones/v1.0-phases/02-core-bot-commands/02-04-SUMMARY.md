---
phase: 02-core-bot-commands
plan: "04"
subsystem: bot
tags: [teams-sdk, typescript, prisma, onboarding, bot-routing]

# Dependency graph
requires:
  - phase: 02-core-bot-commands/02-01
    provides: sendDm, UserConversation schema, pending-selection state
  - phase: 02-core-bot-commands/02-02
    provides: handleGive, handleGroupSelection, executeGive
  - phase: 02-core-bot-commands/02-03
    provides: handleStatus, handleConvert, executeConvert, handleHelp
provides:
  - handleInstall: stores UserConversation on personal install, sends welcome DM
  - Fully wired bot index.ts: all four Phase 2 commands routed from message handler
  - install.add event handler connected to onboarding flow
  - Multi-group convert group selection dispatched via pending.command discriminator
affects:
  - Phase 03 (praise command, any extension of bot routing)
  - Phase 04 (web app — no routing dependency but shares Prisma schema)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "activity: any typing for Teams SDK event handlers where SDK uses branded string types"
    - "SendFn cast in index.ts message handler to bridge SDK Promise<SentActivity> with command handler Promise<void>"
    - "handleInstall skips non-personal conversationType early-return pattern"

key-files:
  created:
    - apps/bot/src/notifications/onboarding.ts
    - apps/bot/src/notifications/__tests__/onboarding.test.ts
    - apps/bot/src/commands/__tests__/install.test.ts
  modified:
    - apps/bot/src/index.ts

key-decisions:
  - "activity: any in handleInstall — Teams SDK conversationType uses branded Omit<string,...> type incompatible with plain string; any is consistent with existing give.ts pattern"
  - "SendFn cast in index.ts — SDK send() returns Promise<SentActivity> but command handlers type it as void | Promise<void>; cast at call-site prevents propagating any into all command signatures"
  - "Welcome DM sent via app.send(conversationId, ...) directly — install event already carries conversationId, no need to look up from DB like sendDm does"

patterns-established:
  - "Install handler: check conversationType === 'personal' first, then upsert, then look up memberships"
  - "Group-aware welcome: use first membership's group for personalisation; fallback to generic if no memberships"

requirements-completed:
  - ONBD-01
  - ONBD-02
  - ONBD-03

# Metrics
duration: 2min
completed: "2026-04-01"
---

# Phase 02 Plan 04: Install Handler and Full Bot Wiring Summary

**install.add event handler storing UserConversation references and sending group-personalised welcome DMs, with all four Phase 2 commands wired into a complete bot message router**

## Performance

- **Duration:** 2 min
- **Started:** 2026-04-01T05:52:39Z
- **Completed:** 2026-04-01T05:54:59Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Created `handleInstall` in `notifications/onboarding.ts` — upserts UserConversation on personal install, sends group-personalised welcome DM per UI-SPEC surface 8
- Added 5 install tests covering personal/team install, group/no-group welcome text, and idempotent re-install
- Rewrote `index.ts` to wire all Phase 2 commands: /give, /status, /convert, /help, plus install.add event and convert group selection dispatch

## Task Commits

Each task was committed atomically:

1. **Task 1: Install event handler — conversation reference storage and welcome DM** - `250eb49` (feat)
2. **Task 2: Wire all command handlers and install event into bot index.ts** - `2a0829e` (feat)

**Plan metadata:** _(see final commit below)_

_Note: Task 1 used TDD (RED → GREEN); Task 2 had a TypeScript auto-fix deviation_

## Files Created/Modified

- `apps/bot/src/notifications/onboarding.ts` — Install event handler: upserts UserConversation, sends welcome DM
- `apps/bot/src/notifications/__tests__/onboarding.test.ts` — Module export verification
- `apps/bot/src/commands/__tests__/install.test.ts` — 5 test cases for handleInstall
- `apps/bot/src/index.ts` — Fully wired bot: all Phase 2 commands + install handler + convert group dispatch

## Decisions Made

- `activity: any` in `handleInstall` — Teams SDK `conversationType` uses `Omit<string, "personal" | "groupChat">` branded type; `any` is consistent with existing `give.ts` pattern and avoids SDK type gymnastics
- `SendFn` cast in `index.ts` — SDK `send()` returns `Promise<SentActivity>` which is incompatible with command handlers' `void | Promise<void>` typing; cast at call-site is cleaner than changing all command signatures
- Welcome DM sent directly via `app.send(conversationId, ...)` — install event already provides conversationId, no need to look up from DB the way `sendDm` does

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript type incompatibilities in index.ts and onboarding.ts**
- **Found during:** Task 2 (Wire all command handlers)
- **Issue:** Teams SDK `conversationType` is a branded string type `Omit<string, "personal" | "groupChat">` not assignable to `string`; SDK `send()` returns `Promise<SentActivity>` not `Promise<void>` — 5 TypeScript errors
- **Fix:** Changed `handleInstall` activity param to `any` (consistent with `give.ts`); added local `SendFn` type and cast `send` in message handler
- **Files modified:** `apps/bot/src/notifications/onboarding.ts`, `apps/bot/src/index.ts`
- **Verification:** `tsc --noEmit` exits 0; all 68 tests pass
- **Committed in:** `2a0829e` (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 — TypeScript type incompatibility)
**Impact on plan:** Necessary for compilation; consistent with patterns already established in give.ts. No scope creep.

## Issues Encountered

None — TypeScript type errors were anticipated given SDK patterns and fixed inline per Rule 1.

## User Setup Required

None — no external service configuration required.

## Known Stubs

- `/praise` command in `index.ts` (line ~62): responds with `"Praise command coming in Phase 3!"` — intentional Phase 3 stub, tracked in plan frontmatter

## Next Phase Readiness

- Phase 2 is now fully functional: install handler, welcome DM, all four commands routed
- Bot compiles cleanly (`tsc --noEmit`), all 68 tests pass, services tests pass (28)
- Phase 3 (praise command, emoji reactions) can proceed; praise routing stub already in `index.ts`
- No blockers

## Self-Check: PASSED

All files verified present. Commits `250eb49` and `2a0829e` exist in git log.

---
*Phase: 02-core-bot-commands*
*Completed: 2026-04-01*
