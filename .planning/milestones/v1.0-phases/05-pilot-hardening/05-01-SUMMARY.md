---
phase: 05-pilot-hardening
plan: 01
subsystem: infra
tags: [prisma, postgres, teams-sdk, health-check, dm-queue, reliability]

# Dependency graph
requires:
  - phase: 02-core-bot-commands
    provides: sendDm() function and UserConversation model
  - phase: 01-foundation
    provides: Prisma schema with User and UserConversation models
provides:
  - PendingMessage model in DB for queued DM delivery
  - sendDm() with queue fallback on missing conversation or double failure
  - flushPendingMessages() for delivering queued messages on user interaction
  - /health HTTP endpoint on HEALTH_PORT for Railway deployment health checks
affects: [05-pilot-hardening]

# Tech tracking
tech-stack:
  added: [node:http createServer for health endpoint]
  patterns: [TDD with vitest mocks for DB and Teams SDK, queue-on-failure pattern for proactive DMs]

key-files:
  created:
    - packages/db/prisma/migrations/20260402045525_add_pending_message/migration.sql
  modified:
    - packages/db/prisma/schema.prisma
    - apps/bot/src/notifications/dm.ts
    - apps/bot/src/notifications/__tests__/dm.test.ts
    - apps/bot/src/index.ts

key-decisions:
  - "flushPendingMessages stops on first failure to preserve message ordering — partial delivery in wrong order is worse than delayed delivery"
  - "Health endpoint uses node:http createServer on HEALTH_PORT (default PORT+1) to avoid conflicts with Teams SDK port"
  - "sendDm queues immediately on missing conversation reference (not just on send failure) — no conversation ref means we cannot attempt delivery at all"

patterns-established:
  - "Queue-on-failure pattern: all proactive DMs that cannot be delivered are persisted to pending_messages for later delivery on next user interaction"
  - "Flush-before-command pattern: index.ts message handler flushes pending messages before routing to command handlers"

requirements-completed: [SC-3]

# Metrics
duration: 3min
completed: 2026-04-02
---

# Phase 05 Plan 01: DM Queue Fallback and Health Endpoint Summary

**PendingMessage queue for failed DMs with flush-on-interaction delivery and /health endpoint for Railway deployment**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-04-02T04:54:00Z
- **Completed:** 2026-04-02T04:56:56Z
- **Tasks:** 1
- **Files modified:** 4 modified, 1 migration created

## Accomplishments
- Added PendingMessage Prisma model and migration (pending_messages table with userId/text/createdAt)
- Extended sendDm() to queue messages when no UserConversation exists or both send attempts fail (D-01)
- Added flushPendingMessages() that delivers all queued messages in order and deletes each after success
- Hooked flushPendingMessages into index.ts message handler before any command routing
- Added /health HTTP endpoint on HEALTH_PORT returning `{ status: "ok", uptime: ... }` JSON
- All 119 bot tests pass

## Task Commits

Each task was committed atomically:

1. **TDD RED — failing tests** - `c4fd84d` (test)
2. **Task 1: PendingMessage schema + sendDm queue fallback + flush-on-interaction** - `b0003ef` (feat)

## Files Created/Modified
- `packages/db/prisma/schema.prisma` - Added PendingMessage model and pendingMessages relation on User
- `packages/db/prisma/migrations/20260402045525_add_pending_message/migration.sql` - Migration creating pending_messages table
- `apps/bot/src/notifications/dm.ts` - Extended sendDm() with queue fallback; added flushPendingMessages()
- `apps/bot/src/notifications/__tests__/dm.test.ts` - 6 new tests covering all queue/flush scenarios
- `apps/bot/src/index.ts` - Added flush-on-interaction hook and /health HTTP endpoint

## Decisions Made
- flushPendingMessages stops on first failure to preserve message ordering — partial delivery in wrong order is worse than delayed delivery
- Health endpoint uses node:http createServer on HEALTH_PORT (default PORT+1) to avoid conflicts with Teams SDK port
- sendDm queues immediately on missing conversation reference (not just on send failure) — no conversation ref means we cannot attempt delivery at all

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Prisma migrate dev requires DATABASE_URL in environment — resolved by passing DATABASE_URL directly in the CLI command (consistent with existing project pattern documented in STATE.md decisions: "DATABASE_URL for Prisma CLI resolved from packages/db/prisma/.env for local development")

## User Setup Required
None - no external service configuration required for this plan. HEALTH_PORT environment variable is optional (defaults to PORT+1).

## Next Phase Readiness
- DM reliability foundation complete — proactive DMs will no longer silently fail
- Health endpoint ready for Railway/Azure deployment health checks
- Ready to proceed with remaining Phase 05 plans

## Self-Check: PASSED

All required files exist. Both commits verified in git log.

---
*Phase: 05-pilot-hardening*
*Completed: 2026-04-02*
