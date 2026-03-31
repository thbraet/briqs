---
phase: 01-foundation
plan: 02
subsystem: database
tags: [prisma, postgresql, vitest, tdd, ledger, economy, typescript]

requires:
  - phase: 01-01
    provides: "Prisma 7 schema with LedgerEntry model, @briqs/db package with PrismaClient singleton and test helpers"

provides:
  - Ledger write operations: recordGive (atomic debit+credit pair with balance check), recordAllocation, recordExpiry, recordConversion
  - Balance queries: getGiveableBalance, getReceivedBalance, getBalance (SUM-based, no mutable balance column)
  - Daily reset orchestration: runDailyReset (expire then allocate, idempotent)
  - Economy invariant check: checkEconomyInvariant (supply conservation + convert neutrality)
  - Full @briqs/services public API via index.ts
  - 31 passing tests (28 services + 3 db)

affects:
  - 01-03 (bot commands will call recordGive, getBalance, runDailyReset from @briqs/services)
  - all phases (economy service layer is the core business logic layer)

tech-stack:
  added:
    - "vitest 4.1.2 configured for @briqs/services (fileParallelism: false for shared test DB)"
    - "vitest 4.1.2 configured for @briqs/db (connection test)"
  patterns:
    - "SUM-based balance computation: all balance queries aggregate ledger entries, no mutable balance field"
    - "Allocation entries use recipientId=userId for giveable credit; give credit entries also use recipientId=recipient but amount>0 filter distinguishes them"
    - "Give debit entries carry recipientId as metadata — must filter amount<0 to exclude credits in giveable computation"
    - "Idempotency via P2002 catch: all ledger writes are wrapped in try/catch for UniqueConstraintViolation"
    - "Interactive transactions for balance-check-then-write: recordGive and recordConversion use $transaction with Serializable isolation"
    - "Economy invariant: totalAllocated + totalConvertIn = totalGiven + totalExpired + remainingGiveable"
    - "fileParallelism: false in vitest config when multiple test files share a single PostgreSQL database"

key-files:
  created:
    - packages/services/src/types.ts
    - packages/services/src/ledger.ts
    - packages/services/src/economy.ts
    - packages/services/src/__tests__/ledger.test.ts
    - packages/services/src/__tests__/economy.test.ts
    - packages/services/src/__tests__/economy-invariant.test.ts
    - packages/services/vitest.config.ts
    - packages/db/vitest.config.ts
    - packages/db/src/__tests__/connection.test.ts
  modified:
    - packages/services/src/index.ts (populated from stub)
    - packages/db/package.json (added test-helpers export path)
    - packages/db/src/index.ts (added Prisma namespace export)
    - packages/db/src/ledger.ts (bug fixes during TDD)

key-decisions:
  - "Economy invariant formula includes convert_in on left side: totalAllocated + totalConvertIn = totalGiven + totalExpired + remaining. Conversion moves received to giveable without increasing allocation."
  - "Allocation entries credit the recipient: recipientId=userId, actorId=system. Giveable balance query must use recipientId filter for allocation type."
  - "Give entries carry recipientId on BOTH debit and credit halves for audit traceability. Balance queries must filter amount<0 for debits and amount>0 for credits to avoid cancellation."
  - "Economy invariant test moved from @briqs/db to @briqs/services to avoid circular dependency (db→services→db)"
  - "vitest fileParallelism: false — multiple test files sharing one PostgreSQL database would collide during parallel beforeEach/afterAll cleanups"

patterns-established:
  - "Pattern: Giveable balance = SUM(allocation WHERE recipientId=userId) + SUM(give WHERE actorId=userId AND amount<0) + SUM(expiry WHERE actorId=userId) + SUM(convert_in WHERE actorId=userId)"
  - "Pattern: Received balance = SUM(give WHERE recipientId=userId AND amount>0) + SUM(praise WHERE recipientId=userId AND amount>0) + SUM(convert_out WHERE actorId=userId)"
  - "Pattern: Never mix giveable and received entry types in the same aggregate query (Pitfall 6)"
  - "Pattern: recordGive creates two entries — debit (actorId=sender, amount=-N) and credit (actorId=sender, recipientId=recipient, amount=+N)"
  - "Pattern: System operations (allocation, expiry) use actorId='system'; a 'system' user row must exist in the users table"

requirements-completed:
  - ECON-01
  - ECON-02
  - ECON-03
  - ECON-04
  - ECON-06
  - FOUND-02
  - FOUND-03
  - FOUND-04

duration: 12min
completed: 2026-03-31
---

