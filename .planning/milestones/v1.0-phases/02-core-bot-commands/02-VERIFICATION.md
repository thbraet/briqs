---
phase: 02-core-bot-commands
verified: 2026-04-01T08:00:00Z
status: passed
score: 5/5 must-haves verified
re_verification: false
---

# Phase 2: Core Bot Commands Verification Report

**Phase Goal:** Users can give appreciation, check their balance, convert received briqs, and get help — entirely within Teams — and the first-briq-received moment is warm and reliable
**Verified:** 2026-04-01T08:00:00Z
**Status:** passed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User types `/give 3 to @Alice for helping` and Alice receives immediate private DM with sender name, briq count, and reason | VERIFIED | `give.ts` calls `recordGive` + `sendRecipientNotification` → `sendDm`; give.test.ts TC 1 asserts `Done! Alice got 3 briqs.` and `sendDm` called with first name and reason |
| 2 | User with insufficient daily allocation gets a clear, friendly error — not a crash | VERIFIED | `give.ts` catches `INSUFFICIENT_BALANCE` error and replies `You've used all your briqs for today — they refresh at midnight!`; give.test.ts TC 3 asserts this text |
| 3 | User types `/status` and sees current received balance and remaining daily allocation, broken down by group if in multiple groups | VERIFIED | `status.ts` queries `groupMembership.findMany` + `getBalance` per group; formats as `{GroupName}\n{N} to give · {N} received` with `\n\n` between groups; 5 passing tests |
| 4 | User types `/convert 5` and 5 received briqs become 5 giveable briqs without any change to total supply | VERIFIED | `convert.ts` calls `recordConversion({ userId, groupId, amount }, activityId)` from `@briqs/services`; service layer ledger handles supply invariant (Phase 1); convert.test.ts TC 1 asserts confirmation text |
| 5 | First time a user receives a briq, they get a distinctly warm notification, followed by a single nudge 30 seconds later, never repeated | VERIFIED | `give.ts` `sendRecipientNotification()` checks `hasReceivedFirstBriq`, sends first-briq DM starting with `Your first briq! 🧱`, schedules `setTimeout(30_000)` with `nudgeSentAt` race-condition guard; give.test.ts TC 10-12 cover all three sub-cases with fake timers |

**Score:** 5/5 truths verified

---

### Required Artifacts

