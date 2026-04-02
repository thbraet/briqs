---
phase: 01-foundation
plan: 03
subsystem: infra
tags: [teams-sdk-v2, node-cron, scheduler, cron, typescript, vitest, turbo]

# Dependency graph
requires:
  - phase: 01-foundation/01-01
    provides: monorepo scaffold, @briqs/db package, Prisma schema with Group model
  - phase: 01-foundation/01-02
    provides: "@briqs/services with runDailyReset, economy ledger operations"
provides:
  - Teams SDK v2 App entry point (apps/bot/src/index.ts) with stub command routing
  - Per-group timezone-aware cron scheduler (scheduleGroupReset/removeGroupSchedule/initScheduler)
  - FOUND-01 import guard test preventing deprecated SDK imports across the codebase
  - Scheduler unit tests with dynamic job registration/deregistration coverage
  - Full turbo test suite passing (all packages: db, services, bot, api)
affects: [02-commands, 03-praise, bot-commands, scheduler-runtime]

# Tech tracking
tech-stack:
  added:
    - node-cron 4.2.1 (per-group IANA timezone cron scheduling)
    - "@microsoft/teams.apps 2.0.6 (Teams SDK v2 bot entry point)"
  patterns:
    - "Bot entry point: App instance from @microsoft/teams.apps, single 'message' handler dispatches all commands"
    - "Scheduler pattern: Map<groupId, ScheduledTask> for dynamic job registration/deregistration"
    - "Cron expression '0 0 * * *' with timezone: group.timezone for per-group midnight resets"
    - "initScheduler: exponential backoff retry (5 attempts, max 30s delay) for DB unavailability at startup"
    - "Test config pattern: include src/**/*.test.ts + exclude dist/** prevents compiled JS test files from polluting vitest"
    - "tsconfig exclude pattern: exclude test files from tsc --build to avoid Node16 moduleResolution extension errors"

key-files:
  created:
    - apps/bot/src/index.ts
    - apps/bot/src/scheduler/group-reset.ts
    - apps/bot/src/scheduler/index.ts
    - apps/bot/src/__tests__/imports.test.ts
    - apps/bot/src/__tests__/scheduler.test.ts
    - apps/bot/vitest.config.ts
    - apps/bot/.env.example
    - packages/api/vitest.config.ts
  modified:
    - apps/bot/tsconfig.json
    - packages/db/tsconfig.json
    - packages/db/vitest.config.ts
    - packages/services/src/ledger.ts
    - packages/services/tsconfig.json
    - packages/services/vitest.config.ts
    - turbo.json

key-decisions:
  - "node-cron v4 TaskOptions does not include 'scheduled' option; removed from scheduleGroupReset call (was in plan example)"
  - "node-cron v4 named import pattern: import cron, { type ScheduledTask } from 'node-cron' (not cron.ScheduledTask namespace)"
  - "tsconfig.json must exclude test files in all packages when using Node16 moduleResolution — tsc --build fails on relative imports without .js extensions in test files"
  - "vitest.config.ts must set include: ['src/**/*.{test,spec}...'] and exclude: ['dist/**'] to prevent compiled JS from dist/ being picked up as test files"
  - "turbo.json uses 'tasks' field not 'pipeline' in Turborepo 2.x"

patterns-established:
  - "Pattern: Each package vitest.config.ts explicitly scopes to src/ and excludes dist/ — enforced for db, services, bot"
  - "Pattern: Each package tsconfig.json excludes __tests__ and *.test.ts from tsc --build"

requirements-completed: [FOUND-01, ECON-07, MGRP-03]

# Metrics
duration: 8min
completed: 2026-03-31
---

# Phase 01 Plan 03: Bot Entry Point and Scheduler Summary

**Teams SDK v2 App entry point with stub command routing, per-group timezone cron scheduler using node-cron v4, and full Phase 1 test suite passing via turbo**

## Performance

- **Duration:** 8 min
- **Started:** 2026-03-31T16:55:26Z
- **Completed:** 2026-03-31T17:03:00Z
- **Tasks:** 3
- **Files modified:** 17

## Accomplishments

