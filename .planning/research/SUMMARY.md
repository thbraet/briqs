# Project Research Summary

**Project:** Briq — peer appreciation platform
**Domain:** Microsoft Teams bot + companion web application (social recognition with virtual currency)
**Researched:** 2026-03-31
**Confidence:** HIGH

## Executive Summary

Briq is a peer appreciation platform built as a Teams bot with a Next.js companion web app. The category is well-understood: social recognition platforms using chat-native slash commands and a virtual token economy are proven products (Bonusly, HeyTaco, Kudos). The recommended approach is to build on Microsoft's new Teams SDK (`@microsoft/teams.apps` v2, released November 2025) — the only non-deprecated option for new Teams bot development — backed by PostgreSQL with a ledger-based data model, and a Next.js 15 admin/stats web app secured with Auth.js v5 and Microsoft Entra ID. The monorepo separates the bot, web app, and shared service layer cleanly, and the architecture patterns are well-documented in official Microsoft sources.

The key technical risks fall into two categories. The first is the Teams SDK landscape: the Bot Framework SDK (`botbuilder`) was archived December 2025, TeamsFx deprecated September 2025, and most online tutorials still reference both. Starting on the wrong SDK means a full bot transport rewrite before launch. The second category is currency correctness: because briqs function as a virtual token economy, duplicate awards from Teams request retries and supply inflation from non-atomic conversions are trust-destroying bugs far cheaper to prevent in Phase 1 than to recover from in a live pilot. Both require architectural decisions — idempotency keys, ledger model, correct SDK — that cannot be safely retrofitted.

Briq's core product identity is its deliberate anti-gamification stance. Every competitor examined defaults to leaderboards, streaks, and public point totals. Research confirms these mechanics erode intrinsic motivation and create exclusion. Briq's absence of comparison features is not a gap — it is the differentiator. This constraint must be enforced as a written acceptance criterion at every feature review, because product instincts trained on consumer apps will reach for gamification patterns automatically. The platform also introduces two features with no competitor equivalent: the received-to-giveable conversion mechanic (which makes generosity self-reinforcing without supply inflation) and the `/praise` command with emoji-reaction settlement (which turns passive team reactions into micro-giving acts).

---

## Key Findings

### Recommended Stack

The Teams SDK ecosystem has one correct current choice: `@microsoft/teams.apps` v2.0.x running on Node.js 22 LTS with TypeScript 5.x. The Bot Framework SDK and TeamsFx are both gone. The companion web app is Next.js 15 (App Router, React 19), Auth.js v5 with the `MicrosoftEntraID` provider, Prisma 7 ORM (pure TypeScript engine, serverless-safe), and PostgreSQL 16. The bot server must run on persistent compute (Azure App Service or Railway) — not Vercel serverless — because Teams requires HTTP responses within 5 seconds and cold starts on consumption plans exceed this threshold. The web app has no cold-start sensitivity and deploys to Vercel cleanly.

**Core technologies:**
- `@microsoft/teams.apps` v2.0.x: Teams bot core — the only non-deprecated SDK; handles slash commands, message reactions, proactive DMs, Adaptive Cards, and SSO
- Node.js 22 LTS + TypeScript 5.x: bot server runtime — Microsoft's official recommendation; LTS lifecycle covers the project
- Next.js 15 + React 19: web app — App Router native; best ecosystem fit for Auth.js + Prisma + shadcn/ui
- PostgreSQL 16 + Prisma 7: database — ACID transactions are mandatory for a briq ledger; Prisma 7 pure TypeScript engine is safe for the Next.js serverless web app
- Auth.js v5 with `MicrosoftEntraID` provider: web app auth — ties Teams user IDs to web sessions using the same Microsoft identity; critical for linking bot identity to dashboard identity
- shadcn/ui + Tailwind CSS 4.x: UI — zero runtime overhead; standard for Next.js admin dashboards
- Azure Bot Service (mandatory, managed): all Teams bot traffic routes through this regardless of where bot code is hosted; an Azure Bot resource is required for the Microsoft App ID and App Password

**What not to use:** `botbuilder` (archived), `@microsoft/teamsfx` (deprecated), multi-tenant bot registrations in Azure (deprecated July 2025), in-memory conversation reference stores, TypeORM, Adaptive Cards JSON by hand.

### Expected Features