| Artifact | Expected | Exists | Substantive | Wired | Status |
|----------|----------|--------|-------------|-------|--------|
| `packages/db/prisma/schema.prisma` | UserConversation model, hasReceivedFirstBriq, nudgeSentAt | Yes | 108 lines, all three fields present | Used by all command handlers | VERIFIED |
| `packages/db/prisma/migrations/20260401052041_*/migration.sql` | CREATE TABLE user_conversations, ALTER TABLE group_memberships | Yes | `CREATE TABLE "user_conversations"`, two ALTER columns | Applied to DB | VERIFIED |
| `apps/bot/src/parsing/give-parser.ts` | Exports `parseGiveCommand`, `ParsedGive` | Yes | 24 lines, regex pattern, null for invalid inputs | Called in `give.ts` | VERIFIED |
| `apps/bot/src/notifications/dm.ts` | Exports `sendDm` with retry | Yes | 27 lines, findUnique + retry-on-failure pattern | Called in `give.ts` | VERIFIED |
| `apps/bot/src/state/pending-selection.ts` | Exports `setPending`, `getPending`, `clearPending`, `PendingCommand` with discriminator | Yes | 40 lines, in-memory Map, 60s TTL, `command: 'give' \| 'convert'` | Called in `give.ts`, `convert.ts`, `index.ts` | VERIFIED |
| `apps/bot/src/commands/give.ts` | Exports `handleGive`, `handleGroupSelection` | Yes | 285 lines, full flow | Imported in `index.ts` | VERIFIED |
| `apps/bot/src/commands/status.ts` | Exports `handleStatus` | Yes | 35 lines, real DB + service calls | Imported in `index.ts` | VERIFIED |
| `apps/bot/src/commands/convert.ts` | Exports `handleConvert`, `executeConvert` | Yes | 90 lines, real service + DB calls | Imported in `index.ts` | VERIFIED |
| `apps/bot/src/commands/help.ts` | Exports `handleHelp` | Yes | 19 lines, all four commands in order | Imported in `index.ts` | VERIFIED |
| `apps/bot/src/notifications/onboarding.ts` | Exports `handleInstall` | Yes | 66 lines, upsert + welcome DM | Imported in `index.ts` | VERIFIED |
| `apps/bot/src/index.ts` | Fully wired bot message handler | Yes | 84 lines, all five handlers imported and wired | Entry point | VERIFIED |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `dm.ts` | `schema.prisma` | `prisma.userConversation.findUnique` | WIRED | Line 10: `const record = await prisma.userConversation.findUnique({ where: { userId } })` |
| `give.ts` | `services/ledger.ts` | `recordGive()` | WIRED | Line 3: import `recordGive`; Line 187: `await recordGive(...)` |
| `give.ts` | `parsing/give-parser.ts` | `parseGiveCommand()` | WIRED | Line 4: import; Line 28: `const parsed = parseGiveCommand(text)` |
| `give.ts` | `notifications/dm.ts` | `sendDm()` | WIRED | Line 5: import; Lines 252, 281: `await sendDm(app, recipientId, ...)` |
| `give.ts` | `state/pending-selection.ts` | `setPending/getPending/clearPending` | WIRED | Line 6: import all three; Lines 90, 126, 147: all used |
| `index.ts` | `commands/give.ts` | `import handleGive` | WIRED | Line 4: `import { handleGive, handleGroupSelection } from './commands/give'` |
| `index.ts` | `commands/status.ts` | `import handleStatus` | WIRED | Line 5: `import { handleStatus } from './commands/status'` |
| `index.ts` | `commands/convert.ts` | `import handleConvert` | WIRED | Line 6: `import { handleConvert, executeConvert } from './commands/convert'` |
| `index.ts` | `commands/help.ts` | `import handleHelp` | WIRED | Line 7: `import { handleHelp } from './commands/help'` |
| `index.ts` | `notifications/onboarding.ts` | `import handleInstall` | WIRED | Line 8: `import { handleInstall } from './notifications/onboarding'` |
| `status.ts` | `services/economy.ts` | `getBalance()` | WIRED | Line 2: import; Line 30: `const balance = await getBalance(userId, membership.groupId)` |
| `convert.ts` | `services/ledger.ts` | `recordConversion()` | WIRED | Line 2: import; Line 19: `await recordConversion(...)` |
| `convert.ts` | `state/pending-selection.ts` | `setPending with command='convert'` | WIRED | Line 3: import; Line 82: `setPending(userId, { command: 'convert', ... })` |

---

### Data-Flow Trace (Level 4)

All command handlers that render dynamic data trace through to real database/service queries:

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `status.ts` | `balance` | `getBalance()` → `@briqs/services` → Prisma ledger queries | Yes — `services/economy.ts` queries ledger entries (verified Phase 1) | FLOWING |
| `give.ts` | `sharedGroups` | `prisma.groupMembership.findMany()` | Yes — real DB query with userId filter | FLOWING |
| `give.ts` | `isFirstBriq` | `prisma.groupMembership.findUnique()` → `hasReceivedFirstBriq` | Yes — DB flag, mutated on first give | FLOWING |
| `convert.ts` | `memberships` | `prisma.groupMembership.findMany()` | Yes — real DB query | FLOWING |
| `onboarding.ts` | `memberships` | `prisma.groupMembership.findMany()` | Yes — real DB query for welcome personalisation | FLOWING |

---

### Behavioral Spot-Checks

