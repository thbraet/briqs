# Technology Stack

**Project:** Briq — Appreciation Platform
**Researched:** 2026-03-31 (Teams v1.0), updated 2026-04-02 (Slack v2.0 additions)
**Confidence:** HIGH (Teams section), HIGH (Slack section — verified against official Slack docs and npm registry)

---

## Existing Stack (Teams v1.0 — Do Not Re-Research)

The Teams stack is validated and shipped. See CLAUDE.md for the authoritative record.
Summary: Node 22 + TypeScript 6 + `@microsoft/teams.apps` 2.0.6 + Prisma 7 + PostgreSQL + Next.js 15 + Auth.js v5 + shadcn/ui + Tailwind 4 + pnpm + Turborepo 2.9.1.

---

## Slack v2.0 Stack Additions

### What Changes

Nothing in the existing stack is replaced. The Slack integration adds one new app (`apps/bot-slack`) and schema migrations to the existing `@briqs/db` package. All business logic in `@briqs/services` is reused without modification.

---

### Core Addition: Slack Bot Framework

| Package | Version | Purpose | Why |
|---------|---------|---------|-----|
| `@slack/bolt` | ^4.6.0 | Slack bot framework | Official Slack-maintained framework for Node.js bots. Handles slash command routing, event subscriptions (reaction_added, app_home_opened, app_mention), OAuth app installation flow, request signature verification, and response acknowledgement. The only non-deprecated option for new Slack bot development. |
| `@slack/web-api` | ^7.15.0 | Slack Web API client | Ships inside `@slack/bolt` as a peer dependency; you also install it directly to call `client.chat.postMessage`, `client.conversations.history`, `client.users.lookupByEmail`, and `client.reactions.add` in service helpers that accept a typed `WebClient`. Latest version: 7.15.0 (published ~20 days ago as of April 2026). |

**Why Bolt over raw HTTP:** Bolt handles request signature verification (HMAC-SHA256 of every inbound request), URL verification challenges, acknowledgement within the 3-second Slack deadline, token rotation, retry handling, and OAuth state management. Implementing these correctly from scratch is error-prone and Bolt's tests are Slack's own integration tests.

**Why `@slack/bolt` 4.x over 3.x:** v4 is the current major; v3 is still maintained but v4 adds work objects, AI-related features, and aligns with the current Slack App manifest v2 format. No breaking changes that affect Briq's use case.

---

### OAuth and Installation Storage

| Package | Version | Purpose | Why |
|---------|---------|---------|-----|
| `@slack/bolt` (built-in) | ^4.6.0 | OAuth flow, InstallationStore interface | Bolt exposes an `installationStore` interface with `storeInstallation`, `fetchInstallation`, `deleteInstallation` callbacks. Implement these three methods against the existing `@briqs/db` Prisma client — no extra library needed. |

**Implementation pattern:** Bolt's built-in `FileInstallationStore` is for development only. For production, implement the three-method interface directly in the Slack bot app using `prisma` from `@briqs/db`. The installation object from Slack contains `bot.token`, `team.id`, `team.name`, `appId`, and `tokenType` — store these in a new `SlackInstallation` Prisma model (see schema additions below).

---

### HTTP Mode (Not Socket Mode)

Use Bolt's `ExpressReceiver` (HTTP mode), not Socket Mode.

**Reason:** Railway is the existing bot deployment target. Railway's own engineering blog documented that Socket Mode halted message delivery under their infrastructure and required switching to HTTP routes on the Bolt SDK. Slack's official docs state: "Once deployed and published in a team setting, we recommend using HTTP request URLs." Socket Mode caps at 10 concurrent WebSocket connections per app — unacceptable for multi-workspace production. HTTP mode uses the existing Railway long-running process model, supports horizontal scaling, and gets Slack's event-delivery retry guarantees.

**Bolt ExpressReceiver** starts an Express server on a configurable port — same pattern as the existing Teams bot (`app.start(port)`). The health check endpoint from the Teams bot (`/health`) can be replicated on the Slack bot's receiver router.

---

### Prisma Schema Additions

The following models must be added to `packages/db/prisma/schema.prisma` as part of the v2.0 migration:

**`SlackInstallation`** — stores one row per Slack workspace that installs the app:
```prisma
model SlackInstallation {
  id           String   @id @default(cuid())
  teamId       String   @unique  // Slack workspace ID (T...)
  teamName     String
  botToken     String            // xoxb-... bot token for this workspace
  botUserId    String            // Bot's own Slack user ID (U...)
  appId        String
  installedAt  DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@map("slack_installations")
}
```

