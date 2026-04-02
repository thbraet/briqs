# Project Research Summary

**Project:** Briq — peer appreciation platform (v1.0 Teams + v2.0 Slack integration)
**Domain:** Multi-platform bot + companion web application (social recognition with virtual currency)
**Researched:** 2026-03-31 (Teams v1.0), 2026-04-02 (Slack v2.0 additions)
**Confidence:** HIGH

---

## Note on Scope

This summary covers two research cycles:

- **v1.0 (Teams):** Research completed 2026-03-31. Teams bot is shipped; findings are the authoritative baseline.
- **v2.0 (Slack):** Research completed 2026-04-02. This is the active planning scope. Sections below focus on the Slack integration milestone while preserving the v1 findings where still relevant.

---

## Executive Summary

Briq v2.0 adds Slack as a second platform on top of a shipped Teams v1.0 bot. The core appreciation economy (give/convert/praise/daily-summary) is already platform-agnostic and lives in `@briqs/services` — it does not change for Slack. The integration work is building a new `apps/slack-bot` application using Slack's Bolt for JavaScript framework (`@slack/bolt` 4.x) that routes Slack interactions through the same service layer. The existing monorepo structure (separate apps, shared packages) is architecturally correct for this; the integration is additive.

The recommended approach is to treat the Slack bot as a parallel entry point with its own OAuth installation flow, Block Kit message templates, and identity resolution layer. All business logic remains untouched. The primary new work is: (1) a Slack OAuth installation flow with per-workspace bot token storage, (2) a `UserPlatformId` bridge table that maps Slack user IDs to canonical `User.id` values via email, (3) Block Kit message templates written from scratch (Adaptive Cards do not convert — there is no tool), and (4) five schema changes supporting Slack-specific concepts. The Slack bot deploys as a separate Railway service sharing the existing PostgreSQL database.

The two highest-risk areas are the 3-second Slack response deadline and the identity mapping layer. Every Slack command handler must acknowledge within 3 seconds and defer actual work asynchronously — missing this causes Slack retries which will double-award briqs, a critical correctness failure for a currency system. The identity bridge must be built and tested before any command handler is written: Slack user IDs are workspace-scoped (not globally unique), must always be stored paired with a `team_id`, and must be resolved to the canonical `User.id` via the email bridge on first interaction.

---

## Key Findings

### Recommended Stack

**v1.0 Teams stack (shipped, unchanged):** Node 22 + TypeScript 5.x + `@microsoft/teams.apps` 2.0.x + Prisma 7 + PostgreSQL 16 + Next.js 15 + Auth.js v5 + shadcn/ui + Tailwind 4 + pnpm + Turborepo 2.9.1. See CLAUDE.md for the authoritative record.

**v2.0 Slack additions:** The integration adds exactly two new direct dependencies to the new `apps/slack-bot` package: `@slack/bolt` ^4.6.0 and `@slack/web-api` ^7.15.0. Nothing in the existing stack changes.

**Core technologies (Slack additions):**
- `@slack/bolt` 4.x: Slack bot framework — the only non-deprecated Slack bot option; handles request signature verification, OAuth, command routing, Events API subscription, and 3-second ack pattern
- `@slack/web-api` 7.x: Typed Web API client — used directly for `chat.postMessage`, `conversations.open`, `users.info`; ships inside Bolt but install separately for named types
- `ExpressReceiver` (HTTP mode): Production-safe Bolt receiver — Socket Mode is capped at 10 WebSocket connections and has documented failure on Railway; HTTP mode is Slack's recommendation for distributed apps
- Prisma `SlackInstallation` model: Per-workspace bot token storage — Bolt's `InstallationStore` interface backed by existing PostgreSQL; no Redis needed

**What not to add:** `@slack/rtm-api` (deprecated), Socket Mode for production, `slack-block-builder` (third-party), separate Redis for token storage, `passport-slack` (unrelated to admin auth).

### Expected Features

The Teams feature set maps cleanly to Slack's interaction model. The only net-new infrastructure is the Slack OAuth app installation flow.

