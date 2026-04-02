# Roadmap: Briq

## Milestones

- ✅ **v1.0 MVP** — Phases 1-5 (shipped 2026-04-02)
- 🚧 **v2.0 Slack Integration** — Phases 6-12 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-5) — SHIPPED 2026-04-02</summary>

- [x] Phase 1: Foundation (3/3 plans) — completed 2026-03-31
- [x] Phase 2: Core Bot Commands (4/4 plans) — completed 2026-04-01
- [x] Phase 3: Public Appreciation (4/4 plans) — completed 2026-04-01
- [x] Phase 4: Web Application (4/4 plans) — completed 2026-04-01
- [x] Phase 5: Pilot Hardening (4/4 plans) — completed 2026-04-02

</details>

### 🚧 v2.0 Slack Integration (In Progress)

**Milestone Goal:** Extend Briq to Slack with full command parity so organisations using Slack get the same appreciation experience as Teams users.

- [ ] **Phase 6: Slack Foundation** — Schema migrations, multi-workspace OAuth installation, Bolt skeleton, and v1 tech debt fixes
- [ ] **Phase 7: Identity Resolution** — Slack user ID to canonical Briq user bridge via email
- [ ] **Phase 8: Core Slash Commands** — Full command parity (/give, /status, /convert, /help) with ack-then-process and deduplication
- [ ] **Phase 9: Praise and Reaction Settlement** — /praise command, Block Kit praise cards, and reaction_added briq distribution
- [ ] **Phase 10: Onboarding and Community Summary** — Welcome DMs, first-briq notification, and daily anonymous summary scheduler
- [ ] **Phase 11: Admin Panel — Slack Configuration** — "Add to Slack" flow, channel config, and platform badges in web panel
- [ ] **Phase 12: Slack-Native Enhancements** — App Home personal dashboard, global shortcut, and message shortcut

## Phase Details

### Phase 6: Slack Foundation
**Goal**: A working Bolt server with multi-workspace OAuth installation is running, the database schema supports Slack-specific data, v1.0 tech debt is resolved, and the Teams scheduler is filtered to prevent future cross-platform bugs
**Depends on**: Phase 5
**Requirements**: SLAK-01, SLAK-02, SLAK-03, DEBT-01, DEBT-02, DEBT-03
**Success Criteria** (what must be TRUE):
  1. A Slack workspace admin can install the Briq bot via an "Add to Slack" button and the installation is stored per-workspace in the database
  2. When a workspace uninstalls the bot, the bot token for that workspace is revoked and deleted from the database
  3. The Teams bot scheduler only processes groups with `platform: 'teams'` — adding a Slack group does not trigger Teams-side scheduling
  4. The bot process starts cleanly, exposes a health check endpoint, and passes its own startup tests with the new schema in place
  5. `next build` completes without type errors (displayName fix), the first daily reset does not FK-fail (system user seed), and group activation registers cron jobs without requiring a bot restart
**Plans**: TBD

### Phase 7: Identity Resolution
**Goal**: Every Slack user ID is reliably resolved to a canonical Briq user via email, with cross-platform identity merging for users who exist on both Teams and Slack
**Depends on**: Phase 6
**Requirements**: SLAK-04, SLAK-05
**Success Criteria** (what must be TRUE):
  1. A Slack user's first interaction triggers an email lookup that either maps them to an existing Briq user or creates a new one, and the mapping is stored for all subsequent interactions
  2. A user who has a Teams account with the same email as their Slack account sees the same briq balance and history on both platforms
  3. `resolveCanonicalUserId` is independently unit-tested and returns a deterministic result for every documented input case including the email-unavailable scenario
**Plans**: TBD

### Phase 8: Core Slash Commands
**Goal**: Slack users can give, check, and convert briqs using slash commands that respond within 3 seconds and never double-award briqs on Slack retries
**Depends on**: Phase 7
**Requirements**: SCMD-01, SCMD-02, SCMD-03, SCMD-04, SCMD-05, SCMD-06
**Success Criteria** (what must be TRUE):
  1. User can give briqs via `/give` in Slack and the recipient sees an in-channel announcement and a DM confirming receipt
  2. User can check their own balance and daily allocation via `/status` — response is always ephemeral and private to the invoker
  3. User can convert received briqs to giveable via `/convert` and see the updated balance
  4. User can see all available commands via `/help`
  5. All four commands acknowledge within 3 seconds; a second submission of the same command (same trigger_id) is silently deduplicated and does not award briqs twice