- Teams SDK v2 (`@microsoft/teams.apps`) App entry point with stub routing for `/give`, `/status`, `/help`, `/convert`, `/praise` per D-12/D-13 tone guidelines
- Per-group timezone-aware daily reset scheduler with dynamic `scheduleGroupReset`/`removeGroupSchedule` and `initScheduler` with exponential backoff retry
- FOUND-01 import guard test scanning all TS files and package.jsons for deprecated `botbuilder`/`teamsfx`/`botframework` imports
- Full `turbo run test` suite green (db: 3 tests, services: 28 tests, bot: 8 tests, api: 0 tests with passWithNoTests)

## Task Commits

1. **Task 1: Teams SDK v2 bot entry point** - `3e3db94` (feat)
2. **Task 2: Per-group timezone scheduler** - `c282049` (feat)
3. **Task 3: Full test suite verification + fixes** - `b0664b7` (fix)

## Files Created/Modified

- `apps/bot/src/index.ts` - Teams SDK v2 App with message handler and stub command routing
- `apps/bot/src/scheduler/group-reset.ts` - scheduleGroupReset/removeGroupSchedule/stopAllJobs with node-cron v4
- `apps/bot/src/scheduler/index.ts` - initScheduler with DB retry, re-exports scheduler functions
- `apps/bot/src/__tests__/imports.test.ts` - FOUND-01 guard: scans all TS/package.json for deprecated imports
- `apps/bot/src/__tests__/scheduler.test.ts` - 6 unit tests for scheduler job management (mocked node-cron)
- `apps/bot/vitest.config.ts` - Vitest config with src include/dist exclude
- `apps/bot/.env.example` - Required env vars for bot
- `apps/bot/tsconfig.json` - Excludes test files from tsc --build
- `packages/api/vitest.config.ts` - Vitest config with passWithNoTests for stub package
- `packages/db/tsconfig.json` - Excludes test files from tsc --build
- `packages/db/vitest.config.ts` - src include/dist exclude fix
- `packages/services/src/ledger.ts` - Fixed TS18046: explicit type assertions for catch variable
- `packages/services/tsconfig.json` - Excludes test files from tsc --build
- `packages/services/vitest.config.ts` - src include/dist exclude fix
- `turbo.json` - Renamed `pipeline` to `tasks` (Turborepo 2.x requirement)

## Decisions Made