**Must have (table stakes — command parity):**
- Slack OAuth app installation with DB-backed `InstallationStore` — foundation for all other features; without this, no workspace can use the bot
- User identity mapping (Slack user ID + team_id → canonical `User.id` via email) — cross-cutting prerequisite; required before any command handler
- `/give @user [amount] [reason]` — Block Kit ephemeral acknowledgment + in-channel announcement + recipient DM via `conversations.open`
- `/status` — ephemeral balance display; always private to the invoker
- `/convert` — ephemeral balance conversion; personal operation
- `/help` — ephemeral command reference
- `/praise @user [reason]` — in-channel Block Kit praise card + `reaction_added` event subscription for briq settlement
- Emoji reaction → briq gifting — Events API `reaction_added` subscription; replaces Teams' activity handler
- Daily anonymous community summary — cron + `chat.postMessage`; same anonymisation layer as Teams
- Welcome DM on install / first interaction — cold-start problem is platform-universal
- Admin web panel Slack tab — "Add to Slack" button, channel configuration, group platform badges

**Should have (Slack-native differentiators — after parity is validated):**
- App Home personal dashboard (`app_home_opened` → `views.publish`) — balance + history without leaving Slack; no Teams equivalent; high user value
- "Give a briq" global shortcut — modal with user picker; reduces friction for users who forget `/give`
- "Praise this message" message shortcut — context-aware praise from any message's context menu; no Teams equivalent

**Defer to v3+:**
- Slack Connect (cross-workspace appreciation) — requires cross-org identity and economy scoping
- Slack Enterprise Grid support — no enterprise customers yet; adds token management complexity
- Cross-platform groups (same group spanning Teams + Slack users) — requires unified notification routing

**Never build (anti-features — unchanged from v1):**
Leaderboards, streaks, "you haven't given today" reminders, public individual point totals, Reacji Channeler-style auto-forward of individual recognitions, balance display in user profiles.

### Architecture Approach

The v1.0 monorepo structure already achieves the right separation. `@briqs/services` accepts plain string `User.id` values with no platform awareness — it works for Slack without modification. A new `apps/slack-bot/` is added as an independent app mirroring `apps/bot/`'s structure (same TypeScript, Vitest, `tsx` for dev, Railway deployment). Five schema changes land in `packages/db`: three new tables and a `platform` discriminator on two existing tables. The Teams scheduler needs one filter addition (`platform: 'teams'`) before Slack groups are created.

**Major components (v2 additions):**
1. `apps/slack-bot` — Bolt-based application: command handlers, event handlers (reaction_added, app_home_opened), identity resolution, installation store, scheduler for Slack groups; deploys as separate Railway service
2. `apps/slack-bot/src/identity/resolve.ts` — `resolveCanonicalUserId(slackUserId, teamId, client)` — looks up `UserPlatformId`, falls back to `users.info` email bridge; prerequisite for all command handlers
3. `apps/slack-bot/src/installation/store.ts` — Bolt `InstallationStore` backed by `SlackInstallation` table; required for multi-workspace token management from the first commit
4. `packages/db` schema migrations — 5 changes: `UserPlatformId`, `SlackInstallation`, `SlackConversation` (new tables); `platform` enum field on `Group` and `PraiseMessage` (modified)
5. `apps/web` admin Slack tab — "Add to Slack" OAuth entry point, Slack channel configuration, group platform badges

**Key architectural decisions:**
- Separate scheduler per platform — `apps/slack-bot` runs its own cron for Slack groups; `apps/bot` filters to `platform: 'teams'` groups only; no cross-process communication
- Separate `SlackConversation` table (not extending `UserConversation`) — avoids touching Teams records; lower migration risk
- One Slack workspace = one Briq group for v2 — cross-platform group membership deferred to v3; keeps admin UX and notification routing simple
- HTTP mode for production, Socket Mode for local development — mirrors Teams dev tunnel / production pattern

**Build order mandated by architecture dependencies:**
Schema migrations → Platform filter in Teams scheduler → Slack bot skeleton + OAuth installation → Identity resolution layer → Core commands → DM notification layer → Praise + reactions → Onboarding → Slack scheduler → Admin web panel Slack tab

### Critical Pitfalls

