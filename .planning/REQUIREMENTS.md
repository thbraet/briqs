# Requirements: Briq

**Defined:** 2026-04-02
**Core Value:** Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.

## v2.0 Requirements

Requirements for Slack integration milestone. Each maps to roadmap phases.

### Slack Foundation

- [ ] **SLAK-01**: Slack workspace admin can install the Briq bot via OAuth "Add to Slack" flow
- [ ] **SLAK-02**: Each workspace installation stores its own bot token — no shared/hardcoded tokens
- [ ] **SLAK-03**: When a workspace uninstalls the bot, all tokens for that workspace are revoked and deleted
- [ ] **SLAK-04**: Slack user identity is resolved to canonical Briq user via email bridge on first interaction
- [ ] **SLAK-05**: If a Slack user's email matches an existing Teams user, they share the same Briq identity and balances

### Slack Commands

- [ ] **SCMD-01**: User can give briqs via `/give [number] to @user for [reason]` in Slack
- [ ] **SCMD-02**: User can check own balance and daily allocation via `/status` in Slack
- [ ] **SCMD-03**: User can convert received briqs to giveable via `/convert [number]` in Slack
- [ ] **SCMD-04**: User can see available commands via `/help` in Slack
- [ ] **SCMD-05**: All slash commands respond within 3 seconds (ack-then-process pattern)
- [ ] **SCMD-06**: Duplicate slash command submissions are deduplicated via trigger_id

### Slack Praise

- [ ] **SPRS-01**: User can start public praise via `/praise @user for [reason]` in a Slack channel
- [ ] **SPRS-02**: Bot posts a Block Kit praise card in the channel with initiator, recipient, and reason
- [ ] **SPRS-03**: Any group member can react with the briq emoji to give 1 briq to the recipient
- [ ] **SPRS-04**: Bot filters out its own reactions from `reaction_added` events
- [ ] **SPRS-05**: Recipient receives a DM summary after the praise window closes
- [ ] **SPRS-06**: `/praise` in a DM is rejected with a friendly redirect

### Slack Onboarding & Notifications

- [ ] **SNOT-01**: New user receives a welcome DM when first interacting with the bot
- [ ] **SNOT-02**: First-briq-received notification is warm and distinctive (same tone as Teams)
- [ ] **SNOT-03**: Proactive DMs sent via `conversations.open` — no conversation reference storage needed
- [ ] **SNOT-04**: Daily anonymous community summary posted to configured Slack channel

### Slack-Native Enhancements

- [ ] **SNAT-01**: App Home shows personal dashboard (balance per group, recent activity) via Block Kit
- [ ] **SNAT-02**: "Give a briq" global shortcut opens a modal for giving
- [ ] **SNAT-03**: "Praise this message" message shortcut opens a modal pre-filled with context

### Admin Panel (Slack)

- [ ] **SADM-01**: Admin can add Briq to a Slack workspace via "Add to Slack" button on the web panel
- [ ] **SADM-02**: Admin can configure which Slack channel a group uses for summaries
- [ ] **SADM-03**: Groups display a platform badge (Teams/Slack) in the admin panel

### Tech Debt (v1.0)

- [ ] **DEBT-01**: Production seed for 'system' user row — prevents FK constraint failure on first daily reset
- [ ] **DEBT-02**: Scheduler registers new cron jobs when a group is activated via goLive — no bot restart required
- [ ] **DEBT-03**: Fix displayName type error in addMembers server action — `next build` passes

## Future Requirements

Deferred to later milestones. Tracked but not in current roadmap.

### Cross-Platform

- **XPLAT-01**: A single group can have both Slack and Teams members with briqs flowing across platforms
- **XPLAT-02**: Cross-platform praise — Teams user reacts to a Slack praise card (or vice versa)

### Additional Integrations

- **INTG-02**: WhatsApp integration (pending API feasibility investigation)

### Store & Redemption

- **STOR-01**: User can browse group's briq store and see item costs
- **STOR-02**: User can redeem received briqs for store items

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Cross-platform groups (Slack + Teams in one group) | Adds significant complexity to group membership, scheduling, and summary delivery — defer to v2.1 after single-platform Slack groups are proven |
| Slack token rotation | One-way door — cannot disable once enabled. Requires distributed lock for concurrent refresh. Defer until enterprise security mandates it |
| Slack Marketplace distribution | Requires privacy policy, terms of service, Slack app review. Build for single-workspace first; Marketplace prep is a future milestone |
| Socket Mode for production | Capped at 10 concurrent WebSocket connections; HTTP mode is required for multi-workspace production deployment |
| Leaderboards or rankings | Against core values — never build |
| WhatsApp integration | Requires API feasibility investigation — defer |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| SLAK-01 | Phase 6 | Pending |
| SLAK-02 | Phase 6 | Pending |
| SLAK-03 | Phase 6 | Pending |
| SLAK-04 | Phase 7 | Pending |
| SLAK-05 | Phase 7 | Pending |
| SCMD-01 | Phase 8 | Pending |
| SCMD-02 | Phase 8 | Pending |
| SCMD-03 | Phase 8 | Pending |
| SCMD-04 | Phase 8 | Pending |
| SCMD-05 | Phase 8 | Pending |
| SCMD-06 | Phase 8 | Pending |
| SPRS-01 | Phase 9 | Pending |
| SPRS-02 | Phase 9 | Pending |
| SPRS-03 | Phase 9 | Pending |
| SPRS-04 | Phase 9 | Pending |
| SPRS-05 | Phase 9 | Pending |
| SPRS-06 | Phase 9 | Pending |
| SNOT-01 | Phase 10 | Pending |
| SNOT-02 | Phase 10 | Pending |
| SNOT-03 | Phase 10 | Pending |
| SNOT-04 | Phase 10 | Pending |
| SNAT-01 | Phase 12 | Pending |
| SNAT-02 | Phase 12 | Pending |
| SNAT-03 | Phase 12 | Pending |
| SADM-01 | Phase 11 | Pending |
| SADM-02 | Phase 11 | Pending |
| SADM-03 | Phase 11 | Pending |
| DEBT-01 | Phase 6 | Pending |
| DEBT-02 | Phase 6 | Pending |
| DEBT-03 | Phase 6 | Pending |

**Coverage:**
- v2.0 requirements: 30 total
- Mapped to phases: 30
- Unmapped: 0 ✓

---
*Requirements defined: 2026-04-02*
*Last updated: 2026-04-02 after roadmap creation (v2.0)*
