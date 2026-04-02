---
phase: 03-public-appreciation
plan: 02
subsystem: bot
tags: [teams, adaptive-card, praise, emoji-reaction, briqs]

# Dependency graph
requires:
  - phase: 03-public-appreciation-01
    provides: recordPraiseGive, recordReactionBriq, parsePraiseCommand, sendDm, PraiseMessage schema
provides:
  - handlePraise command handler with Adaptive Card posting and all edge case guards
  - handlePraiseReaction reaction handler with window/duplicate/self-reaction guards
affects: [03-03-praise-settlement, 03-04-bot-wiring, 03-public-appreciation]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Adaptive Card built with @microsoft/teams.cards builder (AdaptiveCard, ColumnSet, Column, TextBlock)"
    - "MessageActivity.addCard('adaptive', card) to post card to channel via app.send(conversationId, activity)"
    - "TDD red/green pattern: failing tests committed first, then implementation"
    - "Constructor-based vi.fn mocks required for 'new SomeClass()' patterns in vitest"

key-files:
  created:
    - apps/bot/src/commands/praise.ts
    - apps/bot/src/commands/__tests__/praise.test.ts
  modified: []

key-decisions:
  - "addCard type key is 'adaptive' (not 'adaptiveCard') — matches CardAttachmentTypes in @microsoft/teams.api"
  - "vitest mocks for new-able classes require constructor functions, not arrow functions — vi.fn().mockImplementation(function(){...})"
  - "Adaptive Card version set to '1.5' via card.version after construction (withVersion method not needed)"

patterns-established:
  - "TDD vitest mock pattern for constructable classes: use function(){} inside mockImplementation, not arrow functions"
  - "Guard order in praise handler: DM → syntax → mention → shared-group → balance → record → post → store → seed → reply"
  - "Silent ignore pattern in reaction handler: all guards return early without any send/DM"

requirements-completed: [PRSE-01, PRSE-02, PRSE-03, PRSE-04, PRSE-05, PRSE-06, PRSE-07, PRSE-08, EMJI-02, EMJI-03]

# Metrics
duration: 2min
completed: 2026-04-01
---

# Phase 3 Plan 02: /praise Command Handler and Emoji Reaction Handler Summary

**Static Adaptive Card praise command with emoji-reaction briq distribution — all 10 edge cases handled (DM rejection, syntax guard, balance check, window guard, self-reaction, duplicate, exhausted reactor), 22 tests passing**

## Performance

- **Duration:** 2 min
- **Started:** 2026-04-01T16:39:58Z
- **Completed:** 2026-04-01T16:42:51Z
- **Tasks:** 1 (TDD: RED + GREEN)
- **Files modified:** 2

## Accomplishments

- `handlePraise` implemented: DM guard, syntax check, mention resolution, shared-group lookup, balance check, `recordPraiseGive`, Adaptive Card build with `@microsoft/teams.cards`, card post to channel, `PraiseMessage` record creation with correct `teamsMessageId` and `windowClosesAt`, `summaryChannelConversationId` seed, initiator confirmation reply
- `handlePraiseReaction` implemented: required field guards, PraiseMessage lookup, window guard (D-06), self-reaction guard (Pitfall 4), `recordReactionBriq` dispatch, duplicate silent ignore (D-08), exhausted reactor private DM (D-09), successful reaction silent (PRSE-06)
- 22 tests covering all requirement paths — 117 total bot tests passing

## Task Commits

1. **Task 1 RED: /praise tests** — `1ece40f` (test)
2. **Task 1 GREEN: /praise implementation + test fix** — `0234ba9` (feat)

## Files Created/Modified

- `apps/bot/src/commands/praise.ts` — `handlePraise` and `handlePraiseReaction` exported functions
- `apps/bot/src/commands/__tests__/praise.test.ts` — 22 tests for both handlers

## Decisions Made

- `addCard('adaptive', card)` — the type key in `CardAttachmentTypes` is `'adaptive'` not `'adaptiveCard'`; confirmed from SDK type definitions
- vitest mocks for `new`-able SDK classes require `function(){}` inside `mockImplementation`, not arrow functions (arrow functions throw "is not a constructor")
- Card `version` set via `card.version = '1.5'` after construction; `withVersion()` chaining also available but direct assignment used to match plan spec

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed vitest mock constructors in test file**
- **Found during:** Task 1 GREEN (running tests after implementation)
- **Issue:** The `@microsoft/teams.cards` mock used arrow functions for `AdaptiveCard`, `TextBlock`, `ColumnSet`, `Column`. Vitest arrow functions cannot be used with `new`, causing "is not a constructor" TypeError in 6 tests
- **Fix:** Changed all four mock implementations from arrow functions to `function(){}` syntax inside `vi.fn().mockImplementation()`
- **Files modified:** `apps/bot/src/commands/__tests__/praise.test.ts`
- **Verification:** All 22 tests pass after fix
- **Committed in:** `0234ba9` (Task 1 GREEN commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 — bug in test mock construction)
**Impact on plan:** Fix necessary for test infrastructure correctness; no logic or behavior change.

## Issues Encountered

None beyond the mock constructor issue documented above.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- `handlePraise` and `handlePraiseReaction` are ready to be wired into `apps/bot/src/index.ts` (Plan 04)
- `handlePraiseReaction` expects to be called from a `messageReaction` activity handler
- Settlement scheduler (Plan 03) can proceed independently — it reads `PraiseMessage` records that this handler creates

---
*Phase: 03-public-appreciation*
*Completed: 2026-04-01*
