# Requirements: Briq

**Defined:** 2026-03-31
**Core Value:** Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Foundation

- [x] **FOUND-01**: Platform uses Teams AI SDK v2 (`@microsoft/teams.apps`) as the bot framework — not the deprecated Bot Framework SDK
- [x] **FOUND-02**: Briq economy is modelled as an immutable ledger (not mutable balance fields) to ensure audit trail and prevent supply inflation
- [x] **FOUND-03**: All currency-mutating operations use idempotency keys to prevent duplicate awards from Teams' retry behaviour
- [x] **FOUND-04**: Database schema enforces that total briqs in circulation = (X × number of active users × days active) at all times

### Giving

- [x] **GIVE-01**: User can give briqs to another user via `/give [number] to [person] for [reason]` in Teams
- [x] **GIVE-02**: The `for [reason]` field is optional but encouraged via placeholder text "what specifically did they do?"
- [x] **GIVE-03**: Giver must have sufficient daily allocation remaining; clear error message if not
- [x] **GIVE-04**: If giver and recipient share multiple groups, giver is prompted to select which group balance to give from
- [x] **GIVE-05**: If giver and recipient share only one group, balance selection is automatic (no UI shown)
- [x] **GIVE-06**: Recipient receives immediate private DM notification with sender name, briq count, and reason message
- [x] **GIVE-07**: Variable briq amounts per give (not locked to 1) — monitored for misuse during pilot

### Praise

- [x] **PRSE-01**: User can start a public praise via `/praise [person] for [reason]` in any group channel where the bot is present
- [x] **PRSE-02**: Bot posts a formatted praise card in the channel with initiator name, recipient name, and reason
- [x] **PRSE-03**: Any group member can react with the briq emoji to give exactly 1 briq to the recipient
- [x] **PRSE-04**: Each member can react with the briq emoji exactly once per praise message
- [x] **PRSE-05**: Members with exhausted daily allocation who try to react receive a private DM warning (never visible in group chat)
- [x] **PRSE-06**: Successful reactions receive no confirmation message — the reaction itself is the signal
- [x] **PRSE-07**: Recipient receives a private DM summary after the praise settles (initiator name, number of people who joined, reason)
- [x] **PRSE-08**: /praise is only available in group chats, not in direct messages

### Economy

- [x] **ECON-01**: Every user receives X briqs per day to give (X is a configurable platform parameter)
- [x] **ECON-02**: Unused daily giveable briqs expire at end of day — no rollover
- [x] **ECON-03**: Received balance starts at zero when user joins and accumulates over time
- [x] **ECON-04**: Received balance never expires and is private to the owner
- [x] **ECON-05**: User can convert received briqs to giveable briqs at 1:1 rate via `/convert [number]`
- [x] **ECON-06**: Conversion does not increase total supply — it redistributes existing briqs
- [x] **ECON-07**: Daily allocation reset runs automatically (cron/scheduler)

### Status & Help

- [x] **INFO-01**: User can check own received balance and remaining daily allocation via `/status`
- [x] **INFO-02**: `/status` shows balance per group if user belongs to multiple groups
- [x] **INFO-03**: User can see all available commands with brief descriptions via `/help`
- [x] **INFO-04**: Graceful error handling — wrong syntax, unknown user, insufficient balance all return friendly corrections, not cryptic errors

### Community

- [x] **COMM-01**: Daily anonymous summary posted to a dedicated channel showing total briqs given and anonymised reason messages
- [x] **COMM-02**: Summary includes no individual attribution — neither giver nor receiver is identified
- [x] **COMM-03**: Summary delivery time is configurable per group by admin
- [x] **COMM-04**: If fewer than a configurable minimum number of briqs were given, no summary is posted
- [x] **COMM-05**: Summary tone is celebratory and ambient, not analytical

### Onboarding

- [x] **ONBD-01**: New user receives a welcome DM from the bot when added to a group — warm, conversational, not a wall of instructions
- [x] **ONBD-02**: If user types `/give` without completing the command, bot guides them with a friendly example
- [x] **ONBD-03**: After first successful give, user receives a short confirmation ("Done ✓")
- [x] **ONBD-04**: First time a user receives a briq, they get a specially crafted warm notification with sender name and reason prominent
- [x] **ONBD-05**: 30 seconds after first briq received, a second nudge fires (once, lifetime) mentioning giving and future store
- [x] **ONBD-06**: No follow-up reminders, no tutorial sequences beyond the above moments

### Admin Panel (Web)

- [x] **ADMN-01**: Admin can create and manage groups
- [x] **ADMN-02**: Admin can add users to groups (via Teams account)
- [x] **ADMN-03**: Admin can select which Teams channel a group operates on
- [x] **ADMN-04**: Admin can set the daily summary delivery time
- [x] **ADMN-05**: Admin can set the minimum briq threshold for daily summary posting
- [x] **ADMN-06**: Admin can configure a custom briq emoji for their group
- [x] **ADMN-07**: One store can serve multiple groups (infrastructure ready for v2 store)
- [x] **ADMN-08**: Admin setup completable in under 10 minutes
- [x] **ADMN-09**: Admin receives a checklist confirmation before group goes live

### Personal Dashboard (Web)

- [x] **DASH-01**: User can view own current received balance per group
- [x] **DASH-02**: User can view own remaining daily giveable allocation
- [x] **DASH-03**: User can view history of briqs given (to whom, when, reason)
- [x] **DASH-04**: User can view history of briqs received (from whom, when, reason)
- [x] **DASH-05**: No user can ever see another user's balance, history, or statistics

### Multi-Group