**`SlackUserConversation`** — maps Slack user IDs to their DM channel IDs (parallel to existing `UserConversation` which maps Teams user IDs):
```prisma
model SlackUserConversation {
  id             String   @id @default(cuid())
  userId         String            // maps to User.id (platform-agnostic)
  slackUserId    String            // Slack U... ID
  teamId         String            // Slack workspace T... ID
  dmChannelId    String            // Slack DM channel C... or D... ID
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@unique([slackUserId, teamId])
  @@map("slack_user_conversations")
}
```

**`User` model additions** — add `slackUserId` as an optional nullable field to support cross-platform identity linking:
```prisma
// Add to existing User model:
slackUserId   String?  @unique  // Slack user ID when known
slackTeamId   String?           // Slack workspace ID when known
```

**`Group` model additions** — add Slack-specific configuration columns:
```prisma
// Add to existing Group model:
slackTeamId                    String?   // Slack workspace ID this group is deployed in
slackSummaryChannelId          String?   // Slack channel ID for community summaries
```

**`PraiseMessage` model** — needs a Slack variant or a platform discriminator. Simplest approach: add nullable `slackMessageTs` and `slackChannelId` alongside existing `teamsMessageId`. The `teamsMessageId` field is already `@unique` — add `slackMessageTs` + `slackChannelId` as a composite unique:
```prisma
// Add to existing PraiseMessage model:
slackMessageTs  String?   // Slack message timestamp (used as message ID)
slackChannelId  String?   // Slack channel the praise was posted in

@@unique([slackChannelId, slackMessageTs])
```

---

### User Identity Resolution

The critical cross-platform identity problem: Users are stored with their Teams AAD object ID as `User.id`. Slack users have a different ID space (`U012AB3C4`). Email is the bridge.

**Resolution flow at Slack give/command time:**
1. Receive Slack user ID from the slash command payload (`body.user_id`)
2. Call `client.users.info({ user: slackUserId })` — requires `users:read` scope — to get their email address
3. Look up `User` by `email` in Prisma
4. Cache the `slackUserId → User.id` mapping in `SlackUserConversation`

**Required scopes for identity:** `users:read` + `users:read.email`

**Alternative (for recipient resolution in /give):** Slack slash commands include the user ID of the sender but NOT the recipient. The recipient is a mention in the command text (`/give 3 to @alice for helping`). Slack sends mentions as `<@U012AB3C4>` — parse this to extract the Slack user ID, then resolve via the same email bridge.

**No additional npm package needed** — `@slack/web-api` (bundled with Bolt) provides `client.users.info()` and `client.users.lookupByEmail()`.

---

### Required Slack App OAuth Scopes

Configure in Slack App manifest under `oauth_config.scopes.bot`:

| Scope | Purpose |
|-------|---------|
| `commands` | Register slash commands (/give, /status, /convert, /help, /praise) |
| `chat:write` | Send DMs and post to channels (confirmations, notifications, community summary) |
| `chat:write.public` | Post to channels the bot hasn't been invited to (community summary channel) |
| `reactions:read` | Read reactions on praise messages (subscribe to `reaction_added` event) |
| `reactions:write` | Add emoji reaction to praise cards (confirmation tick) |
| `users:read` | Look up user info by Slack user ID |
| `users:read.email` | Get email address for Teams/Slack identity bridging (must request alongside `users:read`) |
| `im:write` | Open DM channels proactively (for welcome DM and notifications) |
| `im:history` | Read DM channel history (for flush-on-interaction pattern — check for pending messages) |
| `channels:history` | Read channel messages (for `conversations.history` lookup when reaction_added fires — needed to identify which praise card received the reaction) |
| `app_mentions:read` | Receive app_mention events (optional: handle @Briq mentions gracefully) |

**Not needed:** `users:write`, `admin.*` scopes, `files:*`, `pins:*`, `bookmarks:*`.

---

### Development Tooling Additions

| Tool | Purpose | Notes |
|------|---------|-------|
| Slack CLI (`slack`) | App manifest push, local development tunnel | Official Slack CLI; alternative to ngrok; `slack run` creates a local dev tunnel and routes events to `localhost`. Install with `brew install slack-cli` or from Slack's CLI docs. |
| ngrok | Expose local Slack bot port during development | Alternative to Slack CLI tunnel; same pattern as Teams dev tunnels. Use if Slack CLI tunnel is unreliable. |
| Slack App Manifest (YAML) | Declarative app configuration | Store as `apps/bot-slack/slack-manifest.yaml` in the repo; push via Slack CLI or paste into the App Dashboard. Defines slash commands, event subscriptions, OAuth scopes, and bot display name. |