All features in PROJECT.md are confirmed correct scope based on direct competitor analysis (Bonusly, HeyTaco, Kudos, Workhuman) and industry research. No competitor offers the received-to-giveable conversion mechanic or emoji-reaction praise settlement. Privacy-first architecture (no user can ever see another's balance or history) is genuinely rare in the category.

**Must have (table stakes):**
- `/give` command — the primary product action; recognition must live where work happens
- Recipient notification (private DM) — giving without feedback destroys the loop
- Daily briq allocation (replenishing, expires daily) — scarcity makes giving meaningful
- `/status` command — users need to know their position before acting
- `/help` command — in-context onboarding; adoption depends on this
- Admin panel (web): group creation, user management, channel configuration, summary timing
- Multi-group support — real org users belong to multiple teams; group-scoped balances required
- Graceful error handling throughout — wrong syntax, zero balance, unknown user need clear responses
- Onboarding and welcome flow — cold-start kills adoption without this

**Should have (Briq-specific differentiators):**
- `/praise` command with emoji-reaction settlement — public appreciation layer; unique in market; community warmth without individual comparison
- `/convert` command (received → giveable, 1:1) — philosophically central; no competitor offers this; supply-safe by design
- Daily anonymous community summary — aggregate warmth signal; anonymised by hard constraint, not setting
- "First briq received" moment as a distinct, warm UX event — most critical activation event
- Privacy-first as hard server-side constraint — genuine rarity in the category
- Custom briq emoji per group — low effort, high identity value
- Store threshold notification infrastructure — forward-compatible; fires even with no store in v1

**Defer (v2+):**
- Briq store and gift redemption — premature before giving behaviour is validated
- Values/reason tagging — free-form text in v1; structured tags emerge from pilot usage data
- Slack integration — Teams-first; Slack follows once the pattern is proven
- Admin aggregate analytics — useful only after pilot cohort exists
- AI recognition coaching — requires recognition volume that does not exist in v1

**Never build (anti-features):**
Leaderboards, streaks, "you haven't given today" reminders, anonymous giving, public individual point totals, performance review integration, cash or cash-equivalent redemption, bulk or automated giving, point expiry on received balance, external advertising.

### Architecture Approach

The system is a monorepo with two independently deployable applications (Teams bot server and Next.js web app) sharing a service layer and a single PostgreSQL database. All state-mutating commands follow the ledger pattern with idempotency guards. The bot adapter layer is kept deliberately thin: handlers parse context and call service methods; all business rules live in `packages/services`. The shared REST API runs in the same process as the bot in Phase 1 and can be extracted without touching business logic at Phase 3+. The monorepo uses pnpm workspaces with Turborepo.

**Major components:**
1. Teams bot (`apps/bot`) — activity handler, command router (`/give`, `/praise`, `/status`, `/convert`, `/help`), reaction handler, notification service with `ConversationReference` store, in-process cron scheduler; deployed on Azure App Service or Railway
2. Shared packages (`packages/services`, `packages/db`, `packages/api`) — BriqService, GroupService, NotificationService, SchedulerService; Prisma ledger schema and migrations; REST API routes — all shared via monorepo imports
3. Web application (`apps/web`) — Next.js 15 App Router; admin panel and personal stats dashboard; Auth.js v5 Entra ID SSO; no direct DB access (goes through REST API); deployable on Vercel

**Key patterns mandated by research:**
- Conversation Reference Store: persist `ConversationReference` on every turn; upsert so serviceUrl stays fresh; never assume it exists before checking
- Activity-based command dispatch: match `activity.text` prefix; all commands are single-turn; multi-turn dialogs explicitly excluded by Microsoft Teams UX guidance
- Reaction-tracked praise: bot posts the praise Adaptive Card (not the user); only reactions on bot messages trigger events
- Ledger model: every briq movement is a ledger entry; current balance always derived from ledger; economy invariant testable as an automated assertion

**Build order mandated by architecture dependencies:**
Database schema → service layer → bot adapter + handler skeleton → core commands (`/give`, `/status`, `/help`, `/convert`) → reaction handler + praise flow → notification service → scheduler → REST API → web app

### Critical Pitfalls

1. **Wrong SDK (Bot Framework SDK instead of `@microsoft/teams.apps`)** — The most likely mistake. `botbuilder` is archived with no security patches since December 2025. Most tutorials still reference it. Check `package.json` before writing a single line of bot logic. Warning signs: imports from `botbuilder`, `botbuilder-teams`, or `@microsoft/teamsfx`.

2. **Teams response timeout causing duplicate briq awards** — Teams retries bot requests that don't respond within 15 seconds; retries are indistinguishable from new requests. Two defences required together from Phase 1: store and check incoming `activity.id` in a deduplication table before processing any state-mutating command; and acknowledge the activity immediately before performing database writes (respond-first, act-async).

3. **Proactive messaging failing silently at the "first briq received" moment** — The bot cannot DM a user who has never interacted with it in personal scope unless org-wide installation or Graph API pre-installation is configured. This silently fails, destroying the platform's most critical activation event. Must be resolved in admin onboarding design before Phase 2, not discovered at pilot.

4. **Privacy violation through server-side over-fetching** — API responses returning full user objects with client-side filtering are never acceptable for privacy-critical fields. Every endpoint applies server-side data minimisation unconditionally. Automated cross-user privacy tests (log in as User A, assert no User B data in any response) must run on every commit.

5. **Briq economy inflation from non-atomic ledger operations** — Implementing the received → giveable conversion as two separate UPDATE statements creates race conditions that generate briqs from nothing. Use atomic database transactions for all balance mutations; model the economy as a ledger, not mutable balance fields; write the economy invariant as an automated test that runs on every commit.

6. **Gamification creep** — Features that individually seem harmless (naming top givers in the summary, a streak counter, a threshold notification phrased in relative terms) accumulate into competitive dynamics. Apply an explicit gate at every feature review: "Does this feature tell any user anything about how they compare to another user?" If yes, do not build it. This is a standing criterion for all phases.

---

## Implications for Roadmap

The build order is dictated by architecture dependency, not preference. The database schema is the foundation; the service layer depends on it; the bot commands depend on the service layer; the web app depends on the REST API which depends on the service layer. Grouping along these dependency lines produces five natural phases.

### Phase 1: Foundation — SDK, Ledger Data Model, and Economy Infrastructure

**Rationale:** The SDK choice, ledger model, idempotency pattern, and privacy constraints are all load-bearing decisions that cannot be retrofitted. All four of the "must be in Phase 1" pitfalls (wrong SDK, duplicate awards, economy inflation, privacy violation) have their prevention root here. This phase has no user-visible feature output, but skipping it or doing it wrong means rewriting before launch.

**Delivers:** Monorepo skeleton (pnpm workspaces, Turborepo); `@microsoft/teams.apps` v2 bot adapter wired to Express; PostgreSQL ledger schema (users, groups, group_membership, transactions, conversation_references, activity_dedup); Prisma 7 migrations; BriqService, GroupService service layer; idempotency guard pattern established; economy invariant test (automated, runs on every commit); privacy test scaffold; Azure Bot Service registration complete (single-tenant).

**Addresses:** Daily allocation system (data model); received balance tracking (schema); conversion mechanic (schema); multi-group support (schema); activity deduplication infrastructure.

**Avoids:** Wrong SDK; duplicate awards (idempotency table); economy inflation (ledger not balance fields); privacy violation (server-side data minimisation baked into service layer from day one).

**Research flag:** Standard patterns. Prisma 7 ledger schema is established SQL practice; pnpm + Turborepo monorepo setup is well-documented. No additional research needed before this phase.

---

### Phase 2: Core Bot Commands and Notification Architecture

**Rationale:** With the correct foundation, implement the commands that constitute the primary product surface and the notification system that closes the appreciation loop. The proactive messaging architecture — and specifically the "first briq received" problem — must be solved here before any user receives a briq.

**Delivers:** `/give` command (parse, validate, ledger entry, idempotency check, confirmation); `/status` command; `/help` command; `/convert` command; NotificationService with `ConversationReference` persistence (upsert on every turn); recipient DM notification on `/give`; "first briq received" warm Adaptive Card (distinct from generic system notification); onboarding welcome DM and guided first give nudge; store threshold notification infrastructure (balance check + once-per-day rate limit + DM, without requiring a live store).

**Addresses:** `/give`, `/status`, `/help`, `/convert` commands; recipient notification; first-briq-received moment; onboarding flow; store threshold notification infrastructure.

**Avoids:** Proactive messaging gap (conversationReference store and org-wide install / Graph API pre-installation strategy must be decided and tested against a fresh user account that has never messaged the bot).

**Research flag:** Needs phase research. The proactive install path via Graph API (`TeamsAppInstallation.ReadWriteForUser.All`) requires admin consent flow testing against current Microsoft Learn documentation. The implementation pattern for org-wide bot pre-installation in the Teams SDK v2 has limited examples and should be verified before Phase 2 design is finalised.

---

### Phase 3: Public Appreciation — /praise and Community Features

**Rationale:** The `/praise` command is the highest-complexity bot integration (reaction events, praise message tracking, settlement job, deduplication) and must follow the stable notification foundation from Phase 2. The daily community summary requires the scheduler and anonymisation layer, and the admin-configured summary channel is a dependency that will be satisfied by Phase 4 — this phase should expose the summary channel as a configurable value even if the admin panel is not yet built.

**Delivers:** `/praise` command (bot posts Adaptive Card to channel; stores `messageActivityId`); emoji reaction listener (credits 1 briq per unique reactor; handles both `messageReaction` activity type and `message` with `reactionsAdded` fields); reaction event deduplication (user + message ID within short window); reaction removal handling; praise settlement summary DM to praised user (fires when reaction window closes, not accumulated forever); daily anonymous community summary (cron job; anonymisation layer; minimum threshold guard; aggregate totals only, no per-user attribution); custom briq emoji per group (admin config surfaced; applied to all bot messages in the group).

**Addresses:** `/praise` + emoji-reaction settlement; daily anonymous community summary; custom briq emoji; scheduler infrastructure (daily allocation reset, summary posting).

**Avoids:** Reaction event duplicates (deduplicate rapid fire remove + add); reactions on user-authored messages (bot must post the card); gamification creep in community summary (no per-user attribution, no top-giver naming, no rankings — explicit written acceptance criterion applied).

**Research flag:** Needs phase research. Emoji reaction event handling in Teams SDK v2 has limited documented examples for the new SDK. The exact event structure (when reactions arrive as `messageReaction` vs embedded in `message` activity type) and the correct deduplication strategy should be verified against current SDK documentation and ideally a real Teams tenant before implementation begins.

---

### Phase 4: Web Application — Admin Panel and Personal Stats Dashboard

**Rationale:** The web app is a configuration and visibility surface. The admin panel depends on the REST API (which can now be extracted from the bot process or kept co-located). The personal stats dashboard completes the full appreciation loop: give → receive → see your own impact. Auth.js with Entra ID SSO links the Teams identity to the web session — critical for the privacy model.

**Delivers:** REST API routes (`/api/admin/*`, `/api/stats/*`, `/api/groups/*`, `/api/users/*`) with JWT auth; Next.js 15 web app with Auth.js v5 Entra ID SSO; admin panel (group creation, user management, channel configuration — summary channel, praise channel, admin roles, daily allocation amount, emoji config); personal stats dashboard (own give/receive history, current balance per group — own data only); server-side data minimisation enforced on all endpoints; automated cross-user privacy tests passing.

**Addresses:** Admin panel; personal stats dashboard; multi-group management UI; channel configuration for summary and praise.

**Avoids:** Client-side privacy filtering (all data minimisation enforced server-side); admin queries accessible to non-admin users; `@auth/prisma-adapter` v1.x compatibility with Prisma 7 (verify at Phase 4 kickoff before writing session persistence code).

**Research flag:** Standard patterns. Next.js 15 + Auth.js v5 + Prisma 7 + shadcn/ui is a well-documented combination with abundant examples. No additional research needed. Note: confirm `@auth/prisma-adapter` compatibility with Prisma 7 at install time before writing any auth code.

---

### Phase 5: Pilot Hardening and Enterprise Deployment

**Rationale:** Before any external organisation is invited to pilot, the enterprise consent flow must be tested against a tenant with realistic IT policies (most corporate tenants block user consent). Cold start performance, admin consent paths, org-wide installation, and the full end-to-end deployment must all be validated in conditions that match a real pilot organisation's environment.

**Delivers:** Full deployment tested against a tenant with "Do not allow user consent" policy; cold-start load test passing (p95 response time under 5 seconds from cold state); admin-consent documentation for IT departments; org-wide installation guide and tested runbook; error handling for notification delivery failures with fallback (in-channel mention if conversationReference missing); rate limiting for emoji reaction fan-out in busy channels; pilot onboarding documentation.

**Addresses:** Enterprise deployment; admin consent flow; proactive install permissions; graceful degradation for notification failures.

**Avoids:** Discovering admin consent failure only when the first pilot org's IT blocks installation; cold start timeouts under production conditions; hardcoded `serviceUrl` in bot config (Teams explicitly documents this as wrong).

**Research flag:** Needs phase research. Enterprise Teams app deployment involves delegated vs application permission scopes, Conditional Access Policy interactions, and tenant-specific governance settings that vary between organisations. The exact admin consent flow and required permission scopes for a v1 pilot should be validated against current Microsoft Learn guidance before any pilot organisation is approached.

---

### Phase Ordering Rationale

- Foundation before everything: SDK and ledger decisions are effectively irreversible at scale; all three "must be Phase 1" pitfalls are in the data model and transport layer.
- Core commands before praise: `/give` is the foundational action; `/praise` reuses the give logic and the notification service; building the reaction handler before the give path is validated creates avoidable rework.
- Praise before admin panel: The admin panel configures channels for summary and praise posting, but those features must be working before the configuration surface is useful. The dependency runs one direction only: praise needs a configurable channel value, not a built admin UI.
- Web app after REST API: The web app has nothing to call until the REST API exists; REST API has nothing to serve until the service layer (Phase 1) and features (Phases 2–3) are stable.
- Pilot hardening last: Enterprise consent testing requires the complete application; it validates the end-to-end system, not individual components.

### Research Flags

Phases needing `/gsd:research-phase` during planning:
- **Phase 2:** Graph API proactive bot installation (`TeamsAppInstallation.ReadWriteForUser.All`) — verify current admin consent flow and org-wide pre-installation pattern against latest Microsoft Learn docs; limited examples for Teams SDK v2 specifically
- **Phase 3:** Emoji reaction events in Teams SDK v2 — verify `messageReaction` vs embedded `message` activity structure and the correct deduplication window against current SDK documentation and a real Teams tenant before implementation
- **Phase 5:** Enterprise tenant admin consent and Teams app deployment to external organisations — Conditional Access Policies and required permission scopes vary; validate full admin consent path in a restrictive dev tenant before scheduling any pilot

Phases with standard, well-documented patterns (skip research-phase):
- **Phase 1:** Prisma 7 ledger schema design, pnpm + Turborepo monorepo setup, PostgreSQL transaction patterns — all established with abundant documentation
- **Phase 4:** Next.js 15 + Auth.js v5 + Entra ID + Prisma + shadcn/ui — well-documented end-to-end combination; no novel integration risks

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | SDK choice verified against official Microsoft repo (github.com/microsoft/teams.ts) and Microsoft Learn; deprecation timeline confirmed via archived GitHub repos and official Q&A; Prisma 7 engine change verified against official Prisma docs |
| Features | HIGH | Core feature set confirmed against direct competitor analysis (Bonusly, HeyTaco, Kudos, Workhuman); differentiator features derived from deliberate platform philosophy; anti-feature analysis supported by independent recognition research and industry sources |
| Architecture | HIGH | Primary sources are official Microsoft Learn docs updated through March 2026; build order dependency chain is deterministic from the dependency graph; component boundaries are well-established |
| Pitfalls | HIGH | Teams-specific pitfalls sourced from official docs and community-verified sources; platform/UX pitfalls from multiple independent industry sources in agreement |

**Overall confidence:** HIGH

### Gaps to Address

- **Daily allocation amount (X):** The number of briqs per day per user is deliberately left open for pilot calibration (PROJECT.md). The schema must accommodate per-group configurable allocation. Flag as a post-pilot tuning parameter; the admin panel must expose it as a group setting, not a hardcoded constant.

- **Praise reaction window duration:** The time after which `/praise` reactions stop being counted and the settlement DM fires is an open UX question not resolved by research. Must be made configurable per group by admin. Design decision required before Phase 3 implementation.

- **Org-wide install vs Graph API pre-installation for proactive DMs:** Whether to require org-wide admin installation (simpler, broader permissions, better reliability) vs Graph API on-demand installation (narrower permission scope, more complex, allows user-level install) is a product and policy decision that shapes the admin onboarding experience. Needs resolution before Phase 2 design begins.

- **Multi-tenant deployment model:** Single-tenant bot registration is the correct current approach (multi-tenant deprecated July 2025), but this means each pilot organisation requires its own bot registration. This has operational implications for scaling to multiple pilot orgs. Flag as a Phase 5 operational concern.

- **Variable vs fixed-at-1 briq amounts per `/give`:** PROJECT.md flags this as an open question to monitor in the pilot. The ledger schema supports both; the pilot will determine whether variable amounts create wrong incentives. Implement variable amounts as specified; design the admin panel to expose a per-group maximum-per-give cap as a safety valve.

- **`@auth/prisma-adapter` v1.x + Prisma 7 compatibility:** Flagged in STACK.md as needing verification at install time. Confirm before writing any session persistence code at Phase 4 kickoff.

---

## Sources

### Primary (HIGH confidence)

- [Microsoft Learn — Bots in Teams](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/build-a-bot) — SDK selection; Teams AI Library renamed to Teams SDK v2; Bot Framework SDK deprecation
- [microsoft/teams.ts GitHub](https://github.com/microsoft/teams.ts) — Package names (`@microsoft/teams.apps`, etc.); v2.0.6 release date March 2026
- [Microsoft Learn — Tools and SDKs Overview](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/build-and-test/tool-sdk-overview) — M365 Agents Toolkit guidance
- [Microsoft Learn — Send Proactive Messages](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/send-proactive-messages) — ConversationReference pattern; proactive install; updated 2025-12-31
- [Microsoft Learn — Subscribe to Conversation Events](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/subscribe-to-conversation-events) — messageReaction event handling; updated 2026-03-17
- [Microsoft Learn — Activity Handlers and Bot Logic](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/bot-concepts) — Activity handler patterns; updated 2025-06-10
- [Auth.js — Microsoft Entra ID provider](https://authjs.dev/getting-started/providers/microsoft-entra-id) — Auth.js v5 Entra ID integration
- [microsoft/botframework-sdk GitHub](https://github.com/microsoft/botframework-sdk) — Archived status confirmed
- [Microsoft Learn — Multi-tenant bot deprecation Q&A](https://learn.microsoft.com/en-us/answers/questions/2282177/what-impact-will-the-deprecation-of-multi-tenant-c) — Multi-tenant creation deprecated July 2025
- [Microsoft Learn — Bot Framework to M365 Agents SDK migration](https://learn.microsoft.com/en-us/microsoft-365/agents-sdk/bf-migration-guidance) — Migration guidance
- [Microsoft Learn — Teams app permissions and consent](https://learn.microsoft.com/en-us/microsoftteams/app-permissions) — Enterprise consent flow

### Secondary (MEDIUM confidence)

- [Voitanos — Teams SDK Evolution 2025](https://www.voitanos.io/blog/microsoft-teams-sdk-evolution-2025/) — SDK landscape and deprecation timeline (community author, aligns with official docs)
- [Voitanos — Teams Development Own Goals](https://www.voitanos.io/blog/microsoft-teams-development-own-goals/) — SDK churn and pitfalls analysis
- [moimhossain.com — Azure Bot Service and Teams Architecture](https://moimhossain.com/2025/05/22/azure-bot-service-microsoft-teams-architecture-and-message-flow/) — Message flow architecture
- [makerkit.dev — Drizzle vs Prisma 2026](https://makerkit.dev/blog/tutorials/drizzle-vs-prisma) — ORM tradeoff
- [thedataguy.pro — Node.js ORMs 2025](https://thedataguy.pro/blog/2025/12/nodejs-orm-comparison-2025/) — Prisma 7 engine change
- [PraisePal — Against Company Leaderboards](https://www.praisepal.com/blog/why-we-are-against-company-leaderboards) — Anti-leaderboard rationale
- [SHRM — Beyond Gamification](https://www.shrm.org/enterprise-solutions/insights/beyond-gamification-unlock-true-engagement-through) — Intrinsic motivation research
- [Bonusly — Transparency and gaming the system](https://bonusly.com/post/transparency-gaming-the-system) — Recognition platform anti-patterns
- [Guusto — Why recognition programs fail](https://blog.guusto.com/why-most-recognition-programs-fail-even-when-theyre-used) — Engagement decay patterns
- [NectarHR — 12 common recognition mistakes](https://nectarhr.com/blog/employee-recognition-mistakes) — Platform UX pitfalls
- Competitor feature analysis: Bonusly, HeyTaco, Kudos, Workhuman product pages and reviews

### Tertiary (LOW confidence — open questions requiring pilot data)

- Daily allocation amount (X briqs/day) — no industry research basis for the correct value; needs pilot calibration
- Praise reaction window duration — no precedent found; product decision required

---

*Research completed: 2026-03-31*
*Ready for roadmap: yes*
