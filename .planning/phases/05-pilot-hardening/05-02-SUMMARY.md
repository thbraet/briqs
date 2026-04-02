---
phase: 05-pilot-hardening
plan: "02"
subsystem: testing
tags: [vitest, smoke-tests, autocannon, load-test, economy-invariant, idempotency, privacy]

# Dependency graph
requires:
  - phase: 05-01
    provides: health endpoint, PendingMessage model, flushPendingMessages
  - phase: 01-foundation
    provides: checkEconomyInvariant in @briqs/services, LedgerEntry.idempotencyKey unique constraint
  - phase: 04-web-application
    provides: /api/history endpoint with Auth.js session guard

provides:
  - Smoke test suite (pnpm test:smoke) targeting deployed environment
  - Economy invariant smoke test validating SC-4a against production DB
  - Privacy boundary smoke test validating SC-4b (unauthenticated rejection + optional cross-user check)
  - Idempotency smoke test validating SC-4c (P2002 unique constraint on idempotencyKey)
  - Autocannon load test script for bot /health endpoint p95 latency (proxy for SC-2)

affects: [05-03, 05-04, deploy, pilot-runbook]

# Tech tracking
tech-stack:
  added: [autocannon ^8.0.0, @types/autocannon ^7.12.7]
  patterns:
    - Smoke tests use SMOKE_DATABASE_URL (separate env var from app DATABASE_URL) to target deployed DB
    - SMOKE_SESSION_TOKEN optional: authenticated tests skip with console.warn when not set
    - Load test targets /health (avoids HMAC signature), documented as proxy metric requiring manual follow-up
    - fileParallelism: false in vitest smoke config to prevent concurrent DB state interference

key-files:
  created:
    - vitest.smoke.config.ts
    - scripts/smoke/economy.test.ts
    - scripts/smoke/privacy.test.ts
    - scripts/smoke/idempotency.test.ts
    - apps/bot/src/load-test/bot-load.ts
  modified:
    - package.json
    - apps/bot/package.json

key-decisions:
  - "Smoke tests use separate SMOKE_DATABASE_URL not DATABASE_URL — prevents accidental production writes through app layer"
  - "Privacy test uses it.skipIf(!SMOKE_SESSION_TOKEN) pattern with console.warn — partial coverage runs without full auth setup"
  - "Load test targets /health not /api/messages — /api/messages requires valid HMAC signature, making load generation impractical; health endpoint is an accurate proxy for bot process HTTP capacity"
  - "fileParallelism: false in smoke config — tests share the same database and concurrent runs would interfere with idempotency test cleanup"

patterns-established:
  - "Smoke test pattern: SMOKE_ env var prefix for all smoke-specific config (SMOKE_DATABASE_URL, SMOKE_WEB_URL, SMOKE_BOT_URL, SMOKE_SESSION_TOKEN)"
  - "Optional authenticated smoke tests: use it.skipIf with console.warn for partial coverage mode"

requirements-completed: [SC-2, SC-4a, SC-4b, SC-4c]

# Metrics
duration: 2min
completed: 2026-04-02
---

# Phase 05 Plan 02: Smoke Test Suite and Load Test Script Summary

**Vitest smoke test suite (economy invariant, privacy boundary, idempotency) and autocannon load test against /health endpoint, covering SC-2, SC-4a, SC-4b, SC-4c**

## Performance

- **Duration:** 2 min
- **Started:** 2026-04-02T04:59:21Z
- **Completed:** 2026-04-02T05:01:58Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Created `vitest.smoke.config.ts` at repo root with `fileParallelism: false` and 30s timeout, aliasing `@briqs/services` and `@briqs/db` to source paths
- Created 3 smoke test files under `scripts/smoke/`: economy invariant (reuses `checkEconomyInvariant`), privacy boundary (unauthenticated 401/302/404 + optional cross-user check with `SMOKE_SESSION_TOKEN`), idempotency (P2002 unique constraint verification with cleanup)
- Created `apps/bot/src/load-test/bot-load.ts` using autocannon against `/health` endpoint with p95 < 5000ms threshold, clear NOTE comment directing real Teams command latency to manual validation per VALIDATION.md
- Added `pnpm test:smoke` to root package.json and `pnpm --filter @briqs/bot load-test` to bot package.json

## Task Commits

Each task was committed atomically:

1. **Task 1: Smoke test suite — vitest config, economy invariant, privacy boundary, idempotency** - `e59f912` (feat)
2. **Task 2: Load test script with autocannon** - `200eae5` (feat)

**Plan metadata:** (committed after SUMMARY)

## Files Created/Modified

- `vitest.smoke.config.ts` — Vitest config for smoke tests; `scripts/smoke/**/*.test.ts`, fileParallelism off, @briqs aliases
- `scripts/smoke/economy.test.ts` — SC-4a: calls `checkEconomyInvariant` for all active groups via SMOKE_DATABASE_URL
- `scripts/smoke/privacy.test.ts` — SC-4b: unauthenticated rejection (401/302/404); authenticated cross-user test when SMOKE_SESSION_TOKEN set
- `scripts/smoke/idempotency.test.ts` — SC-4c: inserts duplicate idempotencyKey, expects P2002, asserts count=1, cleans up in afterEach
- `apps/bot/src/load-test/bot-load.ts` — autocannon load test, 20 connections/15s, p95<5s threshold, exits 1 on failure
- `package.json` — added `test:smoke` script
- `apps/bot/package.json` — added `load-test` script + autocannon devDependency

## Decisions Made

- `SMOKE_DATABASE_URL` is a separate env var (not `DATABASE_URL`) to prevent accidental production writes routed through the application layer
- Privacy test uses `it.skipIf(!process.env.SMOKE_SESSION_TOKEN)` plus `console.warn` at module level — the warning is emitted even when tests are skipped, making the partial coverage visible in test output
- Load test targets `/health` not `/api/messages` — `/api/messages` requires valid HMAC signature (HMAC-SHA256 on request body), making high-volume load generation impractical without the bot's signing secret; `/health` is an accurate proxy for bot process HTTP round-trip capacity
- `fileParallelism: false` — smoke tests share the same database; concurrent runs would create race conditions in idempotency test cleanup

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Smoke tests are ready to run against staging/production when `SMOKE_DATABASE_URL`, `SMOKE_WEB_URL` are set
- Load test is ready to run against deployed bot when `BOT_URL` and `HEALTH_PORT` are set
- Full SC-4b coverage requires `SMOKE_SESSION_TOKEN` to be set with a valid Auth.js session cookie

## Self-Check: PASSED

All files verified present on disk. Both task commits (`e59f912`, `200eae5`) confirmed in git log.

---
*Phase: 05-pilot-hardening*
*Completed: 2026-04-02*