---

### What NOT to Add

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `@slack/rtm-api` | RTM API is deprecated; Slack has shut down new RTM connections for most event types | `@slack/bolt` with HTTP mode |
| Socket Mode (`@slack/socket-mode` directly) | Unreliable on Railway (documented failure); 10-connection cap; not allowed in Slack Marketplace | `ExpressReceiver` (HTTP mode) |
| A separate process for the Slack OAuth redirect handler | Bolt's `ExpressReceiver` already registers `/slack/oauth_redirect` and `/slack/install` routes on the same Express process | No extra process needed |
| `slack-block-builder` (third-party) | Adds a dependency for something Bolt already handles via plain JS objects; Block Kit JSON is simple enough to write typed | Plain TypeScript objects typed against `@slack/web-api`'s `KnownBlock` union type |
| Redis for installation token storage | Adds infra complexity; PostgreSQL is already present and handles ACID storage of bot tokens; Redis is only appropriate if you have thousands of workspaces with hot-path token lookups | Prisma `SlackInstallation` model |
| `passport-slack` | OAuth library for user-facing Slack login; Briq's web app uses Microsoft Entra ID (not Slack) for admin login; this is unrelated | Not applicable |
| Separate Railway service for Slack bot | Unnecessary cost and ops overhead for v2.0; the Slack bot can run on the same Railway service as the Teams bot, on a different port, or as a second process in the same Procfile | Single Railway service with two processes, or separate Railway services if isolation is needed |

---

### Deployment Model

**Recommended: Separate Railway service (`bot-slack`)**

The Teams bot (`apps/bot`) is already deployed on Railway. The Slack bot should be a separate Railway service in the same project for these reasons:
1. Different environment variables (Slack tokens vs Teams credentials) — Railway services have isolated env var sets
2. Independent restart/scaling — a Teams issue shouldn't restart the Slack bot
3. Clearer operational separation — health checks, logs, and deploys are per-service
4. Future-proofing — if one bot needs a different Node version or memory allocation, they're independent

Both services share the same PostgreSQL database (Railway PostgreSQL plugin or external Neon/Supabase).

**Monorepo structure:**
```
apps/
  bot/          ← existing Teams bot (@briqs/bot) — no changes
  bot-slack/    ← new Slack bot (@briqs/bot-slack)
packages/
  db/           ← shared, extended with new Slack models
  services/     ← shared, no changes needed
```

The Slack bot app (`apps/bot-slack`) is structured identically to `apps/bot`: TypeScript, Vitest, `tsx` for dev, `tsc` for build. It imports `@briqs/db` and `@briqs/services` as workspace packages — the same packages that power the Teams bot.

**Port allocation:**
- Teams bot: `PORT=3978` (existing)
- Slack bot: `PORT=3979` (or Railway assigns dynamically per service)
- Both expose `/health` for Railway health checks

---

### Integration Points with Existing Packages

**`@briqs/services` — zero changes needed**

All service functions (`recordGive`, `getGiveableBalance`, `recordPraiseGive`, `recordReactionBriq`, `runDailyReset`, etc.) accept `senderId`, `recipientId`, and `groupId` as plain strings. As long as the Slack bot resolves Slack user IDs to the same `User.id` values stored in Prisma, every service function works without modification.

**`@briqs/db` — schema migrations only**

Add the four schema changes listed above (new models + nullable columns on existing models). No existing query code changes. The `prisma` client exported from `@briqs/db` is shared between both bots and the web app.

**Command handler pattern:** The Teams bot handlers (`handleGive`, `handleStatus`, etc.) accept a generic `send: (text: string) => Promise<any>` function and a `sendDm(app, userId, text)` helper. The Slack bot should implement identical interfaces but backed by `client.chat.postMessage`. This means command logic can potentially be extracted to `@briqs/services` later, but for v2.0 the Slack bot will have its own command handler files that mirror the Teams bot's structure.

