# Architecture: Slack Bot Integration into Existing Monorepo

**Domain:** Multi-platform appreciation bot (Teams v1 + Slack v2) with shared economy engine
**Researched:** 2026-04-02
**Confidence:** HIGH (direct codebase inspection + official Slack Bolt docs)

---

## Context: What Exists in v1.0

The codebase has already achieved a clean separation between platform code and economy code:

```
apps/bot/           — Teams-specific: SDK wiring, command handlers, DM delivery, scheduler
packages/services/  — Platform-agnostic: recordGive, recordConversion, getBalance, recordPraiseGive, recordReactionBriq
packages/db/        — Prisma schema, migrations, generated client
packages/api/       — REST API (web app data access)
apps/web/           — Next.js admin + stats dashboard
```

The service layer (`@briqs/services`) accepts plain string IDs — it does not know or care whether those IDs are Teams AAD Object IDs or Slack User IDs. This is the key architectural advantage for the v2 integration.

---

## Recommended Integration Architecture

### Decision: `apps/slack-bot` — Separate App, Shared Packages

Add a new `apps/slack-bot/` entry to the monorepo. Do **not** merge into `apps/bot/`.

**Rationale:**
- `apps/bot` is wired to `@microsoft/teams.apps` — importing Slack's Bolt SDK into the same process would create a mixed-platform server with no benefit
- Teams and Slack have different startup lifecycles (Azure Bot Service registration vs Slack OAuth app installation)
- Separate Railway services allows independent deploys and restarts without affecting the Teams bot
- Both apps import from `@briqs/services` and `@briqs/db` — the shared economy logic requires zero changes

**Revised monorepo structure:**

```
briq/
├── apps/
│   ├── bot/            — Teams bot (unchanged from v1.0)
│   ├── slack-bot/      — NEW: Slack bot application
│   │   ├── src/
│   │   │   ├── commands/          # /give, /status, /convert, /help, /praise
│   │   │   ├── events/            # reaction_added, app_home_opened, member_joined
│   │   │   ├── notifications/     # dm.ts, onboarding.ts (Slack-specific implementations)
│   │   │   ├── installation/      # installationStore.ts (DB-backed OAuth token storage)
│   │   │   ├── scheduler/         # Scheduler init (reuses same cron jobs from DB groups)
│   │   │   └── index.ts           # Bolt App initialization, command/event wiring
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/            — Next.js web app (needs Slack config UI additions)
├── packages/
│   ├── services/       — UNCHANGED: recordGive, recordConversion, getBalance, etc.
│   ├── db/             — Needs schema migrations (see Schema Changes below)
│   └── api/            — Minor additions for Slack group config endpoints
```

---

## System Architecture Diagram (v2.0)

