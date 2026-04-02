---
phase: 02-core-bot-commands
plan: 01
subsystem: database, bot
tags: [prisma, postgresql, typescript, vitest, teams-sdk]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: "Prisma schema, economy service, bot entry point (apps/bot/src/index.ts)"
provides:
  - UserConversation model in PostgreSQL (stores Teams 1:1 conversation IDs for proactive DMs)
  - GroupMembership onboarding flags (hasReceivedFirstBriq, nudgeSentAt)
  - give-parser: parses /give command text into structured ParsedGive data
  - sendDm utility: delivers DM with one retry on failure
  - pending-selection: in-memory 60s TTL state with give/convert command discriminator
affects: [02-02-give-command, 02-03-convert-command, 02-04-status-help]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "TDD with Vitest: write failing tests first, then implement to green"
    - "vi.mock('@briqs/db') for isolating Prisma calls in unit tests"
    - "vi.useFakeTimers() for TTL-based expiry tests"
    - "Command discriminator pattern: PendingCommand.command field routes give vs convert"

key-files:
  created:
    - packages/db/prisma/migrations/20260401052041_add_conversation_refs_and_onboarding_flags/migration.sql
    - apps/bot/src/parsing/give-parser.ts
    - apps/bot/src/parsing/__tests__/give-parser.test.ts
    - apps/bot/src/notifications/dm.ts
    - apps/bot/src/notifications/__tests__/dm.test.ts
    - apps/bot/src/state/pending-selection.ts
    - apps/bot/src/state/__tests__/pending-selection.test.ts
  modified:
    - packages/db/prisma/schema.prisma
    - packages/db/src/index.ts

key-decisions:
  - "DATABASE_URL resolved from packages/db/prisma/.env (not root .env) for Prisma CLI operations"
  - "pending-selection uses in-memory Map with expiresAt epoch timestamp for TTL (no Redis needed at this scale)"
  - "sendDm retries exactly once after 2-second delay per D-03 — errors on second failure are logged but not thrown"
  - "PendingCommand.recipientId and recipientName are optional so convert commands need not stub these fields"

patterns-established:
  - "Bot module structure: src/parsing/, src/notifications/, src/state/ for separation of concerns"
  - "Give parser uses single regex with named group positions; returns null for all invalid inputs"
  - "DM utility takes app as parameter (not imported from index.ts) enabling test injection"

requirements-completed: [GIVE-07, GIVE-04, GIVE-05]

# Metrics
duration: 4min
completed: 2026-04-01
---

# Phase 02 Plan 01: Core Infrastructure Summary

**UserConversation DB model + give-parser + DM retry utility + pending-selection state machine with give/convert discriminator**

## Performance

- **Duration:** 4 min
- **Started:** 2026-04-01T05:19:44Z
- **Completed:** 2026-04-01T05:23:07Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- Database schema extended with UserConversation model (stores Teams conversation IDs for proactive DMs) and GroupMembership onboarding flags
- Prisma migration applied and client regenerated; all existing 28 services tests still pass
- Give command parser handles all /give variants including missing reason, bare "for", non-numeric amounts, zero/negative amounts
- DM utility wraps Teams `app.send()` with one-retry pattern per design decision D-03; never throws
- Pending-selection state uses in-memory Map with 60s TTL and command discriminator field enabling both /give and /convert reuse

## Task Commits

Each task was committed atomically:

1. **Task 1: Database schema migration** - `8c2daf9` (feat)
2. **Task 2 RED: Failing tests** - `40b2308` (test)
3. **Task 2 GREEN: Implementation** - `2a99d3e` (feat)

**Plan metadata:** (docs commit follows)

_Note: TDD tasks have separate test (RED) and implementation (GREEN) commits_

## Files Created/Modified

- `packages/db/prisma/schema.prisma` - Added UserConversation model, GroupMembership onboarding flags, User.conversation relation
- `packages/db/src/index.ts` - Exported UserConversation type
- `packages/db/prisma/migrations/20260401052041_*/migration.sql` - ALTER TABLE and CREATE TABLE for new schema
- `apps/bot/src/parsing/give-parser.ts` - Parses /give command text into ParsedGive
- `apps/bot/src/parsing/__tests__/give-parser.test.ts` - 9 test cases
- `apps/bot/src/notifications/dm.ts` - sendDm with one-retry pattern
- `apps/bot/src/notifications/__tests__/dm.test.ts` - 4 test cases with mocked Prisma
- `apps/bot/src/state/pending-selection.ts` - 60s TTL state with give/convert discriminator
- `apps/bot/src/state/__tests__/pending-selection.test.ts` - 6 test cases with fake timers

## Decisions Made

- DATABASE_URL for Prisma CLI operations is in `packages/db/prisma/.env` (not root .env)
- `sendDm` accepts `app` as a parameter rather than importing from `index.ts` — enables unit test injection without side effects
- `PendingCommand.recipientId` and `recipientName` are optional so convert command handlers don't need to provide them

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- Prisma migrate dev required DATABASE_URL set explicitly; found it in `packages/db/prisma/.env` (not root level)

## User Setup Required

None - no external service configuration required beyond the existing database connection.

## Next Phase Readiness

- All four command handlers (give, convert, status/help) can now import parseGiveCommand, sendDm, setPending/getPending/clearPending
- UserConversation table ready for bot install handler to persist conversation references
- 27 bot tests + 28 services tests all green — no regressions

## Self-Check: PASSED

All created files exist on disk. All task commits (8c2daf9, 40b2308, 2a99d3e) verified in git log.

---
*Phase: 02-core-bot-commands*
*Completed: 2026-04-01*