**v2.0 Slack (new):**

1. **3-second response deadline causing duplicate briq awards (S2)** — Acknowledge immediately with `ack()` before any DB access; defer actual work via `respond()`; deduplicate by `trigger_id` with 10-minute TTL. This is the highest-probability correctness failure if not addressed from the first command handler.

2. **Slack user IDs are workspace-scoped, not globally unique (S1)** — Always store Slack user IDs paired with `team_id`. Implement `UserPlatformId` bridge table before writing any command handler. Email is the cross-platform bridge. Never use a Slack user ID as `User.id`.

3. **Multi-workspace token architecture from day one (S4)** — Implement Bolt's `InstallationStore` interface backed by `SlackInstallation` table from the first commit. Hardcoding a single `.env` token breaks at the second workspace installation with no recovery path short of reinstallation.

4. **Bot's own reactions triggering the appreciation flow (S6)** — Filter `reaction_added` events: discard if `event.user === botUserId`. Only process reactions on messages whose `ts` appears in `PraiseMessage`. Handle missing `item_user` gracefully (absent for bot-posted messages — do not crash).

5. **Duplicate event delivery from Slack's retry mechanism (S7)** — Store processed `event_id` values with 10-minute TTL. Acknowledge events with HTTP 200 before processing — this stops retries. Check `X-Slack-Retry-Num` header as a secondary defence.

**v1.0 Teams (still apply):**

6. **Wrong SDK** — `botbuilder` is archived; check `package.json` before writing bot logic. (Already resolved in v1; recorded as reference.)

7. **Privacy violation through server-side over-fetching** — Every API endpoint applies server-side data minimisation unconditionally. Automated cross-user privacy tests must run on every commit. (Enforced in v1; must carry forward to any new Slack-specific endpoints.)

8. **Gamification creep** — Apply the gate at every feature review: "Does this feature tell any user anything about how they compare to another user?" If yes, do not build it. Applies to App Home design, community summary format, and all Slack-specific notifications.

---

## Implications for Roadmap

The build order is driven by hard dependencies: schema before commands, identity bridge before any economy-touching command, OAuth installation before any real workspace can test. The Slack bot is built strictly bottom-up.

### Phase 1: Database Schema Migration and Slack Bot Skeleton

**Rationale:** Everything else depends on this. The five schema changes must land before the Slack bot can write a single row. The Teams scheduler must be filtered before any Slack groups exist (prevents future cross-platform scheduling bugs). The Bolt skeleton with `InstallationStore` establishes the operational baseline and ensures multi-workspace tokens are correctly architected from day one.
**Delivers:** Prisma migrations for `UserPlatformId`, `SlackInstallation`, `SlackConversation`, `platform` field on `Group`, `platform` field on `PraiseMessage`. Teams bot scheduler filter (`platform: 'teams'`). Working Bolt server with ExpressReceiver, DB-backed `InstallationStore`, health check endpoint, `app_uninstalled` + `tokens_revoked` lifecycle handlers.
**Avoids:** Pitfalls S4 (token architecture), S5 (token rotation decision — explicitly do not enable), S10 (uninstall lifecycle), S15 (signature verification via Bolt default).
**Research flag:** Standard patterns. Bolt `InstallationStore` interface is fully documented; Prisma migration patterns are established. No research needed before this phase.

### Phase 2: Identity Resolution Layer

**Rationale:** `resolveCanonicalUserId` is a cross-cutting concern required by every command handler that touches the economy. Building this as a standalone, tested module before any command handler prevents platform-ID bugs from propagating through the entire command layer. Doing this as its own phase (not bundled with commands) reduces integration surface area and makes the first commands much easier to validate.
**Delivers:** `resolveCanonicalUserId(slackUserId, teamId, client)` — looks up `UserPlatformId`, falls back to `users.info` email bridge, creates `UserPlatformId` record on first resolution. Fully unit-tested in isolation. Explicit handling for the case where `users:read.email` returns no email (enterprise workspace restriction).
**Uses:** `@slack/web-api` `users.info` + `users.lookupByEmail`; Prisma `UserPlatformId` table; `users:read.email` scope.
**Avoids:** Pitfalls S1 (workspace-scoped IDs), S14 (scope decision: one workspace = one group for v2, documented explicitly).
**Research flag:** Needs attention on email availability. Some enterprise Slack workspaces restrict `users:read.email` via admin policy. The fallback for email-unavailable scenarios needs a documented decision before this module is built.