- node-cron v4 `TaskOptions` does not include `scheduled` option (removed from scheduleGroupReset, tasks start immediately by default)
- node-cron v4 requires named import for type: `import cron, { type ScheduledTask } from 'node-cron'` — `cron.ScheduledTask` namespace doesn't exist
- All packages need `include`/`exclude` in vitest.config.ts to prevent compiled dist/ JS test files from being picked up (produced by prior tsc --build runs)
- TypeScript Node16 moduleResolution requires `.js` extensions on relative imports — test files must be excluded from `tsc --build` via tsconfig `exclude`
- Turborepo 2.x renamed `pipeline` to `tasks` in turbo.json

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed node-cron v4 type incompatibility in group-reset.ts**
- **Found during:** Task 3 (verification: `pnpm --filter @briqs/bot build`)
- **Issue:** Plan used `cron.ScheduledTask` namespace (doesn't exist in node-cron v4) and `scheduled: true` option (not in v4 `TaskOptions`)
- **Fix:** Changed to named import `import cron, { type ScheduledTask } from 'node-cron'`; removed `scheduled` option (tasks start immediately by default in v4)
- **Files modified:** apps/bot/src/scheduler/group-reset.ts
- **Verification:** `pnpm --filter @briqs/bot build` exits 0; all 8 bot tests still pass
- **Committed in:** b0664b7

**2. [Rule 1 - Bug] Fixed turbo.json deprecated `pipeline` field**
- **Found during:** Task 3 (running `npx turbo run test`)
- **Issue:** Turborepo 2.x renamed `pipeline` to `tasks`; turbo.json used old field causing parse error
- **Fix:** Renamed `pipeline` to `tasks` in turbo.json
- **Files modified:** turbo.json
- **Verification:** `npx turbo run test` runs without parse error
- **Committed in:** b0664b7

**3. [Rule 1 - Bug] Fixed vitest picking up compiled dist/ test files in all packages**
- **Found during:** Task 3 (first turbo test run after fixing turbo.json)
- **Issue:** tsc --build had previously compiled test files to dist/; vitest 4.x default glob picks up `dist/__tests__/*.test.js`; these fail because vitest can't be imported via CommonJS require()
- **Fix:** Added `include: ['src/**/*.{test,spec}.{ts,tsx}']` and `exclude: ['dist/**']` to vitest.config.ts in db, services, and bot packages; added tsconfig exclude for test files
- **Files modified:** packages/db/vitest.config.ts, packages/db/tsconfig.json, packages/services/vitest.config.ts, packages/services/tsconfig.json, apps/bot/vitest.config.ts, apps/bot/tsconfig.json
- **Verification:** All packages' test suites pass; no dist/ files picked up
- **Committed in:** b0664b7

**4. [Rule 1 - Bug] Fixed TS18046 unknown catch variable in packages/services/ledger.ts**
- **Found during:** Task 3 (running `pnpm --filter @briqs/services build`)
- **Issue:** TypeScript 6 strict mode treats catch `e` as `unknown`; `e.code` access after `instanceof Prisma.PrismaClientKnownRequestError` required explicit cast
- **Fix:** Added `e: unknown` annotation and `(e as Prisma.PrismaClientKnownRequestError).code` casts at all 4 catch sites
- **Files modified:** packages/services/src/ledger.ts
- **Verification:** `pnpm --filter @briqs/services build` exits 0
- **Committed in:** b0664b7

**5. [Rule 1 - Bug] Fixed @briqs/api vitest failing with no test files**
- **Found during:** Task 3 (turbo run test)
- **Issue:** `@briqs/api` is a stub package with no tests; `vitest run` exits 1 when no test files found
- **Fix:** Added vitest.config.ts with `passWithNoTests: true`
- **Files modified:** packages/api/vitest.config.ts (created)
- **Verification:** `pnpm --filter @briqs/api test` exits 0
- **Committed in:** b0664b7

---

**Total deviations:** 5 auto-fixed (all Rule 1 bugs)
**Impact on plan:** All fixes necessary for build correctness. Core plan deliverables (bot entry point, scheduler) are exactly as specified. Bugs were in config/tooling not in application logic.

## Issues Encountered

- node-cron v4 API changed from v3: no `scheduled` option, no `cron.ScheduledTask` namespace — had to consult type definitions to understand correct API
- Turborepo 2.x breaking change (pipeline → tasks) was not yet reflected in the monorepo config from plan 01
- Pre-existing pattern of not excluding test files from tsc --build cascaded across all packages once turbo's build-before-test dependency was exercised

## User Setup Required

None - no external service configuration required for this plan. Bot requires Azure Bot Service registration before it can connect to Teams (handled in Phase 2 deployment setup).

## Known Stubs

The following command handlers are intentional stubs — wired for routing but return placeholder messages:

- `apps/bot/src/index.ts:15` — `/give` handler returns "Give command coming in Phase 2!"
- `apps/bot/src/index.ts:21` — `/status` handler returns "Status command coming in Phase 2!"
- `apps/bot/src/index.ts:27` — `/help` handler returns "Help command coming in Phase 2!"
- `apps/bot/src/index.ts:33` — `/convert` handler returns "Convert command coming in Phase 2!"
- `apps/bot/src/index.ts:39` — `/praise` handler returns "Praise command coming in Phase 3!"

These stubs are intentional and documented: Phase 2 (Core Bot Commands) will replace them with real handlers. The routing structure is the deliverable for this phase.

## Next Phase Readiness

Phase 1 foundation is complete:
- All 5 success criteria verified (FOUND-01 through ECON-07)
- Full test suite green via `turbo run test`
- Bot server entry point ready for Phase 2 command handlers
- Scheduler operational for Phase 2 group creation flows
- No blockers for Phase 2

---
*Phase: 01-foundation*
*Completed: 2026-03-31*

## Self-Check: PASSED

All required files exist and all task commits are confirmed in git history.

| Check | Status |
|-------|--------|
| apps/bot/src/index.ts | FOUND |
| apps/bot/src/scheduler/group-reset.ts | FOUND |
| apps/bot/src/scheduler/index.ts | FOUND |
| apps/bot/src/__tests__/imports.test.ts | FOUND |
| apps/bot/src/__tests__/scheduler.test.ts | FOUND |
| .planning/phases/01-foundation/01-03-SUMMARY.md | FOUND |
| Commit 3e3db94 (Task 1) | FOUND |
| Commit c282049 (Task 2) | FOUND |
| Commit b0664b7 (Task 3) | FOUND |
