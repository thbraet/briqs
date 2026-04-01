# Phase 3: Public Appreciation - Context

**Gathered:** 2026-04-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Teams members can publicly celebrate colleagues via /praise, emoji reactions become micro-gifts (1 briq each), and the daily community summary creates ambient warmth — all without any individual comparison or attribution. Includes custom briq emoji per group.

</domain>

<decisions>
## Implementation Decisions

### Praise Card Format
- **D-01:** Praise posts use an Adaptive Card (not plain text) — the one place where visual emphasis is warranted. This is an exception to the Phase 2 "plain text everywhere" rule.
- **D-02:** Card is static — no live reaction count. The count only appears in the recipient's private settlement DM. Avoids implicit competition.
- **D-03:** Card displays: initiator name, recipient name, reason, and the group's briq emoji as a reaction call-to-action.
- **D-04:** /praise in a DM is rejected with a friendly redirect: "Praise is meant for the group! Head to a channel where the bot is active and try again."

### Reaction Settlement
- **D-05:** Time-based cutoff — reactions count for a configurable duration after praise is posted. Default: 4 hours. Admin-configurable per group.
- **D-06:** Late reactions (after window closes) are silently ignored — no briq given, no notification. The emoji stays on the message but doesn't count.
- **D-07:** Initiator automatically gives 1 briq when starting a /praise — praising = giving. Deducted from initiator's daily allocation.
- **D-08:** Each member can react once per praise message (PRSE-04). Duplicate reactions ignored.
- **D-09:** Member with exhausted daily allocation who reacts gets a private DM warning — never visible in group chat (PRSE-05).
- **D-10:** After settlement, recipient receives a private DM summary: who initiated, how many people joined, the reason (PRSE-07).

### Community Summary
- **D-11:** Narrative style — celebratory, ambient, reads like a warm micro-newsletter. Example: "Today, 14 briqs were shared across the team. Reasons included: 'crushing the demo', 'helping debug the API'. Keep it going!"
- **D-12:** Anonymisation: show reason text only, strip all names. If a reason contains a name, strip it or skip that reason. No giver, no receiver identified (COMM-02).
- **D-13:** Below minimum threshold: no summary posted. Silence is fine — no "quiet day" filler messages (COMM-04).
- **D-14:** Summary includes ALL briqs — both private /give and public /praise reactions combined. The summary reflects total community warmth.
- **D-15:** Summary delivery time configurable per group by admin (COMM-03). Posted to a dedicated channel.
- **D-16:** Summary tone is celebratory and ambient, not analytical (COMM-05).

### Custom Emoji
- **D-17:** Add `customEmoji` field to Group model in schema. Default 🧱 until admin changes it via web panel in Phase 4.
- **D-18:** Praise card displays the group's custom emoji. For counting, any emoji reaction on the praise message counts as 1 briq — avoids UX friction of users not having the custom emoji installed.
- **D-19:** Default 🧱 is used as fallback if no custom emoji configured (EMJI-03).

### Claude's Discretion
- Exact Adaptive Card layout and styling for praise cards
- Exact copy for settlement DM, exhausted-allocation DM, and community summary
- Settlement scheduling mechanism (cron job, delayed task, etc.)
- Name-stripping approach for reason anonymisation
- How to track which praise messages are still in their reaction window
- Praise card Adaptive Card JSON structure

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` — Praise requirements (PRSE-01 through PRSE-08), Community requirements (COMM-01 through COMM-05), Custom Emoji requirements (EMJI-01 through EMJI-03)

### Project Context
- `.planning/PROJECT.md` — Core values, constraints (privacy, no competition mechanics, no unsolicited nudges), key decisions
- `.planning/ROADMAP.md` §Phase 3 — Success criteria, dependency on Phase 2

### Prior Phase Decisions
- `.planning/phases/01-foundation/01-CONTEXT.md` — Bot identity (D-11: named "Briq"), tone (D-12: warm and concise), error tone (D-13: friendly with guidance), economy decisions
- `.planning/phases/02-core-bot-commands/02-CONTEXT.md` — Notification delivery (D-01 through D-03), response format (D-04: plain text default), DM infrastructure

### Technology Stack
- `CLAUDE.md` §Technology Stack — Teams SDK v2 (`@microsoft/teams.apps`, `@microsoft/teams.cards`), Prisma 7, PostgreSQL, Node 22 LTS

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `sendDm()` in `apps/bot/src/notifications/dm.ts` — DM delivery with retry logic. Use for settlement DMs, exhausted-allocation warnings, and DM rejection messages.
- `recordGive()` in `packages/services/src/ledger.ts` — Full give transaction with idempotency. Foundation for praise reaction briq credits.
- `getGiveableBalance()` in `packages/services/src/economy.ts` — Check remaining daily allocation before allowing reaction briq. Use for exhausted-allocation detection.
- `EntryType.praise` already exists in `packages/db/prisma/schema.prisma` — Ledger entry type ready for praise transactions.
- `sourceCommand` field on LedgerEntry — Can distinguish `/praise` entries from `/give` entries.
- `getPending()` / `clearPending()` in `apps/bot/src/state/pending-selection.ts` — Pattern for in-memory state tracking. Similar pattern may be useful for tracking active praise windows.
- `give-parser.ts` in `apps/bot/src/parsing/` — Command parsing pattern to follow for `/praise` parser.

### Established Patterns
- Idempotency via unique keys on ledger entries — praise reactions must also generate deterministic idempotency keys (e.g., from praise message ID + reactor user ID)
- Serializable transaction isolation for balance-checking operations
- `app.on('message', ...)` routing in `apps/bot/src/index.ts` — `/praise` stub already exists at line 67
- Bot `activity` object provides `activity.from.id`, `activity.text`, and conversation context
- Scheduler pattern in `apps/bot/src/scheduler/` — daily reset cron. Community summary scheduler can follow same pattern.

### Integration Points
- `apps/bot/src/index.ts` line 67 — `/praise` stub handler to replace with real implementation
- `app.on('messageReaction', ...)` — Teams SDK v2 reaction event handler (needs research to confirm exact API)
- `packages/db/prisma/schema.prisma` — Group model needs `customEmoji` field; may need a PraiseMessage tracking table
- `apps/bot/src/scheduler/index.ts` — Add community summary scheduler alongside existing daily reset

</code_context>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-public-appreciation*
*Context gathered: 2026-04-01*