```
┌─────────────────────────────┐   ┌─────────────────────────────┐
│      Microsoft Teams        │   │         Slack Client        │
│  (slash commands, reactions,│   │  (slash commands, reactions,│
│   DMs, Adaptive Cards)      │   │   DMs, Block Kit messages)  │
└─────────────┬───────────────┘   └──────────────┬──────────────┘
              │  HTTPS                            │  HTTPS
              ▼                                   ▼
┌─────────────────────────┐   ┌─────────────────────────────────┐
│   Azure Bot Service     │   │      Slack API (Events API)     │
│   (JWT auth, routing)   │   │      POST /slack/events         │
└─────────────┬───────────┘   └──────────────┬──────────────────┘
              │  POST /api/messages           │  POST /slack/events
              ▼                               ▼
┌─────────────────────────┐   ┌─────────────────────────────────┐
│       apps/bot          │   │         apps/slack-bot          │
│  (Teams SDK v2)         │   │  (Slack Bolt for JS)            │
│  ┌─────────────────┐    │   │  ┌──────────────────────────┐   │
│  │ Command handlers│    │   │  │ Command handlers          │   │
│  │ /give /status   │    │   │  │ /give /status             │   │
│  │ /convert /help  │    │   │  │ /convert /help            │   │
│  │ /praise         │    │   │  │ /praise                   │   │
│  └────────┬────────┘    │   │  └────────────┬─────────────┘   │
│  ┌────────▼────────┐    │   │  ┌────────────▼─────────────┐   │
│  │ reaction handler│    │   │  │ reaction_added handler    │   │
│  │ (messageReaction│    │   │  │ (Events API)              │   │
│  │  activity)      │    │   │  └────────────┬─────────────┘   │
│  └────────┬────────┘    │   │  ┌────────────▼─────────────┐   │
│           │             │   │  │ installationStore         │   │
│           │             │   │  │ (DB-backed OAuth tokens)  │   │
│           │             │   │  └────────────┬─────────────┘   │
└───────────┼─────────────┘   └───────────────┼─────────────────┘
            │                                  │
            └──────────────┬───────────────────┘
                           │  Direct function calls
                           ▼
            ┌──────────────────────────────────┐
            │         @briqs/services           │
            │  (platform-agnostic economy)      │
            │  recordGive, recordConversion,    │
            │  recordPraiseGive, getBalance,    │
            │  recordReactionBriq, etc.         │
            └──────────────┬───────────────────┘
                           │  Prisma ORM
                           ▼
            ┌──────────────────────────────────┐
            │         @briqs/db (PostgreSQL)    │
            │  Users, Groups, LedgerEntries,    │
            │  GroupMemberships, PraiseMessages,│
            │  SlackInstallations, etc.         │
            └──────────────────────────────────┘
```

---

## User Identity Mapping — The Core Problem

### Current v1.0 State

`User.id` (primary key) is set directly to the Teams AAD Object ID (e.g. `"29:9a2e7BgFqeN2...UQpiXg"`). This is baked into every LedgerEntry (`actorId`, `recipientId`), GroupMembership, PraiseMessage, UserConversation, PendingMessage, Account, and Session.

### The Problem

A Slack user ID (`"U0G9QF9C6"`) is a completely different identifier with no programmatic mapping to a Teams AAD Object ID. They are issued independently and cannot be correlated without user action.

### Options Evaluated

**Option A: Use email as the canonical identity** (RECOMMENDED)
- The web app already uses Auth.js v5 with Microsoft Entra ID — the `User.email` field exists and has a unique constraint
- When a Slack group admin installs the bot, Briq can request `users:read.email` scope and call `users.info` to get the Slack user's email
- The web app admin workflow can pre-provision members by email (this already exists conceptually in the admin wizard)
- On first Slack command, look up `User` by email and associate the Slack user ID

**Option B: Separate User records per platform** (REJECTED)
- Creates two User records for the same human; economy becomes incoherent (two separate balance histories)
- A person giving briqs on Teams and receiving on Slack would be invisible to each other
- Breaks cross-platform group membership entirely

**Option C: Require platform-agnostic ID from the start** (TOO LATE — v1.0 shipped)
- Would require a full migration of User.id from AAD Object IDs to CUID
- High migration risk on a live system; not worth the disruption for v2

### Recommended Approach: Email-Based Identity Bridge

The `User` table already has `email String? @unique`. The identity bridge works as follows:

1. **Admin provisions members with emails** via the web app (this is how group admin workflow works today — admin adds users by searching the tenant directory, which returns email)
2. **On first Slack interaction**, look up the user by Slack user ID in a new `UserPlatformId` table
3. **If not found**, call Slack's `users.info` API with `users:read.email` scope to get the user's email, then find the matching `User` by email and create a `UserPlatformId` record linking them
4. **All subsequent Slack calls** use `UserPlatformId` to resolve the canonical `User.id`

This preserves the existing `User.id` as the canonical identifier while adding a side table for platform-specific ID resolution.

---

## Schema Changes Required

### New Table: `UserPlatformId`

