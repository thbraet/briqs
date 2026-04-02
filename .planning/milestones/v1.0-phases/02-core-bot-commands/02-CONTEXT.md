# Phase 2: Core Bot Commands - Context

**Gathered:** 2026-03-31
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can give appreciation, check their balance, convert received briqs, and get help — entirely within Teams. Includes the first-briq-received onboarding moment. Commands: /give, /status, /help, /convert. Notification architecture for private DMs. Welcome and onboarding flows.

</domain>

<decisions>
## Implementation Decisions

### Notification Delivery
- **D-01:** Org-wide bot install — admin pre-installs bot for all org members so the bot has conversation references from day one. No "install the bot first" friction for recipients.
- **D-02:** Store conversation reference on install event — capture and persist when Teams fires the install event, not on first user interaction. Ready to DM from moment one.
- **D-03:** DM failure handling: silent retry once after a short delay, then log the failure for admin visibility. No public channel fallback — keeps privacy intact. No queuing system.

### Response Format
- **D-04:** Plain text everywhere — all command responses (/give, /status, /help, /convert, errors) use plain text, not Adaptive Cards. Fits the "warm and concise" tone (D-12 from Phase 1).
- **D-05:** /give confirmation is a one-liner: "Done! Alice got 3 briqs" with reason quoted below. No remaining balance shown in the confirmation.
- **D-06:** /status with multiple groups uses a stacked list — one block per group with "to give" and "received" on the same line, separated by a dot.
- **D-07:** Recipient DM notification: plain text with sender name, briq count, and reason. Same warm tone as sender confirmation.

### Multi-Group Selection
- **D-08:** When giver and recipient share multiple groups (GIVE-04), bot replies with a numbered text list showing group name and remaining balance. User replies with the number.
- **D-09:** Always ask for group selection when multiple groups match — no remembered last-used group. Predictable, no hidden state.
- **D-10:** When giver and recipient share only one group (GIVE-05), selection is automatic — no prompt shown.

### First-Briq Experience
- **D-11:** First-briq-received notification is a distinct multi-line message: celebratory header, sender info with reason, and a brief "welcome to giving" note with /give hint. Structurally different from regular receive notifications.
- **D-12:** 30-second follow-up nudge focuses on giving only — no store mention (store deferred to v2). Copy: "Psst — you have X briqs to give today. Who deserves a thank you?" with /give syntax hint.
- **D-13:** Nudge fires exactly once per user lifetime, 30 seconds after first briq received. Never repeated.
- **D-14:** Welcome DM on group join (ONBD-01): brief warm intro — what briqs are, daily allocation count, /give suggestion, /help pointer. No tutorial sequence, no guided action. Let discovery be natural.

### Claude's Discretion
- Exact copy/wording for all messages (within the tone constraints above)
- /help command content and ordering
- Command parsing strategy (regex, structured parsing, etc.)
- Error message specifics for each error type (insufficient balance, unknown user, bad syntax)
- How to detect "first briq received" state (database flag vs ledger query)
- Conversation reference storage schema
- 30-second delay implementation (setTimeout, scheduled job, etc.)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` — Giving requirements (GIVE-01 through GIVE-07), Economy (ECON-05), Status & Help (INFO-01 through INFO-04), Onboarding (ONBD-01 through ONBD-06)

### Project Context
- `.planning/PROJECT.md` — Core values, constraints (privacy, no competition, no unsolicited nudges), key decisions
- `.planning/ROADMAP.md` §Phase 2 — Success criteria, dependency on Phase 1

### Prior Phase Decisions
- `.planning/phases/01-foundation/01-CONTEXT.md` — Bot identity (D-11: named "Briq"), tone (D-12: warm and concise), error tone (D-13: friendly with guidance), economy decisions (D-01 through D-10)

### Technology Stack
- `CLAUDE.md` §Technology Stack — Teams SDK v2 (`@microsoft/teams.apps`), Prisma 7, PostgreSQL, Node 22 LTS

### Existing Service Layer
- `packages/services/src/ledger.ts` — `recordGive()`, `recordConversion()` with idempotency and transaction support
- `packages/services/src/economy.ts` — `getGiveableBalance()`, `getReceivedBalance()`, `getBalance()`, `checkEconomyInvariant()`
- `packages/services/src/types.ts` — `GiveData`, `ConversionData`, `BalanceResult` interfaces
- `apps/bot/src/index.ts` — Bot entry point with stub handlers for all Phase 2 commands

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `recordGive()` in `packages/services/src/ledger.ts` — Full give transaction with idempotency, balance check, debit/credit pair. Ready to use from command handlers.
- `recordConversion()` in `packages/services/src/ledger.ts` — Full convert transaction with idempotency and received balance check. Ready for /convert handler.
- `getBalance()` / `getGiveableBalance()` / `getReceivedBalance()` in `packages/services/src/economy.ts` — Balance queries for /status command.
- `GiveData` / `ConversionData` types in `packages/services/src/types.ts` — Input types for ledger operations.

### Established Patterns
- Idempotency via unique `idempotencyKey` on ledger entries — all state-mutating commands must generate deterministic keys from Teams activity IDs
- Serializable transaction isolation for balance-checking operations
- Prisma error code `P2002` for duplicate key detection (Teams retry handling)
- Bot uses `@microsoft/teams.apps` `App` class with `app.on('message', ...)` for command routing

### Integration Points
- `apps/bot/src/index.ts` — Stub handlers for /give, /status, /help, /convert need to be replaced with real implementations
- Bot `activity` object provides `activity.from.id` for user identification and `activity.text` for command parsing
- `send()` callback for replying to the user in the same conversation
- Proactive messaging will need `app.continueConversation()` or equivalent for DM delivery

</code_context>

<specifics>
## Specific Ideas

- /give confirmation preview: `Done! Alice got 3 briqs` with reason on next line
- /status multi-group preview: stacked blocks with `7 to give · 12 received` format
- First-briq notification preview: celebratory header, sender info, "you're part of [group] now" welcome
- 30-second nudge preview: `Psst — you have 5 briqs to give today. Who deserves a thank you?`
- Welcome DM preview: `Welcome to Design Team!` with daily allocation and /give + /help pointers

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-core-bot-commands*
*Context gathered: 2026-03-31*
