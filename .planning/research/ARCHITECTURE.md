# Architecture Research

**Domain:** Teams bot + companion web app (appreciation/recognition platform)
**Researched:** 2026-03-31
**Confidence:** HIGH (Microsoft official documentation), MEDIUM (integration patterns)

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      Microsoft Teams Client                      │
│   (slash commands, emoji reactions, DM notifications, cards)    │
└───────────────────────────┬─────────────────────────────────────┘
                            │  HTTPS (Activity Protocol)
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Azure Bot Service (Connector)                  │
│   Auth (JWT), message normalization, channel routing,           │
│   retry logic, 15-second response window enforcement            │
└───────────────────────────┬─────────────────────────────────────┘
                            │  POST /api/messages
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                        Bot Application                           │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │  Bot Adapter │  │ Activity     │  │  Command Router    │    │
│  │  (auth/JWT)  │→ │  Handler     │→ │  /give /praise     │    │
│  └──────────────┘  │  (turn ctx)  │  │  /status /convert  │    │
│                    └──────┬───────┘  │  /help             │    │
│                           │          └────────────────────┘    │
│                    ┌──────┴───────┐                             │
│                    │  Reaction    │                             │
│                    │  Handler     │  (reactionsAdded/Removed)  │
│                    └──────┬───────┘                             │
│                           │                                     │
│                    ┌──────┴──────────────────────────────┐     │
│                    │         Service Layer                │     │
│                    │  BriqService  │  NotificationService │     │
│                    │  GroupService │  SchedulerService    │     │
│                    └──────────────────────────────────────┘     │
└────────────────────────────┬────────────────────────────────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
       ┌────────────┐ ┌────────────┐ ┌────────────┐
       │  Database  │ │  Job Queue │ │  Conv.Ref  │
       │(PostgreSQL)│ │  (cron/BG) │ │  Store     │
       └────────────┘ └────────────┘ └────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                        Web Application                           │