```prisma
model UserPlatformId {
  id         String       @id @default(cuid())
  userId     String       // FK → User.id (canonical identity)
  platform   Platform     // "teams" | "slack"
  platformId String       // Platform-specific user ID
  teamId     String?      // Slack workspace ID (team_id) or Teams tenant ID
  createdAt  DateTime     @default(now())

  user User @relation(fields: [userId], references: [id])

  @@unique([platform, platformId])     // One canonical user per platform ID
  @@unique([userId, platform])         // One platform ID per user per platform
  @@map("user_platform_ids")
}

enum Platform {
  teams
  slack
}
```

**Usage:** When a Slack command arrives with `user_id: "U0G9QF9C6"`, the bot calls:
```typescript
const platformId = await prisma.userPlatformId.findUnique({
  where: { platform_platformId: { platform: 'slack', platformId: slackUserId } }
});
// If found: use platformId.userId as the canonical userId for all service calls
// If not found: trigger email-based lookup and create the record
```

### Modified Table: `UserConversation` → `UserConversation` (extended, or replaced)

Currently `UserConversation` holds a Teams-specific `conversationId`. For Slack, the equivalent is the Slack user ID itself — `conversations.open({ users: slackUserId })` dynamically opens or returns the DM channel on each send, so there is no need to persist a Slack conversation reference.

**Option A: Add platform column** (RECOMMENDED — simpler migration)

```prisma
model UserConversation {
  id             String   @id @default(cuid())
  userId         String   @unique                   // FK → User.id
  platform       Platform @default(teams)           // NEW: teams | slack
  conversationId String   // Teams: 1:1 conversation ID; Slack: Slack user ID (used with conversations.open)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  user User @relation(fields: [userId], references: [id])

  @@map("user_conversations")
}
```

Note: The `@@unique([userId])` constraint must change to `@@unique([userId, platform])` to allow one record per user per platform.

**Option B: Separate `SlackConversation` table** (more surgical, avoids touching existing Teams records)

For Slack, since `conversations.open` is stateless (no reference needed), storing the Slack user ID itself in a separate table works and avoids the migration entirely.

```prisma
model SlackConversation {
  id          String   @id @default(cuid())
  userId      String   @unique    // FK → User.id
  slackUserId String              // Slack user ID — passed to conversations.open per send
  workspaceId String              // Slack team_id
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  user User @relation(fields: [userId], references: [id])

  @@map("slack_conversations")
}
```

Recommendation: **Option B** — separate table avoids touching the Teams UserConversation records, lower migration risk.

### Modified Table: `Organisation`

Currently `Organisation.tenantId` stores an Azure AD tenant ID (unique). Slack workspaces need their own identifier (`team_id`). Options:

**Option A: Make tenantId nullable, add slackTeamId column**

```prisma
model Organisation {
  id           String   @id @default(cuid())
  name         String
  tenantId     String?  @unique  // Azure AD tenant ID (Teams orgs)
  slackTeamId  String?  @unique  // Slack workspace team_id (Slack orgs)
  createdAt    DateTime @default(now())
  groups       Group[]
}
```

This allows a single Organisation to represent either a Teams tenant, a Slack workspace, or both (if the same company uses both platforms).

### New Table: `SlackInstallation`

Slack OAuth installations produce a workspace-scoped bot token (`xoxb-...`). This must be persisted to PostgreSQL — Bolt requires a custom `installationStore` for production multi-workspace apps.

```prisma
model SlackInstallation {
  id               String   @id @default(cuid())
  teamId           String   @unique              // Slack workspace team_id
  teamName         String?
  botToken         String                        // xoxb-... (workspace bot token)
  botUserId        String                        // Bot's Slack user ID
  appId            String
  enterpriseId     String?                       // Set for Enterprise Grid orgs
  installedByUserId String?                      // Slack user ID who installed
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@map("slack_installations")
}
```

### Modified Table: `PraiseMessage`