- [x] **MGRP-01**: Users can belong to multiple groups across different organisations
- [x] **MGRP-02**: Each group has its own briq pool (group-scoped balances)
- [x] **MGRP-03**: Admin can create unlimited subgroups within an organisation

### Custom Emoji

- [x] **EMJI-01**: Group admin can replace default 🧱 emoji with a custom emoji for their group
- [x] **EMJI-02**: Custom emoji applies to all praise interactions within that group
- [x] **EMJI-03**: Default 🧱 is used as fallback if no custom emoji is configured

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Store & Redemption

- **STOR-01**: User can browse group's briq store and see item costs
- **STOR-02**: User can redeem received briqs for store items
- **STOR-03**: Redemption reduces received balance
- **STOR-04**: Store items managed by group admin
- **STOR-05**: Fulfilment handled by platform (automated personalisation webshop backend)
- **STOR-06**: Store threshold notification when balance crosses item cost (max once/day)

### Additional Integrations

- **INTG-01**: Slack bot integration with all v1 commands
- **INTG-02**: WhatsApp integration (pending API feasibility investigation)

### Analytics & Tagging

- **ANLY-01**: Admin analytics — org-level aggregate trends (privacy-safe)
- **ANLY-02**: Values/reason tagging — structured tags derived from pilot usage patterns

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Leaderboards or public rankings | Against core values — creates comparison and competition |
| Streaks or streak-breaking notifications | Creates extrinsic pressure, erodes authenticity |
| "You haven't given today" reminders | Makes giving feel like a chore, destroys spontaneity |
| Anonymous giving | Removes accountability and warmth; named appreciation is more meaningful |
| Public individual point totals | Enables implicit comparison and status signalling |
| Performance review integration | Transforms appreciation into HR process |
| Cash or cash-equivalent redemption | Undermines intrinsic motivation, creates tax complexity |
| Bulk/automated giving | Fabricates appreciation, destroys trust |
| Received balance expiry | Punishes thoughtful savers, creates anxiety |
| External company advertising in store | Corrupts mission, erodes trust |
| Mobile native app | Responsive web app sufficient for v1 |
| Non-digitally-savvy admin support | Target admins are digitally comfortable |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOUND-01 | Phase 1 | Complete |
| FOUND-02 | Phase 1 | Complete |
| FOUND-03 | Phase 1 | Complete |
| FOUND-04 | Phase 1 | Complete |
| ECON-01 | Phase 1 | Complete |
| ECON-02 | Phase 1 | Complete |
| ECON-03 | Phase 1 | Complete |
| ECON-04 | Phase 1 | Complete |
| ECON-06 | Phase 1 | Complete |
| ECON-07 | Phase 1 | Complete |
| MGRP-01 | Phase 1 | Complete |
| MGRP-02 | Phase 1 | Complete |
| MGRP-03 | Phase 1 | Complete |
| GIVE-01 | Phase 2 | Complete |
| GIVE-02 | Phase 2 | Complete |
| GIVE-03 | Phase 2 | Complete |
| GIVE-04 | Phase 2 | Complete |
| GIVE-05 | Phase 2 | Complete |
| GIVE-06 | Phase 2 | Complete |
| GIVE-07 | Phase 2 | Complete |
| ECON-05 | Phase 2 | Complete |
| INFO-01 | Phase 2 | Complete |
| INFO-02 | Phase 2 | Complete |
| INFO-03 | Phase 2 | Complete |
| INFO-04 | Phase 2 | Complete |
| ONBD-01 | Phase 2 | Complete |
| ONBD-02 | Phase 2 | Complete |
| ONBD-03 | Phase 2 | Complete |
| ONBD-04 | Phase 2 | Complete |
| ONBD-05 | Phase 2 | Complete |
| ONBD-06 | Phase 2 | Complete |
| PRSE-01 | Phase 3 | Complete |
| PRSE-02 | Phase 3 | Complete |
| PRSE-03 | Phase 3 | Complete |
| PRSE-04 | Phase 3 | Complete |
| PRSE-05 | Phase 3 | Complete |
| PRSE-06 | Phase 3 | Complete |
| PRSE-07 | Phase 3 | Complete |
| PRSE-08 | Phase 3 | Complete |
| COMM-01 | Phase 3 | Complete |
| COMM-02 | Phase 3 | Complete |
| COMM-03 | Phase 3 | Complete |
| COMM-04 | Phase 3 | Complete |
| COMM-05 | Phase 3 | Complete |
| EMJI-01 | Phase 3 | Complete |
| EMJI-02 | Phase 3 | Complete |
| EMJI-03 | Phase 3 | Complete |
| ADMN-01 | Phase 4 | Complete |
| ADMN-02 | Phase 4 | Complete |
| ADMN-03 | Phase 4 | Complete |
| ADMN-04 | Phase 4 | Complete |
| ADMN-05 | Phase 4 | Complete |
| ADMN-06 | Phase 4 | Complete |
| ADMN-07 | Phase 4 | Complete |
| ADMN-08 | Phase 4 | Complete |
| ADMN-09 | Phase 4 | Complete |
| DASH-01 | Phase 4 | Complete |
| DASH-02 | Phase 4 | Complete |
| DASH-03 | Phase 4 | Complete |
| DASH-04 | Phase 4 | Complete |
| DASH-05 | Phase 4 | Complete |

**Coverage:**
- v1 requirements: 57 total
- Mapped to phases: 57
- Unmapped: 0

**Phase 5 note:** Phase 5 (Pilot Hardening) is a delivery validation phase with cross-cutting success criteria. It does not own discrete new feature requirements — it ensures all prior requirements are production-ready under enterprise deployment conditions.

---
*Requirements defined: 2026-03-31*
*Last updated: 2026-03-31 after roadmap creation — all 57 v1 requirements mapped*