Step 7b: Tests serve as functional spot-checks. All 68 bot tests pass (`pnpm --filter @briqs/bot test -- --run` exits 0). TypeScript compiles cleanly (`pnpm --filter @briqs/bot exec tsc --noEmit` exits 0). Running the bot against a live Teams tenant is flagged in Human Verification below.

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| All bot tests pass | `pnpm --filter @briqs/bot test -- --run` | 68 passed (11 files) | PASS |
| TypeScript compiles | `pnpm --filter @briqs/bot exec tsc --noEmit` | 0 errors | PASS |
| Services tests (no regressions) | `pnpm --filter @briqs/services test -- --run` | 28 passed (3 files) | PASS |
| Migration applied | `packages/db/prisma/migrations/20260401052041_*` exists | SQL verified: CREATE TABLE + ALTER TABLE | PASS |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| GIVE-01 | 02-02 | `/give [N] to [person] for [reason]` command | SATISFIED | `give.ts` full parse → execute flow |
| GIVE-02 | 02-02 | `for [reason]` field optional | SATISFIED | `give-parser.ts` regex; give.test.ts TC 2 |
| GIVE-03 | 02-02 | Clear error on insufficient balance | SATISFIED | `executeGive` catches `INSUFFICIENT_BALANCE`; give.test.ts TC 3 |
| GIVE-04 | 02-01, 02-02 | Multi-group selection prompt when sender/recipient share multiple groups | SATISFIED | `handleGive` sets `pending` with numbered list when `sharedGroups.length > 1`; give.test.ts TC 4 |
| GIVE-05 | 02-01, 02-02 | Auto-select when only one shared group | SATISFIED | `handleGive` calls `executeGive` directly when `sharedGroups.length === 1`; give.test.ts TC 1 |
| GIVE-06 | 02-02 | Recipient gets immediate private DM with sender name, count, reason | SATISFIED | `sendRecipientNotification()` calls `sendDm`; give.test.ts TC 1 asserts `sendDm` called |
| GIVE-07 | 02-01 | Variable briq amounts | SATISFIED | `parseGiveCommand` returns amount as integer from command text |
| ECON-05 | 02-03 | `/convert [N]` converts received → giveable at 1:1 | SATISFIED | `convert.ts` → `recordConversion()`; convert.test.ts TC 1 |
| INFO-01 | 02-03 | `/status` shows received balance and daily allocation | SATISFIED | `status.ts` → `getBalance()` per group |
| INFO-02 | 02-03 | `/status` shows per-group breakdown | SATISFIED | `status.ts` loops over memberships, blank-line separated; status.test.ts TC 2 |
| INFO-03 | 02-03 | `/help` shows all commands with descriptions | SATISFIED | `help.ts` static text with all four commands in order |
| INFO-04 | 02-02, 02-04 | Friendly errors for wrong syntax, unknown user, insufficient balance | SATISFIED | All error paths return human-readable messages; unknown command fallback in `index.ts` line 74 |
| ONBD-01 | 02-04 | Welcome DM on bot installation | SATISFIED | `onboarding.ts` `handleInstall()` sends welcome text; install.test.ts TC 1 |
| ONBD-02 | 02-02 | Incomplete `/give` shows friendly example | SATISFIED | `handleGive` returns `Almost! Try: /give 3 to @person for helping out` on null parse |
| ONBD-03 | 02-04 | After first successful give, user sees short confirmation | SATISFIED | `executeGive` sends `Done! {Name} got {N} briqs.` |
| ONBD-04 | 02-02 | First briq received → warm notification | SATISFIED | `sendRecipientNotification` checks flag, sends `Your first briq! 🧱` DM |
| ONBD-05 | 02-02 | 30s after first briq, one-time nudge fires | SATISFIED | `setTimeout(30_000)` in `sendRecipientNotification`; give.test.ts TC 11 uses fake timers |
| ONBD-06 | 02-02 | No repeat reminders beyond the nudge | SATISFIED | `nudgeSentAt` race-condition guard prevents re-fire; give.test.ts TC 12 |

