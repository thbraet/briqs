---
phase: 02-core-bot-commands
plan: 03
subsystem: bot
tags: [typescript, vitest, tdd, teams-bot, balance, conversion]

# Dependency graph
requires:
  - phase: 02-core-bot-commands
    plan: 01
    provides: "pending-selection state, @briqs/db prisma client, @briqs/services economy functions"
provides:
  - handleStatus: /status command handler with single/multi/zero group support
  - handleConvert + executeConvert: /convert handler with multi-group selection via PendingCommand
  - handleHelp: /help handler returning static command list per UI-SPEC
affects: [02-04-index-wiring]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "TDD with Vitest: failing tests committed before implementation"
    - "vi.mock('@briqs/db') and vi.mock('@briqs/services') for isolating command handler unit tests"
    - "Command handler signature: (activity, send) — send is injected, enabling clean test assertions"
    - "executeConvert extracted as separate export so Plan 04 group-selection handler can call it directly"

key-files:
  created:
    - apps/bot/src/commands/status.ts
    - apps/bot/src/commands/__tests__/status.test.ts
    - apps/bot/src/commands/convert.ts
    - apps/bot/src/commands/__tests__/convert.test.ts
    - apps/bot/src/commands/help.ts
    - apps/bot/src/commands/__tests__/help.test.ts
  modified: []

key-decisions:
  - "executeConvert is exported separately from handleConvert so Plan 04 (group selection reply handler) can complete a multi-group convert without re-parsing the original command"
  - "Multi-group convert selection prompt uses getReceivedBalance (not getGiveableBalance) per plan spec — shows received balance in the selection list since that is what will be converted"
  - "groups field in PendingCommand for convert stores received balance in the giveable slot — slight semantic overload but avoids adding a new field to PendingCommand"

# Metrics
duration: 13min
completed: 2026-04-01
---

# Phase 02 Plan 03: /status, /convert, and /help Commands Summary

**Three tested command handlers: /status with per-group balance display, /convert with multi-group PendingCommand reuse, /help with static command list**

## Performance

- **Duration:** 13 min
- **Started:** 2026-04-01T05:26:10Z
- **Completed:** 2026-04-01T05:39:30Z
- **Tasks:** 2
- **Files modified:** 6 created

## Accomplishments

- `/status` queries group memberships via Prisma, fetches balance per group with `getBalance()`, formats per UI-SPEC surface 4/5 (single group: 2-line format, multi-group: blank-line separated blocks, zero groups: admin message)
- `/convert` parses `/convert {N}` with regex, validates positive integer, auto-selects single group or shows numbered selection list for multiple groups using existing `PendingCommand` infrastructure with `command: 'convert'` discriminator
- `executeConvert` exported separately — called by `handleConvert` (single group) and will be called by Plan 04's group selection reply handler when `PendingCommand.command === 'convert'`
- `/help` returns static text per UI-SPEC surface 7 with commands in frequency order: /give, /status, /convert, /help
- All 5 status tests, 8 convert tests, and 6 help tests pass — total 62 bot tests, 28 services tests, zero regressions

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: Failing status tests** - `9440861` (test)
2. **Task 1 GREEN: /status implementation** - `848d843` (feat)
3. **Task 2 RED: Failing convert + help tests** - `be036ad` (test)
4. **Task 2 GREEN: /convert + /help implementation** - `6868088` (feat)

_Note: TDD tasks have separate test (RED) and implementation (GREEN) commits_

## Files Created/Modified

- `apps/bot/src/commands/status.ts` — `handleStatus` export
- `apps/bot/src/commands/__tests__/status.test.ts` — 5 test cases
- `apps/bot/src/commands/convert.ts` — `handleConvert` and `executeConvert` exports
- `apps/bot/src/commands/__tests__/convert.test.ts` — 8 test cases
- `apps/bot/src/commands/help.ts` — `handleHelp` export
- `apps/bot/src/commands/__tests__/help.test.ts` — 6 test cases

## Decisions Made

- `executeConvert` is exported separately from `handleConvert` so Plan 04's group selection reply handler can call it directly after resolving the group without re-parsing the original command
- Multi-group convert selection prompt shows received balance per group (using `getReceivedBalance`) since that is what gets converted — the `groups` array reuses the `giveable` field name (minor semantic overload, avoids modifying `PendingCommand` type)

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None — all handlers are fully wired to real service/DB calls. The multi-group convert flow will not be fully exercised until Plan 04 wires the group-selection reply handler.

## Self-Check: PASSED

All created files exist on disk. All task commits (9440861, 848d843, be036ad, 6868088) verified in git log.