# Phase 01 Plan 02: Economy Service Layer Summary

**SUM-based ledger service with TDD: recordGive/Allocation/Expiry/Conversion + balance queries + economy invariant (31 tests, all passing)**

## Performance

- **Duration:** 12 min
- **Started:** 2026-03-31T16:39:57Z
- **Completed:** 2026-03-31T16:52:13Z
- **Tasks:** 2
- **Files created:** 9, modified: 4

## Accomplishments

- Full ledger write layer with idempotency protection (P2002 catch) and interactive transactions for balance-guarded operations
- Balance queries correctly separate giveable from received — expiry never touches received balance (ECON-04)
- Economy invariant verified to hold across complex multi-group, multi-user, multi-day scenarios including mid-day joins
- Daily reset is idempotent: running twice for same date produces no duplicate entries
- 28 tests in @briqs/services + 3 tests in @briqs/db = 31 total, all passing

## Task Commits

1. **Task 1: TDD ledger operations** - `9decc0c` (feat)
2. **Task 2: TDD economy operations** - `4fa4147` (feat)

## Files Created/Modified

- `packages/services/src/types.ts` - GiveData, ConversionData, BalanceResult type definitions
- `packages/services/src/ledger.ts` - recordGive, recordAllocation, recordExpiry, recordConversion with P2002/Serializable transaction patterns
- `packages/services/src/economy.ts` - getGiveableBalance, getReceivedBalance, getBalance, runDailyReset, checkEconomyInvariant
- `packages/services/src/index.ts` - Re-exports all public functions from ledger and economy
- `packages/services/src/__tests__/ledger.test.ts` - 11 tests: give, allocation, expiry, conversion with idempotency
- `packages/services/src/__tests__/economy.test.ts` - 15 tests: balance queries, daily reset, multi-group isolation, invariant
- `packages/services/src/__tests__/economy-invariant.test.ts` - 2 integration tests: complex multi-group scenario + mid-day join (FOUND-04)
- `packages/services/vitest.config.ts` - Vitest config with DATABASE_URL and fileParallelism: false
- `packages/db/vitest.config.ts` - Vitest config for db package
- `packages/db/src/__tests__/connection.test.ts` - 3 smoke tests for db connectivity
- `packages/db/package.json` - Added test-helpers export path
- `packages/db/src/index.ts` - Added Prisma namespace export (for P2002/TransactionIsolationLevel)

## Decisions Made

- Economy invariant formula corrected to include convert_in: `totalAllocated + totalConvertIn = totalGiven + totalExpired + remainingGiveable`. Conversion moves received to giveable without new allocation, so the left side must include convert_in.
- Allocation entries use `recipientId=userId, actorId=system` for recipient credit. Giveable balance queries use `recipientId` filter for allocation type (not `actorId`).
- Give entries carry `recipientId` on both debit and credit halves for audit traceability. Balance queries add `amount<0` / `amount>0` filters to distinguish which side to count.
- Economy invariant test placed in `@briqs/services` (not `@briqs/db`) to avoid circular dependency (`packages/db → packages/services → packages/db`).
- `fileParallelism: false` added to services vitest config — concurrent test files sharing one PostgreSQL test database caused intermittent FK violations during parallel `cleanDatabase` / test setup.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added test-helpers export to @briqs/db package.json**
- **Found during:** Task 1 (RED phase)
- **Issue:** `@briqs/db/test-helpers` import path was not in the package.json `exports` field, causing Vite resolution error: "not exported under the conditions"
- **Fix:** Added `"./test-helpers": "./src/test-helpers.ts"` to exports in `packages/db/package.json`
- **Files modified:** `packages/db/package.json`
- **Verification:** Test imports resolve correctly
- **Committed in:** `9decc0c` (Task 1 commit)

**2. [Rule 1 - Bug] Prisma namespace not exported from @briqs/db**
- **Found during:** Task 1 (GREEN phase)
- **Issue:** `ledger.ts` imports `Prisma` for `PrismaClientKnownRequestError` and `TransactionIsolationLevel`, but `@briqs/db` only exported `PrismaClient` (not `Prisma` namespace)
- **Fix:** Added `Prisma` to named exports in `packages/db/src/index.ts`
- **Files modified:** `packages/db/src/index.ts`
- **Verification:** TypeScript resolves without errors, P2002 catch works correctly
- **Committed in:** `9decc0c` (Task 1 commit)