**All 18 Phase 2 requirement IDs satisfied.** No orphaned requirements found.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `apps/bot/src/index.ts` | 69 | `await send('Praise command coming in Phase 3!')` | Info | Intentional Phase 3 stub, documented in 02-04-SUMMARY.md |

No blockers. No warnings. One intentional info-level stub for the future `/praise` command.

---

### Human Verification Required

#### 1. End-to-end `/give` flow in live Teams tenant

**Test:** Install the bot in a Teams tenant, add two users to the same group in the DB, have User A type `/give 3 to @UserB for helping out` in a Teams chat.
**Expected:** User A sees `Done! [Name] got 3 briqs. "helping out"` in the chat. User B receives a private DM from the bot containing their name, the briq count, and the reason.
**Why human:** Requires Azure Bot Service registration, live Teams tenant, and actual Teams message routing — cannot be verified programmatically against the codebase alone.

#### 2. First-briq 30-second nudge in live environment

**Test:** Trigger a `/give` to a user who has never received a briq. Observe their DM channel.
**Expected:** Immediately after the give: warm first-briq DM with `Your first briq! 🧱`. 30 seconds later: nudge DM with `Psst — you have {N} briqs to give today.`
**Why human:** The 30-second `setTimeout` runs in the live bot process. Unit tests verify the logic with fake timers, but real delivery requires a running bot with a live conversation reference.

#### 3. Multi-group selection flow in live Teams

**Test:** Set up two users who share two groups in the DB. Have User A type `/give 1 to @UserB for test`. Observe the prompt, then reply with `1`.
**Expected:** Bot shows numbered list of groups with giveable balances. After replying `1`, give is executed from the first group with sender confirmation and recipient DM.
**Why human:** Requires live conversation flow with two sequential messages from the same user.

#### 4. Install event welcome DM

**Test:** Install the bot from the Teams app catalog into a personal conversation for a user who already belongs to a group.
**Expected:** User receives a welcome DM containing their group name, daily allocation number, a `/give` example, and a `/help` pointer.
**Why human:** Requires an `install.add` event from the Teams platform, which only fires on real app installation.

---

### Commit Verification

All 12 commits documented in SUMMARYs confirmed to exist in git log:

| Plan | Commits |
|------|---------|
| 02-01 | `8c2daf9`, `40b2308`, `2a99d3e` |
| 02-02 | `37bdf52`, `e7c5a12`, `2ddedd3` |
| 02-03 | `9440861`, `848d843`, `be036ad`, `6868088` |
| 02-04 | `250eb49`, `2a0829e` |

---

### Implementation Notes

**Minor deviation from plan spec:** `status.ts` uses `·` (middle dot U+00B7) as the separator between `{N} to give` and `{N} received`, matching the UI-SPEC precisely (`02-UI-SPEC.md` line 36: `· ` separator). The plan task description used `.` as shorthand. The UI-SPEC is the authoritative design contract; the implementation is correct.

**Known pattern:** `activity: any` used in `handleGive` and `handleInstall` to work around Teams SDK v2 branded string types on `conversationType`. This is consistent across handlers and documented in the SUMMARY decision log. It is not a quality issue — it is a necessary accommodation for the SDK's type gymnastics.

---

## Summary

Phase 2 goal is fully achieved. All five observable success criteria from the ROADMAP are verified through substantive implementations with real DB/service wiring. All 18 Phase 2 requirement IDs (GIVE-01 through GIVE-07, ECON-05, INFO-01 through INFO-04, ONBD-01 through ONBD-06) have implementation evidence. The full test suite (68 bot tests, 28 services tests) passes with zero failures. TypeScript compiles cleanly. All 12 documented commits exist in the git log. The only non-functional item is an intentional `/praise` stub for Phase 3, which is documented and expected.

Four items require human verification in a live Teams environment (end-to-end command flows, first-briq nudge timing, install event), which cannot be verified programmatically without Azure Bot Service and a live tenant.

---

_Verified: 2026-04-01T08:00:00Z_
_Verifier: Claude (gsd-verifier)_