**Plans**: TBD

### Phase 9: Praise and Reaction Settlement
**Goal**: Slack users can publicly praise a colleague, group members can amplify the praise with emoji reactions that award briqs, and the recipient receives a settlement DM when the praise window closes
**Depends on**: Phase 8
**Requirements**: SPRS-01, SPRS-02, SPRS-03, SPRS-04, SPRS-05, SPRS-06
**Success Criteria** (what must be TRUE):
  1. User can run `/praise @user for [reason]` in a Slack channel and a Block Kit praise card appears in the channel showing initiator, recipient, and reason
  2. Any group member can react with the briq emoji on the praise card and the recipient receives 1 briq per reaction
  3. The bot's own reactions on praise cards do not trigger briq awards
  4. Recipient receives a DM summarising total briqs received after the praise window closes
  5. Running `/praise` in a DM returns a friendly rejection message redirecting the user to a channel
**Plans**: TBD
**UI hint**: yes

### Phase 10: Onboarding and Community Summary
**Goal**: New Slack users are welcomed warmly on first interaction, recipients experience the distinctive first-briq moment, and the configured channel receives a daily anonymous community summary
**Depends on**: Phase 9
**Requirements**: SNOT-01, SNOT-02, SNOT-03, SNOT-04
**Success Criteria** (what must be TRUE):
  1. A user's first interaction with the bot triggers a welcome DM that arrives before any other response
  2. The first time a user receives briqs, they get a warm and distinctive DM that matches the emotional tone of the Teams equivalent
  3. A daily anonymous community summary is posted to the group's configured Slack channel at the scheduled time without attributing any activity to individuals
  4. Proactive DMs are delivered successfully using `conversations.open` without requiring any stored conversation reference
**Plans**: TBD

### Phase 11: Admin Panel — Slack Configuration
**Goal**: Admins can connect a Slack workspace to a Briq group from the web panel, configure which channel receives summaries, and see at a glance which platform each group is on
**Depends on**: Phase 10
**Requirements**: SADM-01, SADM-02, SADM-03
**Success Criteria** (what must be TRUE):
  1. Admin can click "Add to Slack" in the web panel, complete the OAuth flow, and see the workspace listed as connected to their group
  2. Admin can select which Slack channel receives the daily community summary from a dropdown populated with channels from the connected workspace
  3. Every group in the admin group list displays a platform badge (Teams or Slack) showing which platform it is configured for
**Plans**: TBD
**UI hint**: yes

### Phase 12: Slack-Native Enhancements
**Goal**: Slack users can access their personal briq dashboard in App Home and initiate giving or praise directly from Slack shortcuts without needing to remember command syntax
**Depends on**: Phase 11
**Requirements**: SNAT-01, SNAT-02, SNAT-03
**Success Criteria** (what must be TRUE):
  1. A user opening the Briq app in Slack's App Home tab sees their current balance per group and recent activity — no other user's data is visible
  2. A user can trigger the "Give a briq" global shortcut from anywhere in Slack, fill in a modal, and send a briq without typing a slash command
  3. A user can right-click any message, select "Praise this message" from the context menu, and have the praise modal pre-filled with the message context
**Plans**: TBD
**UI hint**: yes

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation | v1.0 | 3/3 | Complete | 2026-03-31 |
| 2. Core Bot Commands | v1.0 | 4/4 | Complete | 2026-04-01 |
| 3. Public Appreciation | v1.0 | 4/4 | Complete | 2026-04-01 |
| 4. Web Application | v1.0 | 4/4 | Complete | 2026-04-01 |
| 5. Pilot Hardening | v1.0 | 4/4 | Complete | 2026-04-02 |
| 6. Slack Foundation | v2.0 | 0/? | Not started | - |
| 7. Identity Resolution | v2.0 | 0/? | Not started | - |
| 8. Core Slash Commands | v2.0 | 0/? | Not started | - |
| 9. Praise and Reaction Settlement | v2.0 | 0/? | Not started | - |
| 10. Onboarding and Community Summary | v2.0 | 0/? | Not started | - |
| 11. Admin Panel — Slack Configuration | v2.0 | 0/? | Not started | - |
| 12. Slack-Native Enhancements | v2.0 | 0/? | Not started | - |