**3. [Rule 1 - Bug] Giveable balance computation incorrectly used actorId for allocation lookup**
- **Found during:** Task 1 (GREEN phase — Tests 1, 2, 4 failing with INSUFFICIENT_BALANCE)
- **Issue:** Allocation entries use `actorId='system'` and `recipientId=userId`, but `computeGiveableBalance` queried `actorId=userId` which excluded allocation credits entirely
- **Fix:** Split the giveable balance query into: (a) allocation WHERE recipientId=userId, (b) give WHERE actorId=userId AND amount<0, (c) expiry/convert_in WHERE actorId=userId
- **Files modified:** `packages/services/src/ledger.ts`
- **Verification:** All 11 ledger tests pass
- **Committed in:** `9decc0c` (Task 1 commit)

**4. [Rule 1 - Bug] Give credit entries double-cancel in balance query**
- **Found during:** Task 2 (GREEN phase — Tests 14, 15 failing)
- **Issue:** `recordGive` stores both debit and credit entries with `recipientId=USER_B`. The received balance query `WHERE recipientId=userId AND type=give` included both the debit (-N) and credit (+N), netting to 0.
- **Fix:** Added `amount: { gt: 0 }` filter to the credit aggregation in `computeReceivedBalance`
- **Files modified:** `packages/services/src/ledger.ts`
- **Verification:** Received balance correctly shows positive amounts after give operations
- **Committed in:** `4fa4147` (Task 2 commit)

**5. [Rule 3 - Blocking] Moved economy-invariant.test.ts from @briqs/db to @briqs/services**
- **Found during:** Task 2 (when adding @briqs/services as dev dep to @briqs/db)
- **Issue:** Adding `@briqs/services` as a dev dep to `@briqs/db` created a circular workspace dependency (db→services→db), which pnpm warned about
- **Fix:** Removed the dependency; moved `economy-invariant.test.ts` to `packages/services/src/__tests__/` with updated imports
- **Files modified:** `packages/db/package.json` (dep removed), `packages/services/src/__tests__/economy-invariant.test.ts` (new location)
- **Verification:** No circular dep warning from pnpm; invariant tests still pass
- **Committed in:** `4fa4147` (Task 2 commit)

**6. [Rule 1 - Bug] Test parallelism caused FK constraint violations**
- **Found during:** Task 2 (economy tests running concurrently with ledger tests)
- **Issue:** Vitest ran both `ledger.test.ts` and `economy.test.ts` in parallel worker threads. Each had `beforeEach: cleanDatabase()` which ran concurrent DELETE operations on the same tables, causing FK constraint errors.
- **Fix:** Added `fileParallelism: false` to `packages/services/vitest.config.ts`
- **Files modified:** `packages/services/vitest.config.ts`
- **Verification:** All 28 tests run serially, no FK errors
- **Committed in:** `4fa4147` (Task 2 commit)

---

**Total deviations:** 6 auto-fixed (Rule 1 - Bug ×5, Rule 3 - Blocking ×1)
**Impact on plan:** All auto-fixes were correctness issues discovered during TDD — the RED→GREEN cycle exposed incorrect assumptions in the balance computation design. The core invariant formula also needed an adjustment (convert_in on left side) which the tests caught. No scope creep.

## Issues Encountered

- The plan's query pattern for giveable balance did not account for the fact that allocation entries credit via `recipientId` (not `actorId`). The TDD approach caught this immediately when Tests 1-4 all failed with INSUFFICIENT_BALANCE.
- The plan's invariant formula `totalAllocated = totalGiven + totalExpired + remaining` is mathematically incorrect when conversions exist. The correct formula adds `totalConvertIn` to the left side since conversions expand giveable supply from the received pool.

## Known Stubs

None — all functions are fully implemented and tested.

## Next Phase Readiness

- `@briqs/services` is ready for import by `apps/bot` — all economy operations available via `import from '@briqs/services'`
- Plan 03 (bot scaffold) can call `recordGive`, `getBalance`, `runDailyReset` directly
- System user row (`id: 'system'`) must exist in the database before allocation/expiry runs — this should be part of the seed or onboarding flow. Plan 03 should seed this row.
- `fileParallelism: false` is a test performance trade-off — acceptable for current test count (28 tests in ~1.4s)

---
*Phase: 01-foundation*
*Completed: 2026-03-31*

## Self-Check: PASSED

- All 11 key files exist on disk
- Both task commits found: 9decc0c (Task 1), 4fa4147 (Task 2)
- SUMMARY.md created at .planning/phases/01-foundation/01-02-SUMMARY.md
- 31 tests passing: 28 services + 3 db