│                                                                  │
│  ┌────────────────────┐    ┌────────────────────────────────┐   │
│  │  Admin Panel       │    │  Personal Stats Dashboard      │   │
│  │  - Group mgmt      │    │  - Own give/receive history    │   │
│  │  - User mgmt       │    │  - Balance per group           │   │
│  │  - Channel config  │    │  - (no comparison data)        │   │
│  │  - Summary timing  │    │                                │   │
│  └─────────┬──────────┘    └──────────────┬─────────────────┘   │
│            └──────────────────────────────┘                     │
│                            │  REST API calls                     │
└────────────────────────────┼────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                       Shared REST API                            │
│   /api/admin/*  /api/stats/*  /api/groups/*  /api/users/*       │
│   (same process as bot, or separate service — see below)        │
└─────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Azure Bot Service | JWT auth, message relay, channel routing | Managed Azure service — no code |
| Bot Adapter | Validates incoming requests, manages turn context | Bot Framework SDK / Teams AI SDK |
| Activity Handler | Routes activity types (message, reaction, install, member events) | `TeamsActivityHandler` subclass |
| Command Router | Parses `/give`, `/praise`, `/status`, `/convert`, `/help` from message text | Switch on `activity.text` prefix |
| Reaction Handler | Receives `messageReaction` events (reactionsAdded / reactionsRemoved) | `onReactionsAdded` override |
| Service Layer | Business logic: briq allocation, balance tracking, group membership | Plain classes/functions, no framework dependency |
| Notification Service | Sends proactive DMs via stored `ConversationReference` | `adapter.continueConversation()` |
| Scheduler | Daily allocation reset, summary post, daily community digest | Node cron or external scheduler calling internal endpoint |
| Database | Persistent state: users, groups, transactions, conversation references | PostgreSQL with an ORM |
| Conversation Reference Store | Persists `conversationReference` objects per user for proactive DMs | Table in primary database |
| Shared REST API | Web app data access, admin operations | Express/Fastify routes behind JWT auth |
| Web App | Admin UI and personal stats SPA | Next.js or similar |

## Recommended Project Structure

```
briq/
├── apps/
│   ├── bot/                    # Teams bot application
│   │   ├── src/
│   │   │   ├── adapter/        # Bot Framework adapter setup
│   │   │   ├── handlers/       # Activity handlers (commands, reactions, events)
│   │   │   │   ├── commands/   # /give, /praise, /status, /convert, /help
│   │   │   │   ├── reactions/  # emoji reaction handler
│   │   │   │   └── events/     # install, member-added, member-removed
│   │   │   ├── scheduler/      # cron jobs (daily reset, summary post)
│   │   │   └── index.ts        # Express server, /api/messages endpoint
│   │   └── package.json
│   └── web/                    # Admin + stats web app
│       ├── src/
│       │   ├── app/            # Next.js app router
│       │   │   ├── admin/      # Group/user/channel management pages
│       │   │   └── stats/      # Personal dashboard pages
│       │   └── lib/            # API client, auth helpers
│       └── package.json
├── packages/
│   ├── api/                    # Shared REST API (runs in bot process or standalone)
│   │   ├── src/
│   │   │   ├── routes/         # /admin, /stats, /groups, /users
│   │   │   └── middleware/     # Auth, error handling
│   │   └── package.json
│   ├── services/               # Shared business logic
│   │   ├── src/
│   │   │   ├── briq.service.ts
│   │   │   ├── group.service.ts
│   │   │   ├── notification.service.ts
│   │   │   └── scheduler.service.ts
│   │   └── package.json
│   └── db/                     # Database schema, migrations, queries
│       ├── src/
│       │   ├── schema/
│       │   └── migrations/
│       └── package.json
├── turbo.json                  # Turborepo task config
└── package.json                # Workspace root (pnpm workspaces)
```

### Structure Rationale

- **apps/bot vs apps/web:** Separate deployable units — bot needs a public HTTPS endpoint; web app can be deployed independently. Shared code stays in packages/.
- **packages/services/:** Business logic decoupled from both the bot adapter and the HTTP transport. Makes unit testing straightforward and allows the same logic to be called from bot handlers and REST API routes.
- **packages/db/:** Schema and migration tooling co-located. Both bot and REST API import from this package, preventing schema drift.
- **packages/api/:** REST API packaged separately so it can run in the same process as the bot (Phase 1, simpler) or be extracted as a separate service later (Phase 3+, independent scaling).

## Architectural Patterns

### Pattern 1: Conversation Reference Store for Proactive Messaging

**What:** When a bot turn fires (any incoming activity), capture and persist the `ConversationReference` object for that user. Later, use `adapter.continueConversation(ref, callback)` to send a DM without any active turn.

**When to use:** All DM notifications (briq-received, praise settlement, onboarding nudges, threshold alerts). Required for any bot-initiated message.

**Trade-offs:** Must capture the reference during an initial interaction — the bot cannot DM a user who has never interacted with it. Proactive install via Microsoft Graph is the escape hatch but requires admin-level Graph permissions.

**Example:**
```typescript
// Capture during any turn (install, first command, etc.)
async onMembersAdded(context: TurnContext, next: () => Promise<void>) {
  for (const member of context.activity.membersAdded) {
    if (member.id !== context.activity.recipient.id) {
      const ref = TurnContext.getConversationReference(context.activity);
      await conversationRefStore.upsert(member.id, ref);
    }
  }
  await next();
}

// Send proactive DM later
async function notifyRecipient(userId: string, message: string) {
  const ref = await conversationRefStore.get(userId);
  await adapter.continueConversation(ref, async (ctx) => {
    await ctx.sendActivity(message);
  });
}
```

### Pattern 2: Activity-Based Command Dispatch

**What:** Rather than a heavyweight conversation dialog framework, match the incoming `activity.text` against a command prefix table and dispatch to a typed command handler function. Commands are stateless request-response.

**When to use:** `/give`, `/status`, `/convert`, `/help`. All Briq commands fit the single-turn pattern Teams recommends ("Support 6 or fewer frequent commands"). Multi-turn dialogs are explicitly discouraged by Microsoft Teams UX guidance.

**Trade-offs:** Simple and fast. Does not support complex back-and-forth state machines, but Briq does not need them. The `/give` command takes all arguments inline (`/give @user 5 great work`).

**Example:**
```typescript
this.onMessage(async (context, next) => {
  const text = context.activity.text?.trim() ?? '';
  if (text.startsWith('/give')) return handleGive(context, text);
  if (text.startsWith('/praise')) return handlePraise(context, text);
  if (text.startsWith('/status')) return handleStatus(context, text);
  if (text.startsWith('/convert')) return handleConvert(context, text);
  if (text.startsWith('/help')) return handleHelp(context, text);
  await next();
});
```

### Pattern 3: Reaction-Tracked Praise Messages

**What:** When `/praise` posts a message to a channel, store the `activityId` of that message. When `messageReaction` events arrive referencing that `activityId`, look up the associated praise record and credit the praised user.

**When to use:** The `/praise` flow — reactions give 1 briq each.

**Trade-offs:** Reaction events only fire for messages sent by the bot. The praise message must be sent by the bot (not the user) for reactions to trigger events. This is the correct design — post praise as a bot card, bot receives all reaction events.

**Example:**
```typescript
// Store the bot message ID when posting praise
const sentActivity = await context.sendActivity(praiseCard);
await praiseStore.create({ id: praise.id, messageActivityId: sentActivity.id });

// Handle reactions
this.onReactionsAdded(async (context, next) => {
  const messageId = context.activity.replyToId;
  const praise = await praiseStore.findByMessageId(messageId);
  if (praise) {
    await briqService.grantReactionBriq(praise.recipientId, context.activity.from.id);
  }
  await next();
});
```

### Pattern 4: Scheduled Jobs via Internal HTTP Trigger

**What:** Use a cron library (e.g., `node-cron`) to call an internal endpoint or service function on a schedule. The daily allocation reset, community summary digest, and store-threshold checks all run on schedules.

**When to use:** Any time-triggered operation: daily briq allocation refresh, daily anonymous summary post, delayed onboarding nudge.

**Trade-offs:** In a single-process deployment this is straightforward. In a multi-instance deployment, a job lock (using the database or a distributed lock) is needed to prevent duplicate execution.

## Data Flow

### /give Command Flow

```
User types /give @Alice 3 great work
    ↓
Teams → Azure Bot Service → POST /api/messages
    ↓
Activity Handler → Command Router (matches /give)
    ↓
GiveHandler.parse(text) → { recipientId, amount, reason }
    ↓
BriqService.give(senderId, recipientId, amount, reason)
    ├── Check sender daily balance (DB read)
    ├── Deduct from sender allocation (DB write)
    ├── Credit recipient received balance (DB write)
    └── Log transaction (DB write)
    ↓
NotificationService.notifyRecipient(recipientId, message)
    ↓
adapter.continueConversation(storedRef, sendDM)
    ↓
Bot → Azure Bot Service → Microsoft Teams → DM to Alice
    ↓
Bot responds to sender: confirmation message in chat
```

### /praise Reaction Flow

```
User types /praise @Bob for the team
    ↓
PraiseHandler posts Adaptive Card to channel
    ↓
DB: praise record { id, recipientId, messageActivityId }
    ↓
Team members add emoji reactions to the praise message
    ↓
Teams → Azure Bot Service → messageReaction activity → POST /api/messages
    ↓
ReactionHandler.onReactionsAdded(context)
    ↓
Look up praise by context.activity.replyToId
    ↓
BriqService.grantReactionBriq(recipientId, reactorId)
    ↓
DB: decrement reactor daily allocation, credit recipient
    ↓
(On praise settlement): NotificationService.notifyRecipient(recipient, summary)
```

### Daily Allocation Reset Flow

```
Cron trigger (midnight or configured time)
    ↓
SchedulerService.resetDailyAllocations()
    ↓
DB: for each user, set daily_allocation = X (configured per group)
    ↓
(Daily summary job): aggregate anonymised giving activity
    ↓
BotService.postSummary(groupChannelId, summaryCard)
    ↓
Azure Bot Service → Team's configured summary channel
```

### Web App Admin Flow

```
Admin loads web app → authenticates (SSO or credentials)
    ↓
Browser → REST API /api/admin/groups (GET)
    ↓
GroupService.listGroups(adminId) → DB query
    ↓
Admin creates/updates group → REST API /api/admin/groups (POST/PATCH)
    ↓
GroupService.upsertGroup(data) → DB write
    ↓
Admin configures channel → REST API /api/admin/groups/:id/channels
    ↓
DB write: group_channels table
```

### Personal Stats Flow

```
User visits web app → authenticates
    ↓
Browser → REST API /api/stats/me (GET)
    ↓
StatsService.getUserStats(userId) →
    DB: transactions WHERE user_id = userId (own rows only)
    ↓
Response: { given: [...], received: [...], balances: { groupId: balance } }
    ↓
Web app renders personal dashboard
```

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-500 users | Single Node.js process hosting bot + REST API. PostgreSQL on same server or managed instance. Cron runs in-process. |
| 500-10k users | Extract REST API to separate process (already structured for this). Move cron to separate worker process or hosted scheduler. Add connection pooling (pgBouncer or Prisma connection pool). |
| 10k+ users | Horizontal scaling of bot and API processes. Redis for conversation reference store (faster than DB for high-frequency lookups). Distributed cron lock. Read replicas for stats queries. |

### Scaling Priorities

1. **First bottleneck: conversation reference lookups.** Every proactive DM requires a DB lookup. Extract to Redis cache at ~1k+ active users.
2. **Second bottleneck: daily reset transaction volume.** Resetting all user allocations in a single transaction blocks. Move to batched updates with a queue at scale.

## Anti-Patterns

### Anti-Pattern 1: Storing Conversation References Only in Memory

**What people do:** Use an in-memory `ConcurrentDictionary` (common in Microsoft samples) to hold conversation references.

**Why it's wrong:** Process restart loses all references — the bot can no longer DM any user. Any multi-instance deployment loses references held by other instances.

**Do this instead:** Persist conversation references to the database on capture. Upsert on every turn so they stay fresh (serviceUrl can change).

### Anti-Pattern 2: Bot-Owned Business Logic Inside Activity Handlers

**What people do:** Write database queries and business rules directly inside the `onMessage` handler function.

**Why it's wrong:** Handlers become untestable, duplicate code spreads across handlers, and the web app REST API cannot share the same logic.

**Do this instead:** Handlers are thin — they parse context, call a service method, and format the response. All business rules live in the service layer.

### Anti-Pattern 3: Using Multi-Turn Dialogs for Commands

**What people do:** Implement a waterfall dialog to collect `/give` arguments step by step ("Who do you want to give to?" → "How many?" → "Reason?").

**Why it's wrong:** Multi-turn state is complex, error-prone, and creates a slow experience. Microsoft's own UX guidance states "multi-turn experiences in chat" are a Teams anti-pattern. Briq's core value is frictionless giving.

**Do this instead:** Require all arguments inline (`/give @Alice 3 great teamwork`) and return a helpful error card if arguments are missing.

### Anti-Pattern 4: Reaction Events on User-Sent Messages

**What people do:** Try to capture emoji reactions on a message the human user typed.

**Why it's wrong:** The Teams Bot Framework only delivers `messageReaction` events for messages sent by the bot itself. Reactions on user-authored messages do not trigger bot events.

**Do this instead:** The bot posts the praise card. Reactions on the bot's card trigger events correctly.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Azure Bot Service | Incoming: POST /api/messages with JWT. Outgoing: HTTPS to serviceUrl from activity. | Bot must respond within 15 seconds or Teams retries. Long work must be deferred async. |
| Microsoft Teams | Mediated entirely through Azure Bot Service — never contacted directly by bot code. | Proactive messages use global serviceUrl endpoint, not per-conversation. |
| Microsoft Graph API | REST calls with app-level token for proactive install or reading member lists. | Required if bot needs to DM users who have never interacted with it. Admin-level permissions needed. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Bot handlers ↔ Service layer | Direct function calls (same process) | No serialization overhead. Service layer must remain synchronous-safe for async handler context. |
| Service layer ↔ Database | ORM queries (Prisma recommended) | All DB access goes through service layer — handlers never query DB directly. |
| REST API routes ↔ Service layer | Direct function calls (shared package import) | Same service package imported by both bot and API. Prevents logic duplication. |
| Web app ↔ REST API | HTTPS REST with JSON | JWT auth. Web app has no direct DB access. |
| Scheduler ↔ Service layer | Direct function calls or internal HTTP endpoint | In-process cron calls service functions directly. External scheduler (e.g., Azure Functions Timer) calls a secured internal endpoint. |
| Bot ↔ Web app | No direct connection | They share the database. Web app reads/writes through REST API; bot reads/writes through service layer. |

## Build Order Implications

Components have the following hard dependencies:

```
Database schema + migrations
    ↓
Service layer (BriqService, GroupService)
    ↓
Bot adapter + activity handler skeleton
    ↓
Command handlers (/give, /status, /help)
    ↓
Reaction handler + praise flow
    ↓
Notification service (proactive DMs)
    ↓
Scheduler (daily reset, summary post)
    ↓
REST API routes
    ↓
Web app (admin panel, stats dashboard)
```

**Rationale:** The database schema is the foundation — all other components depend on it. Service layer before handlers so handlers are always thin from the start. Bot commands before web app because the bot is the primary product surface. REST API before web app because the web app has nothing to talk to otherwise.

## Sources

- [Microsoft Teams Activity Handlers and Bot Logic — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/bot-concepts) (updated 2025-06-10, HIGH confidence)
- [Send Proactive Messages — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/send-proactive-messages) (updated 2025-12-31, HIGH confidence)
- [Conversation Events (Message Reactions) — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/subscribe-to-conversation-events) (updated 2026-03-17, HIGH confidence)
- [Azure Bot Service and Microsoft Teams Architecture and Message Flow](https://moimhossain.com/2025/05/22/azure-bot-service-microsoft-teams-architecture-and-message-flow/) (2025, MEDIUM confidence)
- [Microsoft Teams SDK Evolution 2025 — Voitanos](https://www.voitanos.io/blog/microsoft-teams-sdk-evolution-2025/) (2025, MEDIUM confidence)
- [Bot Framework SDK Deprecation Notice](https://learn.microsoft.com/en-us/azure/bot-service/bot-builder-basics-teams) — archived Dec 31 2025

---
*Architecture research for: Briq — Teams bot + web app appreciation platform*
*Researched: 2026-03-31*