### Phase 3: Core Slash Commands

**Rationale:** With the identity bridge solid, all five commands can be built in dependency order: `/status` and `/help` first (no identity side effects and no economy writes — fast to validate), then `/give` and `/convert` (identity resolution + economy writes + recipient DM), then `/praise` separately because it requires Block Kit card design, `PraiseMessage` creation, and a distinct reaction settlement flow. All handlers must use ack-then-process from the first command written.
**Delivers:** `/status`, `/help`, `/give`, `/convert` slash commands with Block Kit responses. Ephemeral vs in-channel response strategy locked per command. Recipient DM via `conversations.open` + `chat.postMessage`. Deduplication by `trigger_id`. DM delivery as best-effort with ephemeral fallback for blocked DMs.
**Avoids:** Pitfalls S2 (3-second timeout / duplicate awards), S8 (command name conflicts — register both `/give` and `/briq give`), S13 (ephemeral vs in-channel consistency), S3 (DM open-before-send pattern).
**Research flag:** Standard patterns. Bolt slash command handlers with ack/respond are well-documented. No additional research needed.

### Phase 4: Praise Command and Reaction Settlement

**Rationale:** The praise flow is architecturally distinct — it posts an in-channel Block Kit card, subscribes to `reaction_added` events, stores `PraiseMessage` records with Slack-specific identifiers, and settles reactions into briq awards. Isolating this as its own phase ensures the simpler commands are validated before adding reaction-event complexity.
**Delivers:** `/praise` command with in-channel Block Kit card; `reaction_added` event handler wired to `recordReactionBriq`; bot-reaction filter (`event.user !== botUserId`); `PraiseMessage` stored with Slack `ts` + `channelId`; praise settlement DMs; deduplication by `event_id`.
**Avoids:** Pitfalls S6 (bot's own reactions), S7 (duplicate event delivery), S11 (Block Kit vs Adaptive Cards — separate implementations from day one).
**Research flag:** Standard patterns. `reaction_added` event payload structure is fully documented. Correctness (pitfall prevention) is the challenge, not API research.

### Phase 5: Scheduler and Community Summary

**Rationale:** Daily community summary and daily reset depend on working commands (to know the core feature set is correctly implemented) and group-to-channel configuration. The Slack bot runs its own scheduler filtered to `platform: 'slack'` groups.
**Delivers:** Daily reset scheduler for Slack groups; daily anonymous community summary posted to configured channel; separate cron instance from Teams scheduler; rate-limited DM delivery for notification fan-out.
**Avoids:** Pitfall S9 (rate limits — stagger delivery; respect `Retry-After`), Architecture anti-pattern 6 (separate schedulers per platform — already enforced by Phase 1 platform filter).
**Research flag:** Confirm `node-cron` job isolation when both bot processes run in the same Turborepo project (no prior art in existing codebase).

### Phase 6: Admin Web Panel — Slack Configuration

**Rationale:** Admin UI updates (Slack workspace tab, "Add to Slack" button, channel selector, group platform badges) are required for operators to configure Slack groups in production, but they don't block bot command validation during development. The Slack bot can be manually configured via environment variables and database records during internal testing.
**Delivers:** "Add to Slack" OAuth button and callback handler in `apps/web`; Slack channel configuration per group; group list platform badges; installation status display; `packages/api` Slack group config endpoints.
**Research flag:** Needs design work. The Next.js App Router route for the Slack OAuth callback (`/slack/oauth_redirect`) must be designed against Auth.js v5's route handling — the exact integration point is not established pattern.

### Phase 7: Slack-Native Enhancements

**Rationale:** App Home and shortcuts are genuinely additive — they don't block command parity validation and have no Teams equivalent. Moving them last lets the core appreciation loop be validated before investing in Slack-specific UX improvements.
**Delivers:** App Home personal dashboard (`app_home_opened` → `views.publish` with Block Kit balance + history); "Give a briq" global shortcut (modal with `users_select`); "Praise this message" message shortcut (context-aware praise from message context menu).
**Avoids:** Anti-feature traps — App Home must show only the invoking user's stats; no leaderboards, no comparison data, no relative standings.
**Research flag:** Standard patterns. App Home and shortcut APIs are fully documented Slack surfaces.

### Phase Ordering Rationale

- Schema-first is mandatory — Prisma migrations must run before any Slack bot writes data; no exceptions.
- Identity resolution before commands — a command handler without a working identity bridge produces incorrect economy operations; building the bridge as an independent tested module first is lower risk.
- Commands before scheduler — the community summary posts appreciation activity; that activity must work first.
- Admin UI after bot commands — the bot can be manually tested with environment variables before the web panel is built; this avoids building a UI for features that aren't validated yet.
- Enhancements last — they add Slack-native UX value but don't block the core appreciation loop.

### Research Flags

Phases needing attention before or during planning:

- **Phase 2 (Identity):** Enterprise Slack workspace email restriction — document fallback behaviour when `users:read.email` returns no email; this is a product decision with admin-onboarding implications.
- **Phase 5 (Scheduler):** `node-cron` isolation with two bot processes in the same Turborepo build — confirm no shared state or double-execution risk.
- **Phase 6 (Admin panel):** Slack OAuth callback route in Next.js App Router — exact route design and Auth.js v5 interaction needs scoping before implementation.

Phases with standard patterns (skip research-phase):

- **Phase 1 (Skeleton):** Bolt `ExpressReceiver` + `InstallationStore` is the documented multi-workspace production pattern.
- **Phase 3 (Commands):** Bolt slash command ack/respond pattern is well-documented and stable.
- **Phase 4 (Praise/Reactions):** `reaction_added` handling is fully documented; challenge is correctness logic, not API research.
- **Phase 7 (Enhancements):** App Home and shortcuts are fully documented Slack surfaces.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack (Slack additions) | HIGH | `@slack/bolt` 4.6.0 and `@slack/web-api` 7.15.0 confirmed on npm; HTTP mode over Socket Mode confirmed via Railway engineering blog and Slack official docs; all package versions verified against npm registry |
| Features | HIGH | All Slack APIs confirmed against official Slack docs; Teams→Slack feature mapping verified; competitor landscape reviewed (HeyTaco, Bonusly, Karma) |
| Architecture | HIGH | Direct codebase inspection of existing service signatures confirms zero changes to `@briqs/services`; `UserPlatformId` email-bridge is a standard multi-platform identity pattern; Bolt `InstallationStore` interface verified in official docs |
| Pitfalls | HIGH | All Slack-specific pitfalls sourced from official Slack docs or verified community sources; 3-second deadline and multi-workspace token architecture are particularly high-confidence failure modes |

**Overall confidence:** HIGH

### Gaps to Address

- **Email availability in enterprise Slack:** Some enterprise workspaces restrict `users:read.email` via admin policy. The `resolveCanonicalUserId` function needs a documented fallback for when email is unavailable (display-name-only provisional match, or require admin pre-provisioning). This is a planning-time decision with UX implications — needs resolution before Phase 2 design.

- **Token rotation decision:** Must be explicitly decided before any workspace installs the app (enabling token rotation is a one-way door — Pitfall S5). Recommendation: do not enable for v2; document rationale in the bot's configuration.

- **Slash command name collision strategy:** Both `/give` (primary, user-friendly) and `/briq give` (fallback for collision scenarios) should be registered from day one. Confirm Slack allows both to be registered in the same app manifest before Phase 3 design.

- **Cross-platform group scope explicitly locked:** Architecture recommendation is "one workspace = one group" for v2. This must be captured in the group creation wizard to prevent admins from accidentally creating cross-platform groups before the identity bridge supports it.

**v1.0 open gaps (still unresolved, carry forward):**

- Praise reaction window duration — configurable per group; design decision required before Phase 4.
- Daily allocation amount (X briqs/day) — configurable per group; pilot calibration parameter.
- `@auth/prisma-adapter` v1.x + Prisma 7 compatibility — verify at install time before writing any session persistence code.

---

## Sources

### Primary (HIGH confidence)

**Slack (v2.0 research):**
- [Bolt for JavaScript — Official Docs](https://docs.slack.dev/tools/bolt-js/) — Framework overview, ExpressReceiver, command handling, installationStore interface
- [@slack/bolt on npm](https://www.npmjs.com/package/@slack/bolt) — v4.6.0 confirmed
- [@slack/web-api on npm](https://www.npmjs.com/package/@slack/web-api) — v7.15.0 confirmed
- [Authenticating with OAuth — Bolt JS](https://docs.slack.dev/tools/bolt-js/concepts/authenticating-oauth/) — InstallationStore interface, storeInstallation/fetchInstallation/deleteInstallation
- [Comparing HTTP and Socket Mode — Slack](https://docs.slack.dev/apis/events-api/comparing-http-socket-mode/) — HTTP recommended for production; Socket Mode 10-connection cap
- [reaction_added event — Slack](https://docs.slack.dev/reference/events/reaction_added/) — Event structure, item.ts, item_user absence for bot messages
- [App Home — Slack Developer Docs](https://docs.slack.dev/surfaces/app-home/) — views.publish, app_home_opened event
- [Implementing Shortcuts — Slack Developer Docs](https://docs.slack.dev/interactivity/implementing-shortcuts/) — Global and message shortcut patterns
- [Microsoft Entra ID and Slack Provisioning — Microsoft Learn](https://learn.microsoft.com/en-us/entra/identity/saas-apps/slack-provisioning-tutorial) — Email as cross-platform bridging attribute
- Briq codebase (direct inspection) — `packages/services/`, `packages/db/prisma/schema.prisma`, `apps/bot/src/` — service signatures confirmed platform-agnostic

**Teams (v1.0 research — unchanged):**
- [Microsoft Learn — Bots in Teams](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/build-a-bot) — SDK selection; Bot Framework SDK deprecation
- [microsoft/teams.ts GitHub](https://github.com/microsoft/teams.ts) — Package names and v2.0.6 release date
- [Auth.js — Microsoft Entra ID provider](https://authjs.dev/getting-started/providers/microsoft-entra-id) — Auth.js v5 Entra ID integration
- [microsoft/botframework-sdk GitHub](https://github.com/microsoft/botframework-sdk) — Archived status confirmed
- [Microsoft Learn — Multi-tenant bot deprecation](https://learn.microsoft.com/en-us/answers/questions/2282177/what-impact-will-the-deprecation-of-multi-tenant-c) — Deprecated July 2025

### Secondary (MEDIUM confidence)

- [Railway + Slack Socket Mode failure — Railway Engineering Blog](https://blog.railway.com/p/slack-overflow) — Socket Mode unreliable on Railway; HTTP mode required
- [Bolt JS GitHub releases](https://github.com/slackapi/bolt-js/releases) — v4.6.0 release date; actively maintained
- [Voitanos — Teams SDK Evolution 2025](https://www.voitanos.io/blog/microsoft-teams-sdk-evolution-2025/) — SDK landscape and deprecation timeline
- [9 Best Slack Employee Recognition Apps 2025 — Springworks](https://www.springworks.in/blog/best-slack-employee-recognition-apps/) — Competitor interaction pattern analysis
- [Node.js ORMs in 2025 — thedataguy.pro](https://thedataguy.pro/blog/2025/12/nodejs-orm-comparison-2025/) — Prisma 7 engine change
- [makerkit.dev — Drizzle vs Prisma 2026](https://makerkit.dev/blog/tutorials/drizzle-vs-prisma) — ORM tradeoff analysis

### Tertiary (LOW confidence — needs pilot data)

- Daily allocation amount (X briqs/day) — no industry research basis; pilot calibration required
- Praise reaction window duration — no precedent found; product decision required

---

*Research completed: 2026-04-02 (v2.0 Slack addition)*
*Previous research: 2026-03-31 (v1.0 Teams)*
*Ready for roadmap: yes*