**Scheduler:** The daily reset scheduler (`node-cron`) currently runs inside `apps/bot`. The Slack bot needs its own scheduler instance for community summaries at Slack-configured times. For v2.0, run a separate scheduler in `apps/bot-slack`. (Longer term, the scheduler could be extracted to a shared package, but that's not required for v2.0.)

---

### Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| `@slack/bolt` ^4.6.0 | Node.js 18+ | Node 22 (existing) is fully supported |
| `@slack/web-api` ^7.15.0 | Node.js 18+ | Ships inside `@slack/bolt`; install separately for explicit types |
| `@slack/bolt` 4.x | TypeScript 5.x / 6.x | Full TypeScript support; types bundled in package |
| `@slack/bolt` + Express | `ExpressReceiver` exposes a `router` property | Add `/health` route via `receiver.router.get('/health', ...)` |

---

### Installation

```bash
# In apps/bot-slack (new workspace package)
pnpm add @slack/bolt @slack/web-api dotenv node-cron
pnpm add -D typescript tsx vitest @types/node
```

`@slack/bolt` bundles `@slack/web-api` as a dependency, but install `@slack/web-api` explicitly to get the named types (`WebClient`, `KnownBlock`) without going through Bolt's re-exports.

No changes to `apps/bot`, `apps/web`, `packages/services`, or root `package.json`.

---

### Slack-Specific App Manifest (YAML skeleton)

```yaml
display_information:
  name: Briq
  description: Give appreciation to your teammates
  background_color: "#1a1a2e"

features:
  bot_user:
    display_name: Briq
    always_online: false
  slash_commands:
    - command: /give
      description: Give briqs to a teammate
      usage_hint: "[amount] to @person for [reason]"
      should_escape: false
    - command: /status
      description: Check your briq balance
      should_escape: false
    - command: /convert
      description: Convert received briqs to giveable briqs
      usage_hint: "[amount]"
      should_escape: false
    - command: /help
      description: Show all Briq commands
      should_escape: false
    - command: /praise
      description: Praise a teammate publicly
      usage_hint: "@person for [reason]"
      should_escape: false

oauth_config:
  redirect_urls:
    - https://your-slack-bot.railway.app/slack/oauth_redirect
  scopes:
    bot:
      - commands
      - chat:write
      - chat:write.public
      - reactions:read
      - reactions:write
      - users:read
      - users:read.email
      - im:write
      - im:history
      - channels:history

settings:
  event_subscriptions:
    request_url: https://your-slack-bot.railway.app/slack/events
    bot_events:
      - reaction_added
      - app_home_opened
  interactivity:
    is_enabled: false
  org_deploy_enabled: false
  socket_mode_enabled: false
  token_rotation_enabled: false
```

---

## Sources

**Slack Official Documentation (HIGH confidence)**
- [Bolt for JavaScript — Official Docs](https://docs.slack.dev/tools/bolt-js/) — Framework overview, ExpressReceiver, command handling
- [@slack/bolt on npm](https://www.npmjs.com/package/@slack/bolt) — Latest version 4.6.0 confirmed
- [@slack/web-api on npm](https://www.npmjs.com/package/@slack/web-api) — Latest version 7.15.0 confirmed
- [Authenticating with OAuth — Bolt JS](https://docs.slack.dev/tools/bolt-js/concepts/authenticating-oauth/) — InstallationStore interface signatures, storeInstallation/fetchInstallation/deleteInstallation
- [Comparing HTTP and Socket Mode — Slack](https://docs.slack.dev/apis/events-api/comparing-http-socket-mode/) — HTTP recommended for production; Socket Mode capped at 10 connections
- [reaction_added event — Slack](https://docs.slack.dev/reference/events/reaction_added/) — Event structure, item.channel, item.ts fields
- [conversations.history — Slack](https://docs.slack.dev/reference/methods/conversations.history/) — Retrieving original message by ts for reaction context
- [users.lookupByEmail — Slack](https://docs.slack.dev/reference/methods/users.lookupByEmail/) — Email-based user lookup; requires users:read.email scope
- [App manifest reference — Slack](https://docs.slack.dev/reference/app-manifest/) — Manifest structure, slash_commands, oauth_config, event_subscriptions
- [Adding custom HTTP routes — Bolt JS](https://docs.slack.dev/tools/bolt-js/concepts/custom-routes/) — ExpressReceiver.router for /health endpoint

**Community Sources (MEDIUM confidence — verified against official docs)**
- [Bolt JS GitHub releases](https://github.com/slackapi/bolt-js/releases) — v4.6.0 release date October 28, 2024; actively maintained
- [Railway + Slack Socket Mode failure](https://blog.railway.com/p/slack-overflow) — Railway engineering blog documenting Socket Mode unreliability; HTTP mode required
- [Turborepo + Bolt JS monorepo template](https://github.com/light-ski/turborepo-reactrouter-template) — Confirms pnpm monorepo + Turborepo + Bolt JS is a working combination

---

*Stack research addendum for: Slack bot integration (Briq v2.0)*
*Researched: 2026-04-02*
