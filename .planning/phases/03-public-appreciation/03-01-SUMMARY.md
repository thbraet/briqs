---
phase: 03-public-appreciation
plan: 01
subsystem: database
tags: [prisma, postgresql, migrations, typescript, vitest, parser, ledger]

# Dependency graph
requires:
  - phase: 02-core-bot-commands
    provides: LedgerEntry schema, recordGive pattern, computeGiveableBalance logic, Serializable transaction pattern

provides:
  - PraiseMessage, PraiseReaction, SummaryLog Prisma models (migrated to DB)
  - Group model Phase 3 fields: customEmoji, summaryTime, minSummaryThreshold, summaryChannelConversationId, praiseWindowMinutes
  - parsePraiseCommand: validates /praise @recipient for <reason> syntax
  - recordPraiseGive: atomic praise give with INSUFFICIENT_BALANCE guard and idempotency
  - recordReactionBriq: reaction briq with duplicate guard, no-balance credited:false path, and Serializable transaction
  - PraiseGiveData, ReactionBriqData, ReactionResult types
  - computeGiveableBalance exported from ledger.ts for reuse

affects: [03-02, 03-03, 03-04, praise-command-handler, reaction-event-handler, summary-scheduler]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Praise parser follows give-parser.ts pattern: regex + null return for invalid input; 'for' + non-empty reason required"
    - "recordReactionBriq uses optimistic PraiseReaction.create + update-to-false pattern (creates reaction before balance check)"
    - "computeGiveableBalance exported from ledger.ts — shared by recordGive, recordExpiry, recordPraiseGive, recordReactionBriq"

key-files:
  created:
    - packages/db/prisma/migrations/20260401163320_phase3_praise_tables/migration.sql
    - apps/bot/src/parsing/praise-parser.ts
    - apps/bot/src/parsing/__tests__/praise-parser.test.ts
    - packages/services/src/praise.ts
    - packages/services/src/__tests__/praise.test.ts
  modified:
    - packages/db/prisma/schema.prisma
    - packages/db/src/test-helpers.ts
    - packages/services/src/types.ts
    - packages/services/src/index.ts
    - packages/services/src/ledger.ts

key-decisions:
  - "computeGiveableBalance exported from ledger.ts (not duplicated) — DRY; praise.ts imports it directly"
  - "Praise parser requires 'for' + non-empty reason per UI-SPEC; returns null if missing — guard is in parser, not command handler"
  - "recordReactionBriq creates PraiseReaction optimistically then checks balance — ensures reaction is always recorded even when no briq is credited"
  - "cleanDatabase test helper updated to delete praise_reactions, praise_messages, summary_logs before groups (FK constraint order)"

patterns-established:
  - "Praise idempotency key format: {activityId}:praise:{userId}:debit|credit"
  - "Reaction idempotency key format: {praiseId}:reaction:{reactorId}:debit|credit"

requirements-completed: [PRSE-01, PRSE-03, PRSE-04, PRSE-05, EMJI-01, EMJI-03]

# Metrics
duration: 4min
completed: 2026-04-01
---

# Phase 03 Plan 01: Schema Migration and Praise Parser Summary

**PraiseMessage/PraiseReaction/SummaryLog schema migrated with Prisma, praise command parser, and atomic praise/reaction service functions using Serializable transactions and idempotency keys**

## Performance

- **Duration:** 4 min
- **Started:** 2026-04-01T16:32:03Z
- **Completed:** 2026-04-01T16:36:00Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- Prisma migration adding PraiseMessage, PraiseReaction, SummaryLog tables and 5 Phase 3 Group fields
- parsePraiseCommand parser enforcing "for + non-empty reason" requirement from UI-SPEC
- recordPraiseGive and recordReactionBriq service functions with Serializable transactions, idempotency keys, and proper error paths
- 16 new tests (8 parser, 8 service) all green; all 36 existing service tests continue to pass

## Task Commits

Each task was committed atomically:

1. **Task 1: Schema migration and praise parser** - `dc29797` (feat)
2. **Task 2: Praise service functions** - `7215ccc` (feat)

**Plan metadata:** (this commit)

_Note: TDD tasks — tests written first (RED), then implementation (GREEN)_

## Files Created/Modified

- `packages/db/prisma/schema.prisma` - Added PraiseMessage, PraiseReaction, SummaryLog models; Phase 3 Group fields
- `packages/db/prisma/migrations/20260401163320_phase3_praise_tables/migration.sql` - Prisma migration file
- `packages/db/src/test-helpers.ts` - cleanDatabase updated to delete Phase 3 tables in correct FK order
- `apps/bot/src/parsing/praise-parser.ts` - parsePraiseCommand requiring "for + reason"
- `apps/bot/src/parsing/__tests__/praise-parser.test.ts` - 8 parser tests
- `packages/services/src/praise.ts` - recordPraiseGive and recordReactionBriq
- `packages/services/src/__tests__/praise.test.ts` - 8 service integration tests
- `packages/services/src/types.ts` - PraiseGiveData, ReactionBriqData, ReactionResult types
- `packages/services/src/index.ts` - Re-exports for praise functions and types
- `packages/services/src/ledger.ts` - computeGiveableBalance exported (was private)

## Decisions Made

- Exported `computeGiveableBalance` from `ledger.ts` instead of duplicating it in `praise.ts` — keeps balance computation logic in one place
- Praise parser returns `null` for missing "for" or empty reason, matching UI-SPEC copy that explicitly requires both
- `recordReactionBriq` creates the `PraiseReaction` record optimistically (credited: true), then checks balance and updates to credited: false if insufficient — ensures the reaction is always recorded regardless of balance

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Updated cleanDatabase to include Phase 3 tables**
- **Found during:** Task 2 (praise service tests)
- **Issue:** `cleanDatabase` in test-helpers.ts tried to delete groups before deleting praiseMessages/praiseReactions, violating FK constraints; all tests in all 4 service test files failed
- **Fix:** Added `praiseReaction.deleteMany()`, `praiseMessage.deleteMany()`, `summaryLog.deleteMany()` before group deletion in the transaction
- **Files modified:** `packages/db/src/test-helpers.ts`
- **Verification:** All 36 service tests pass after fix
- **Committed in:** `7215ccc` (Task 2 commit)

**2. [Rule 2 - Missing Critical] Export computeGiveableBalance from ledger.ts**
- **Found during:** Task 2 (praise service design)
- **Issue:** `computeGiveableBalance` was a private function; praise.ts needed it; duplicating would create drift risk
- **Fix:** Added `export` keyword to `computeGiveableBalance` in ledger.ts; praise.ts imports it
- **Files modified:** `packages/services/src/ledger.ts`
- **Verification:** All existing ledger tests still pass; praise service tests use the same function
- **Committed in:** `7215ccc` (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 missing critical)
**Impact on plan:** Both auto-fixes necessary for correctness. No scope creep.

## Issues Encountered

- Prisma migration required `DATABASE_URL` env var — loaded from `packages/db/prisma/.env` via shell export (consistent with Phase 02 decision in STATE.md)
- Generated Prisma client needed regeneration (`npx prisma generate`) after schema change before service tests could access new models

## Known Stubs

None — all models and functions are fully implemented with real data.

## Next Phase Readiness

- PraiseMessage, PraiseReaction, SummaryLog tables exist in DB with correct constraints
- recordPraiseGive and recordReactionBriq are ready for use by Phase 03 Plan 02 (praise command handler)
- parsePraiseCommand ready for use in bot command registration
- No blockers for Plans 02-04

---
*Phase: 03-public-appreciation*
*Completed: 2026-04-01*