The field `teamsMessageId String @unique` is Teams-specific. For Slack praise messages, the identifier is a `ts` (timestamp string, e.g. `"1360782400.498405"`) + channel ID.

**Migration approach:** Rename `teamsMessageId` to `platformMessageId` and add a `platform` column.

```prisma
model PraiseMessage {
  id                    String    @id @default(cuid())
  platformMessageId     String    // Renamed from teamsMessageId
  platform              Platform  @default(teams)        // NEW
  groupId               String
  initiatorId           String
  recipientId           String
  reason                String?
  channelConversationId String
  windowClosesAt        DateTime
  settledAt             DateTime?
  createdAt             DateTime  @default(now())

  group     Group            @relation(fields: [groupId], references: [id])
  reactions PraiseReaction[]

  @@unique([platform, platformMessageId])   // Cross-platform uniqueness
  @@index([windowClosesAt, settledAt])
  @@map("praise_messages")
}
```

---

## Cross-Platform Group Membership

### Model: Groups are Platform-Agnostic, But Scoped to an Organisation

A `Group` belongs to an `Organisation`. An `Organisation` maps to a Teams tenant or a Slack workspace (or both if the company uses both). A `User` can be a member of groups from either platform.

The economy is group-scoped, not platform-scoped. If a user gives a briq in a Teams group and a Slack group, those are separate group economies. There is no cross-platform briq balance by design — economy invariants are per-group.

### Cross-Platform User in the Same Group

It is possible (but edge-case) for an admin to create one Group that includes both Teams and Slack users. The economy would work correctly since all service calls use the canonical `User.id`. However, notifications would split: Teams users receive DMs via the Teams bot; Slack users receive DMs via the Slack bot. The notification service in each bot must check the user's platform and route accordingly.

**Recommendation for v2.0:** Keep groups platform-separated. One Group = one platform. A Slack workspace gets its own Groups; Teams tenants keep their existing Groups. This avoids cross-platform notification routing complexity and keeps admin UX simple. The web app can display groups by platform with a platform badge.

### Group-to-Platform Binding

Add a `platform` field to `Group`:

```prisma
model Group {
  // ... existing fields ...
  platform  Platform  @default(teams)   // NEW: "teams" | "slack"
  // ...
}
```

This allows the admin panel to filter/display groups by platform and prevents accidental cross-platform group confusion.

---

## Deployment Model

### Recommendation: Separate Railway Service

`apps/slack-bot` deploys as a separate Railway service alongside the existing `apps/bot` service.

**Rationale:**
- Slack bot needs a public HTTPS endpoint for Slack's Events API (same as Teams needing an endpoint for Azure Bot Service)
- Separate deploys mean the Teams bot never goes down during Slack bot updates
- Both services connect to the same PostgreSQL database — Slack bot uses the same Prisma client
- Railway supports multiple services per project; costs are additive but both are small Node processes

**Slack HTTP vs Socket Mode:** Use HTTP mode (not Socket Mode) for production. Socket Mode is simpler for local development (no public URL needed) but Slack recommends HTTP for distributed apps. The Railway deployment already provides the public HTTPS endpoint. Use Socket Mode in development (matches how Teams bot uses dev tunnels locally).

**Port configuration:**

```
apps/bot:       PORT=3978  HEALTH_PORT=3979
apps/slack-bot: PORT=3980  HEALTH_PORT=3981  (or separate Railway service, separate domain)
```

---

## Slack Bot Component Architecture

### Command Handler Signatures (Bolt vs Teams SDK)

Bolt slash command handlers receive a structured `command` object rather than an `activity` object:

```typescript
// Teams pattern (existing)
app.on('message', async ({ activity, send }) => {
  const userId = activity.from.id;
  const text = activity.text.trim();
});

// Slack pattern (new)
app.command('/give', async ({ command, ack, respond, client }) => {
  await ack(); // Must ack within 3 seconds
  const slackUserId = command.user_id;
  const workspaceId = command.team_id;
  const text = command.text; // Everything after "/give"
  // Resolve canonical userId via UserPlatformId lookup
  const canonicalUserId = await resolveCanonicalUserId(slackUserId, workspaceId, client);
  // Then call @briqs/services with canonicalUserId
});
```

**Critical difference:** Slack requires `ack()` within 3 seconds. All expensive operations (DB queries, service calls) must happen after `ack()`. Use `respond()` to send a follow-up message after the initial ack.

### DM Delivery Pattern (Slack)

Slack DMs are stateless — no conversation reference needs to be stored. The pattern:

```typescript
async function sendSlackDm(client: WebClient, slackUserId: string, text: string): Promise<void> {
  // conversations.open creates or returns the existing DM channel
  const { channel } = await client.conversations.open({ users: slackUserId });
  await client.chat.postMessage({ channel: channel.id, text });
}
```

This replaces the Teams pattern of storing a `UserConversation` and calling `adapter.continueConversation()`. The `SlackConversation` table stores the Slack user ID for notification lookups, but the DM channel is always opened dynamically.

### Reaction Handling (Slack)

Unlike Teams (where reactions only fire for bot-authored messages), Slack's `reaction_added` event fires for any message the bot is subscribed to see. The event provides:

- `event.user` — who reacted (reactor's Slack user ID)
- `event.item.ts` — timestamp of the reacted message (used as the message identifier)
- `event.item.channel` — channel ID
- `event.item_user` — author of the reacted-to message (may be absent for webhook/bot messages)

For praise reactions, look up `PraiseMessage` by `{ platform: 'slack', platformMessageId: event.item.ts }` (the Bolt-posted praise card's timestamp, stored at card creation).

**Scope requirement:** `reactions:read` must be in the Slack app's OAuth scopes.

### Praise Card Format (Slack)

Teams uses Adaptive Cards. Slack uses Block Kit. The praise card must be rebuilt using Slack's Block Kit JSON format — `@microsoft/teams.cards` does not apply.

```typescript
// Slack Block Kit praise card
const blocks = [
  { type: 'section', text: { type: 'mrkdwn', text: `*${emoji} ${recipientName} received praise*` } },
  { type: 'section', text: { type: 'mrkdwn', text: parsed.reason } },
  { type: 'context', elements: [{ type: 'mrkdwn', text: `— from ${initiatorName}` }] },
  { type: 'divider' },
  { type: 'context', elements: [{ type: 'mrkdwn', text: `React to give ${recipientName} a briq ${emoji}` }] },
];
```

---

## Data Flow Differences: Teams vs Slack

### /give Command Flow Comparison

```
Teams flow:
  activity.from.id  = AAD Object ID  → used directly as senderId/recipientId
  mention entity    = { mentioned: { id: AAD Object ID, name: string } }
  recipient resolve = via activity.entities (mention entities in message)

Slack flow:
  command.user_id   = Slack User ID  → resolve to canonical User.id via UserPlatformId
  @mention in text  = "<@U123ABC456>" format → extract Slack User ID, resolve to canonical User.id
  recipient resolve = parse "<@...>" from command.text, call users.info if displayName needed
```

### Proactive DM Delivery Comparison

```
Teams:
  Store conversationId at install time → use adapter.continueConversation(ref)
  Fallback: queue in PendingMessage, flush on next interaction

Slack:
  No reference needed → call conversations.open({ users: slackUserId }) per send
  No pending queue needed (conversations.open always succeeds if the bot is installed)
  Exception: if user has DMs with the bot blocked → log + skip
```

### Scheduler Integration

The scheduler lives in `apps/bot` and manages daily resets and community summaries. The Slack bot needs to either:

**Option A (Recommended): Shared scheduler in apps/bot**
- The existing `apps/bot` scheduler already processes all groups via DB (platform-agnostic group IDs)
- Add a `platform` discriminator: when posting the daily community summary, the scheduler looks at `group.platform` and calls the appropriate bot's `postSummary` function
- This requires the Teams bot process to be able to call the Slack bot's send function, which violates the process boundary

**Option B (Recommended): Duplicate scheduler in apps/slack-bot**
- `apps/slack-bot` runs its own scheduler on startup, loading only groups where `platform = 'slack'`
- The existing `apps/bot` scheduler loads only groups where `platform = 'teams'` (add filter)
- Each scheduler is responsible only for its platform's groups
- No cross-process communication needed

Option B is cleaner. Add a `where: { active: true, platform: 'teams' }` filter to `apps/bot`'s `initScheduler` and add a mirror in `apps/slack-bot`.

---

## Modified vs New Components

### Components Unchanged (zero modification needed)

| Component | Location | Why Unchanged |
|-----------|----------|---------------|
| `recordGive` | `packages/services/src/ledger.ts` | Platform-agnostic — takes canonical userId strings |
| `recordConversion` | `packages/services/src/ledger.ts` | Same |
| `recordPraiseGive` | `packages/services/src/praise.ts` | Same |
| `recordReactionBriq` | `packages/services/src/praise.ts` | Same |
| `getBalance`, `getGiveableBalance`, `getReceivedBalance` | `packages/services/src/economy.ts` | Same |
| `runDailyReset` | `packages/services/src/economy.ts` | Same |
| Economy invariant | `packages/services/src/economy.ts` | Same |

### Components Modified

| Component | Location | Change Needed |
|-----------|----------|---------------|
| `apps/bot/src/scheduler/index.ts` | `apps/bot` | Add `platform: 'teams'` filter to group query |
| `packages/db/prisma/schema.prisma` | `packages/db` | Add UserPlatformId, SlackInstallation, SlackConversation models; add `platform` field to Group and PraiseMessage |
| `apps/web/` (admin panel) | `apps/web` | Add Slack workspace configuration UI, platform badge on group list, Slack OAuth app installation flow |
| `packages/api/` | `packages/api` | Add endpoints for Slack group config, installation status |

### New Components (net-new)

| Component | Location | What It Does |
|-----------|----------|--------------|
| `apps/slack-bot/src/index.ts` | `apps/slack-bot` | Bolt App initialization, command/event wiring |
| `apps/slack-bot/src/commands/give.ts` | `apps/slack-bot` | Slack `/give` handler |
| `apps/slack-bot/src/commands/status.ts` | `apps/slack-bot` | Slack `/status` handler |
| `apps/slack-bot/src/commands/convert.ts` | `apps/slack-bot` | Slack `/convert` handler |
| `apps/slack-bot/src/commands/help.ts` | `apps/slack-bot` | Slack `/help` handler |
| `apps/slack-bot/src/commands/praise.ts` | `apps/slack-bot` | Slack `/praise` handler + Block Kit card |
| `apps/slack-bot/src/events/reaction.ts` | `apps/slack-bot` | `reaction_added` event handler → maps to `recordReactionBriq` |
| `apps/slack-bot/src/events/member_joined.ts` | `apps/slack-bot` | `member_joined_channel` event for onboarding DM |
| `apps/slack-bot/src/notifications/dm.ts` | `apps/slack-bot` | `sendSlackDm(client, slackUserId, text)` via `conversations.open` |
| `apps/slack-bot/src/notifications/onboarding.ts` | `apps/slack-bot` | Welcome DM on first group interaction |
| `apps/slack-bot/src/installation/store.ts` | `apps/slack-bot` | Bolt `installationStore` backed by `SlackInstallation` table |
| `apps/slack-bot/src/identity/resolve.ts` | `apps/slack-bot` | `resolveCanonicalUserId(slackUserId, teamId, client)` — email bridge |
| `apps/slack-bot/src/scheduler/index.ts` | `apps/slack-bot` | Load Slack-platform groups and register cron jobs |

---

## Suggested Build Order

Dependencies drive the order: schema before services (but services don't change), schema before Slack bot, identity bridge before any command handler.

```
1. Schema migration (packages/db)
   ├── Add UserPlatformId model
   ├── Add SlackInstallation model
   ├── Add SlackConversation model
   ├── Add platform field to Group
   └── Rename teamsMessageId → platformMessageId + add platform to PraiseMessage

2. Platform filter in Teams scheduler (apps/bot)
   └── Add platform: 'teams' filter to prevent Slack groups being scheduled by wrong bot
       (Required before any Slack groups exist, to prevent future collisions)

3. Slack bot skeleton (apps/slack-bot)
   ├── Bolt App initialization with Express HTTP receiver
   ├── installationStore wired to SlackInstallation table
   └── Health check endpoint (mirrors apps/bot pattern)

4. Identity resolution layer (apps/slack-bot/src/identity/resolve.ts)
   ├── resolveCanonicalUserId(slackUserId, teamId, client)
   │   — lookup UserPlatformId, fallback to email bridge via users.info
   └── createSlackUserLink(slackUserId, teamId, email, client)
       — creates UserPlatformId record, falls back to displayName creation if needed

5. Core commands (apps/slack-bot/src/commands/)
   ├── /status — simplest: just calls getBalance, no identity side effects
   ├── /help — static text, no DB interaction
   ├── /give — requires identity resolution for sender + recipient
   └── /convert — requires identity resolution for sender

6. DM notification layer (apps/slack-bot/src/notifications/dm.ts)
   └── sendSlackDm — used by /give, /praise, onboarding

7. Praise command + reactions (apps/slack-bot/src/commands/praise.ts + events/reaction.ts)
   ├── /praise — Block Kit card, PraiseMessage creation
   └── reaction_added — map ts to PraiseMessage, call recordReactionBriq

8. Onboarding (apps/slack-bot/src/notifications/onboarding.ts + events/member_joined.ts)
   └── Welcome DM on first interaction or member_joined_channel event

9. Scheduler for Slack groups (apps/slack-bot/src/scheduler/)
   └── Daily reset + community summary for platform: 'slack' groups

10. Slack OAuth installation flow (admin web app)
    ├── "Add to Slack" button in group wizard
    ├── OAuth callback handler → stores SlackInstallation via installationStore
    └── Platform badge on group list view

11. Smoke tests (apps/slack-bot/tests/)
    └── Mirror the Teams bot smoke test patterns, adapted for Bolt
```

---

## Integration Points Summary

| Integration Point | New or Modified | Description |
|------------------|-----------------|-------------|
| `packages/db` schema | Modified | 5 changes: UserPlatformId, SlackInstallation, SlackConversation (new); platform on Group + PraiseMessage (modified) |
| `@briqs/services` | Unchanged | Service layer accepts canonical User.id strings — no awareness of platform |
| `apps/bot` scheduler | Modified | Add `platform: 'teams'` filter to group loading |
| `apps/slack-bot` | New (entire app) | Bolt-based Slack bot with all v1 command parity |
| `apps/web` admin | Modified | Slack configuration UI, "Add to Slack" OAuth flow |
| `packages/api` | Minor additions | Slack group config endpoints |
| Railway deployment | New service | `apps/slack-bot` as a second Railway service in the same project |

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Monorepo structure (separate app) | HIGH | Direct codebase inspection confirms clean separation at packages/ boundary |
| Service layer unchanged | HIGH | Services use plain string IDs — verified by reading all service signatures |
| UserPlatformId approach | HIGH | Standard multi-platform identity bridge pattern; `User.email @unique` constraint already exists |
| SlackInstallation table | HIGH | Bolt official docs require custom installationStore for production; DB-backed is the documented pattern |
| Slack DM via conversations.open | HIGH | Official Slack API docs confirm stateless open + post pattern |
| reaction_added event payload | HIGH | Official Slack docs confirm `event.item.ts` as message identifier |
| Separate scheduler per platform | MEDIUM | Inferred from current scheduler code reading; no official Slack guidance on this specific pattern |
| Block Kit praise card | MEDIUM | Block Kit format verified against Slack docs; specific card layout needs UX review |
| Email-based identity bridge | MEDIUM | Pattern is standard but requires `users:read.email` scope; some enterprise Slack workspaces restrict email visibility |

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Merging Slack into apps/bot

Running Teams SDK and Slack Bolt in the same process creates conflicting HTTP servers, shared startup state, and mutually incompatible SDKs. Do not import `@slack/bolt` into `apps/bot`.

### Anti-Pattern 2: Storing Slack Bot Tokens in Environment Variables Only

Bolt OAuth multi-workspace installations issue one bot token per workspace installation. If you only support single-workspace (hardcoded token in env vars), the app breaks when installed to a second workspace. Use the database-backed `installationStore` from the start.

### Anti-Pattern 3: Using Slack User IDs Directly as User.id

Slack user IDs are workspace-scoped and distinct from Teams AAD Object IDs. Storing `U0G9QF9C6` as `User.id` would create a second user record for a person who exists in Teams. The `UserPlatformId` bridge table is mandatory.

### Anti-Pattern 4: Relying on item_user in reaction_added for Praise Lookup

`item_user` may be absent for bot-authored messages in some Slack configurations. Always look up the `PraiseMessage` by `{ platform: 'slack', platformMessageId: event.item.ts }` from the database — never trust `item_user` as the lookup key.

### Anti-Pattern 5: Socket Mode in Production

Socket Mode bypasses the public HTTPS endpoint requirement, which is fine locally but adds a persistent WebSocket dependency in production. Railway already provides the HTTPS endpoint. Use HTTP mode (Events API) in production with Socket Mode only for local development.

### Anti-Pattern 6: Shared Scheduler Across Bot Processes

The Teams bot scheduler (`apps/bot`) must not attempt to post community summaries to Slack groups. Add the `platform: 'teams'` filter immediately when the Slack schema migration lands — before any Slack groups are created — to prevent future cross-platform scheduling bugs.

---

## Sources

- [Slack Bolt for JavaScript — Official Docs](https://docs.slack.dev/tools/bolt-js/) — Command handlers, ack(), installationStore interface (HIGH confidence — official Slack documentation)
- [Authenticating with OAuth — Slack Bolt JS](https://docs.slack.dev/tools/bolt-js/concepts/authenticating-oauth/) — installationStore interface, multi-workspace token storage (HIGH confidence)
- [reaction_added Event Reference](https://docs.slack.dev/reference/events/reaction_added/) — Event payload structure: user (reactor), item.ts, item_user (HIGH confidence — official)
- [conversations.open Method](https://docs.slack.dev/reference/methods/conversations.open) — Stateless DM open by user ID, response format (HIGH confidence — official)
- [Implementing Slash Commands — Slack Docs](https://api.slack.com/interactivity/slash-commands) — Payload structure: user_id, team_id, enterprise_id (HIGH confidence — official)
- [Slack User Object](https://docs.slack.dev/reference/objects/user-object/) — Slack user ID format (U-prefixed), workspace scope (HIGH confidence — official)
- [Microsoft Entra ID and Slack Provisioning](https://learn.microsoft.com/en-us/entra/identity/saas-apps/slack-provisioning-tutorial) — Email is the bridging attribute between Entra ID and Slack (HIGH confidence — official Microsoft)
- Briq codebase (direct inspection) — `packages/services/`, `packages/db/prisma/schema.prisma`, `apps/bot/src/` (HIGH confidence — source of truth)

---

*Architecture research for: Briq v2.0 — Slack bot integration into existing Teams + web monorepo*
*Researched: 2026-04-02*
