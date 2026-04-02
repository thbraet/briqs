# Pitfalls Research

**Domain:** Teams bot + Slack bot + peer appreciation platform with virtual currency
**Researched:** 2026-03-31 (Teams, v1) / 2026-04-02 (Slack integration, v2)
**Confidence:** HIGH (Teams pitfalls from official docs + verified sources) / HIGH (Slack pitfalls from official Slack docs + verified community sources)

---

## Part 1: Teams Pitfalls (v1.0 — Existing)

### Pitfall 1: Building on Bot Framework SDK Instead of M365 Agents SDK

**What goes wrong:**
Starting the project on the Azure Bot Framework SDK (or TeamsFx) results in building on an archived, unsupported foundation. The Bot Framework SDK GitHub repository was archived in late 2024. Support tickets stopped being serviced after December 31, 2025. TeamsFx was officially deprecated September 2025 (support through September 2026). A rewrite becomes necessary before the platform reaches scale.

**Why it happens:**
Most Teams bot tutorials, Stack Overflow answers, and blog posts still reference the old SDK. The Microsoft documentation simultaneously covers both old and new SDKs without a clear "start here" directive. Developers trust search results without checking publication dates.

**How to avoid:**
Start on the Microsoft 365 Agents SDK from day one. It is the explicit successor to Bot Framework SDK and is designed for exactly this use case: multi-channel agents (Teams first, Slack/WhatsApp later in the Briq roadmap). The M365 Agents SDK supports C#, JavaScript, and Python. Verify: the official migration guide is at `learn.microsoft.com/en-us/microsoft-365/agents-sdk/bf-migration-guidance`.

**Warning signs:**
- Tutorial references `TeamsActivityHandler` from `botbuilder-teams` package (old SDK)
- Package.json contains `botbuilder` or `botframework-connector` as primary dependencies
- Code imports from `@microsoft/teamsfx`

**Phase to address:**
Phase 1 (foundation / bot scaffolding). The SDK choice must be locked before any bot logic is written.

---

### Pitfall 2: Teams Response Timeout Causing Duplicate Briq Awards

**What goes wrong:**
The Teams platform requires a bot HTTP response within 15 seconds (ideally 5). If the `/give` command handler performs database writes, sends a notification to the recipient, posts a response, and logs analytics synchronously in one request, it will occasionally time out. Teams then retries the request. The bot processes it again and awards briqs twice — a critical correctness failure for a currency system.

**Why it happens:**
The synchronous "do everything in the handler" pattern works perfectly in local testing where the database is fast. It fails intermittently in production under load or cold start conditions (serverless). The retry arrives with the same payload but no retry indicator, making it indistinguishable from a new request.

**How to avoid:**
Two defences are required together:
1. **Idempotency keys**: Every incoming activity has an `id` field. Store processed activity IDs in a deduplication table with a short TTL (e.g. 10 minutes). Before processing any state-mutating command, check this table. If already processed, return 200 immediately with a cached response.
2. **Respond first, act second**: Acknowledge the activity immediately with a `202 Accepted` or an instant provisional response ("Sending your briq..."), then perform database writes and recipient notification asynchronously via a background job/queue. Send the final confirmation via proactive messaging.

**Warning signs:**
- Command handler performs database writes before sending the HTTP 200 response
- No deduplication table or idempotency check in the codebase
- Tests only run against a fast local database (never simulate slow writes)

**Phase to address:**
Phase 1 (bot foundation). The idempotency pattern must be established before any currency-mutating commands are implemented.

---

### Pitfall 3: Proactive Messaging Failing Silently at the Critical "First Briq Received" Moment

**What goes wrong:**
The "first briq received" notification — identified as the single most critical UX moment in the project — relies on proactive messaging (the bot sending a message without a user initiating it). Proactive messaging requires a stored `conversationReference` for each user. If the bot has not yet had a conversation with a specific user in their personal scope, it cannot send them a direct message without additional Graph API permissions and pre-installation. The notification silently fails to deliver. The user never experiences the warm "aha moment". They become a passive non-participant.

**Why it happens:**
Developers test proactive messaging with accounts that already have the bot installed. In production, many users receive their first briq before ever having directly messaged the bot. The conversationReference does not yet exist for them.

**How to avoid:**
Either: (a) require org-wide installation by the Teams admin (so the bot is pre-installed for all users in personal scope — this is the most reliable path), or (b) use the Microsoft Graph API to proactively install the bot for a user before sending the first notification, which requires `TeamsAppInstallation.ReadWriteForUser.All` permission (requires admin consent). Design the admin onboarding flow around whichever approach is chosen. Never assume a conversationReference will exist.

**Warning signs:**
- Bot notification logic assumes `conversationReference` always exists in the database
- No admin pre-installation step in the onboarding documentation
- No error handling for "could not deliver notification" that triggers a fallback (e.g. in-channel mention)

**Phase to address:**
Phase 2 (notification architecture / onboarding flow). Must be solved before the first pilot user receives a briq.

---

### Pitfall 4: Privacy Violation Through Shared Group Context

**What goes wrong:**
The platform's strictest constraint is that no user can ever see another user's balance or history. In a multi-group scenario, a poorly designed query or API endpoint leaks this data. Common failure modes: an admin endpoint that returns all group member balances for display (intended for the admin UI) is inadvertently accessible to non-admins; a "group summary" query returns per-user breakdowns rather than aggregates; or a frontend component renders data from an API response that includes more fields than it displays (the unused fields are still in the DOM/network tab).

**Why it happens:**
Developers conflate "admin can see this" with "this data structure can exist on the wire." Data is often shaped server-side for convenience and filtered client-side — a pattern that is never safe for privacy-critical fields.

**How to avoid:**
Apply the principle of server-side data minimisation unconditionally: every API response must contain only the fields the requesting user is authorised to see for their own identity. No "extra fields that the frontend will ignore." Row-level security in the database should enforce this as a second layer. Write a test suite that logs in as User A and asserts that User B's balance, history, or stats never appear in any response.

**Warning signs:**
- API returns a full user object and the frontend picks out only the fields it needs
- Admin and user views share the same data-fetching service with filtering done in the UI layer
- No automated privacy tests (test as User A, assert no User B data anywhere in response)

**Phase to address:**
Phase 1 (data model and API design). Privacy constraints must be baked into the schema and access control from the first commit, not retrofitted.

---

### Pitfall 5: "Gamification Creep" Undermining the Anti-Competition Philosophy

**What goes wrong:**
Features that individually seem harmless accumulate into a competitive dynamic that contradicts Briq's core values. Examples: a daily summary that names who gave the most briqs; a streak counter ("You've given briqs 5 days in a row!"); a notification that says "You're in the top 10% of givers this week"; or even the store threshold notification phrased as "You're almost at the next reward tier!" Each of these is well-intentioned and present in competitor platforms, but together they recreate the comparison and competition mechanics Briq explicitly rejects.

**Why it happens:**
Engagement metrics (daily active users, streak retention, conversion rates) are standard product success measures. Product instincts trained on consumer apps reach for gamification patterns automatically. The constraint against competition is abstract until someone sees a specific example.

**How to avoid:**
Before implementing any notification, summary, or display feature, apply an explicit test: "Does this feature tell any user anything about how they compare to another user?" If yes, do not build it. Document this test as a written acceptance criterion for every feature that involves communication back to users. The daily community summary must be structured around collective totals and anonymised reasons — never individual attribution or rankings.

**Warning signs:**
- Feature spec includes words like "top," "streak," "rank," "most," "least," "compared to," or "average"
- Notification copy that references relative standing rather than absolute personal state
- Analytics dashboard that shows per-user breakdown visible to anyone other than that user

**Phase to address:**
Applies to every phase. Should be a standing item in every feature review. Establish the explicit test in Phase 1 documentation.

---

### Pitfall 6: Briq Supply Inflation from the Conversion Mechanic

**What goes wrong:**
The design states that converting received briqs to giveable briqs is at 1:1 with "no supply inflation." However, if the implementation does not atomically deduct from the received balance when adding to the giveable balance, race conditions or bugs create briqs from nothing. Separately: if the daily allocation system has any gap (e.g. cron job fails for a day, then double-allocates on catch-up), total supply becomes uncontrolled. In a small pilot these bugs are invisible; they become visible and trust-destroying when the store launches in v2.

**Why it happens:**
Currency mechanics seem simple in isolation. The invariant ("total briqs in circulation = sum of all allocations - sum of all expirations") is never written down as a testable assertion, so it is never verified.

**How to avoid:**
Model the briq economy as a ledger, not as balance fields. Every briq movement is a ledger entry (allocation, gift, conversion, expiry). The current balance is always computed from the ledger. This makes the invariant automatically testable: `sum(allocations) - sum(expirations) == sum(received_balances) + sum(giveable_balances)`. Write this as an automated assertion that runs on every test suite execution.

**Warning signs:**
- Balance tracked as a single integer field that is incremented/decremented in-place
- Conversion implemented as two separate UPDATE queries (not a transaction)
- No economy-invariant test in the test suite
- Daily allocation run by a cron job with no missed-run detection or idempotency guard

**Phase to address:**
Phase 1 (data model). Ledger architecture must be decided before any balance-mutating logic is written.

---

## Part 2: Slack Integration Pitfalls (v2.0 — New)

---

## Critical Pitfalls (Slack)

### Pitfall S1: Slack User IDs Are Not Globally Unique Across Workspaces

**What goes wrong:**
A Slack user ID (e.g. `U012AB3CD`) is scoped to a single workspace. The same person in two unrelated Slack workspaces has two completely different user IDs. If the implementation stores Slack user IDs as the primary identifier and tries to match across workspaces, or looks up users from a token issued for Workspace A using a Workspace B user ID, all lookups fail silently or return the wrong user.

For Briq specifically: users from one workspace cannot be resolved when switching workspace context. If the bot ever attempts to send a DM using a user ID captured from a different workspace's event, it will receive `user_not_found` from the API — or worse, match a different user who happens to share that ID format in an Enterprise Grid environment.

**Why it happens:**
Developers familiar with Teams (where AAD object IDs are globally unique across tenants) assume Slack works the same way. Slack's workspace-scoped identity is a fundamental architectural difference.

**Exception:** Enterprise Grid organisations issue a single enterprise-wide user ID per user. This only applies if the customer is on an Enterprise Grid plan.

**Prevention:**
- Store Slack user IDs paired with a `slackWorkspaceId` (team_id) column — never alone
- All Slack API calls must use the bot token for the specific workspace the user belongs to
- Use email address as the cross-platform identity bridge between Teams users and Slack users (email is stable across both platforms)
- Query `users.lookupByEmail` when you need to find a Slack user by their email; never try to guess or translate IDs
- When a user has both a Teams and a Slack identity in Briq, store them as separate `PlatformIdentity` records linked to the same internal `User` row

**Detection:** Systematic `user_not_found` errors on API calls; DM notifications failing to deliver; any query that JOINs on raw Slack user ID without also filtering by workspace ID.

**Phase to address:**
Phase 1 of v2 (data model extension). The `PlatformIdentity` schema must be defined before any Slack user data is written.

---

### Pitfall S2: Slack's 3-Second Response Timeout Causes Duplicate Briq Awards via Retries

**What goes wrong:**
Slack requires an HTTP 200 acknowledgment within 3 seconds of receiving a slash command or event. If the `/give` handler does its database writes, recipient notification, and response construction synchronously, it will occasionally miss the 3-second window. Slack then retries the request with the same payload. The retry is indistinguishable from a new command — it carries the same `trigger_id` and `command` fields. The bot awards briqs twice.

This is the same class of bug as the Teams timeout pitfall (Pitfall 2 above) but with a much shorter window: 3 seconds vs 15 seconds for Teams. Every Slack command handler that touches the database is at risk.

**Prevention:**
1. **Acknowledge immediately**: Return HTTP 200 (optionally with an instant ephemeral "Giving your briq..." message) within the handler, before any database access.
2. **Process asynchronously**: After acknowledging, do the actual work and send the final result via the `response_url` webhook provided in the slash command payload (valid for 30 minutes, up to 5 uses).
3. **Deduplication by `trigger_id`**: The `trigger_id` in a slash command payload is unique per invocation. Store processed `trigger_id` values in the same deduplication table used for Teams activity IDs, with a 10-minute TTL.

Slack also sends a `X-Slack-Retry-Num` HTTP header on retried event deliveries (for Events API, not slash commands). Check for this header in event handlers and skip processing if it is a retry for an already-processed event.

**Detection:** Duplicate ledger entries sharing the same `trigger_id` or `event_id`; users reporting double-awards.

**Phase to address:**
Phase 1 of v2 (Slack bot foundation). The ack-then-process pattern must be the default for all slash command handlers before any currency-mutating command is implemented.

---

### Pitfall S3: Sending a DM to a User Without Opening a Conversation First

**What goes wrong:**
The "first briq received" notification must be a DM. Unlike Teams (where the conversationReference pattern handles this), Slack requires an explicit two-step process: (1) call `conversations.open` with the user's ID to get a DM channel ID, then (2) call `chat.postMessage` with that channel ID. Attempting to pass a raw user ID as the `channel` parameter to `chat.postMessage` does not automatically open a DM in all contexts — behaviour varies by workspace configuration and scope.

More critically: a bot cannot DM a user who has disabled DMs from apps. If the workspace admin has turned off "Allow users to receive direct messages from apps and bots," all DM delivery fails with `cant_dm_bot` or `msg_blocked`. There is no way to detect this restriction before attempting delivery.

**Prevention:**
- Always call `conversations.open` first; use the returned `channel.id` for all DM delivery
- Treat DM delivery as a best-effort operation; implement a fallback: if DM delivery fails, post an ephemeral message in the channel where the `/give` command was issued, or queue the notification for next time the recipient uses a command
- Store the result of `conversations.open` (the DM channel ID) per user to avoid calling it repeatedly; invalidate when the bot receives an `app_uninstalled` or `tokens_revoked` event for the workspace
- Never DM every member of a workspace on bot installation — Slack's own best practice docs flag this as "extremely poor experience"

**Detection:** `cant_dm_bot`, `msg_blocked`, `channel_not_found` errors in DM delivery logs.

**Phase to address:**
Phase 2 of v2 (notification + onboarding). Must be solved before "first briq received" notification is implemented.

---

### Pitfall S4: Bot Tokens Are Per Workspace — Missing the Multi-Workspace Installation Architecture

**What goes wrong:**
When distributing to multiple Slack workspaces, each installation produces a unique bot token (`xoxb-...`) scoped to that workspace. If the implementation stores only one bot token (the developer's test workspace token hardcoded in `.env`), the bot works in one workspace and silently fails in all others. All API calls for other workspaces return `invalid_auth`.

A related failure: the bot attempts to use Workspace A's token to look up users from Workspace B's event payload. Since `user_id` values are workspace-scoped (see Pitfall S1), this is doubly broken.

**Prevention:**
- Implement the full OAuth 2.0 installation flow (`oauth.v2.access`) from day one, even for internal Briq deployments
- Store installation records in the database: `{ teamId, botToken, botUserId, installedAt, ... }` — one row per workspace installation
- On every incoming Slack event or slash command, extract `team_id` from the payload and look up the correct bot token before making any API call
- Use Bolt for JavaScript's built-in `InstallationStore` interface rather than manually managing tokens; configure a custom store backed by PostgreSQL
- If using token rotation (enabled per workspace), all refresh logic must be per-installation, not global

**Detection:** API calls returning `invalid_auth` for non-developer workspaces; events from multiple workspaces being processed with a single hardcoded token.

**Phase to address:**
Phase 1 of v2 (Slack bot foundation + OAuth installation flow). Token storage architecture must be in place before any real workspace can use the bot.

---

### Pitfall S5: Token Rotation Creates a One-Way Door With Race Conditions

**What goes wrong:**
Slack's optional token rotation provides security but introduces a critical operational pitfall: once enabled for an app, **token rotation cannot be turned off**. Access tokens expire in 12 hours. If the background process that refreshes tokens misses a cycle (server restart, deployment, DB lock contention), all API calls for that workspace fail until the token is manually recovered.

A second failure mode: token rotation uses refresh tokens that are single-use. If two processes simultaneously attempt to refresh the same token (e.g. two bot server instances during a rolling deploy), the first call succeeds and the second call returns `token_expired`. The second process now holds an invalid token with no automated recovery path — the workspace must reinstall the app.

**Prevention:**
- Do not enable token rotation unless the workspace count or security requirements specifically require it — for internal Briq deployments, the long-lived bot token is sufficient
- If token rotation is enabled, use a distributed lock (e.g. PostgreSQL advisory lock, Redis SETNX) around the refresh call to prevent simultaneous refreshes for the same workspace
- Monitor token expiry dates; alert 2+ hours before expiry so manual intervention is possible before users are impacted
- Do not manually revoke the original long-lived token after first refresh; Slack expires it automatically; manual revocation forces full reinstallation
- Enforce the "2 active tokens" limit awareness: refreshing more than twice within 12 hours will revoke older tokens, breaking concurrent requests

**Detection:** `token_expired` or `invalid_auth` errors spiking after deployments; workspace suddenly stops receiving any bot responses.

**Phase to address:**
Phase 1 of v2 (OAuth + token storage). Decision to enable/disable rotation must be made before any workspace installs the app.

---

### Pitfall S6: Slack Emoji Reaction Events Fire for ALL Reactions — Including the Bot's Own

**What goes wrong:**
When the Briq bot reacts to a message (e.g. to confirm a briq was given), the `reaction_added` event fires again — with the bot as the `user`. If the handler processes all `reaction_added` events without filtering by user type, the bot's own reactions trigger the appreciation flow. A bot awards a briq to itself or to the message author based on its own reaction, creating phantom briqs.

A related issue: `reaction_added` fires for reactions on any visible message, not just messages sent by the bot. If `/praise` works by reacting to arbitrary messages in a channel, the bot will receive `reaction_added` events for every emoji anyone adds to any message in every channel where the bot is present.

Additionally: the `item_user` field (the author of the reacted-to message) is absent when the message was sent by an incoming webhook or bot — the field is simply missing from the payload.

**Prevention:**
- Filter out reactions from bot users immediately: check if `event.user` matches the bot's own user ID (available via `auth.test`) and discard
- For `/praise` reactions specifically: only process reactions on messages that were explicitly designated as "praise messages" by the Briq bot (store message timestamps + channel IDs of bot-posted praise messages; ignore reactions on all other messages)
- Handle missing `item_user` gracefully — do not crash; treat it as "no recipient resolvable" and discard
- Subscribe only to `reaction_added` and `reaction_removed` events (not all message events) to limit event volume

**Detection:** Phantom briq awards appearing in the ledger with a bot user ID as sender; `item_user` missing errors in logs.

**Phase to address:**
Phase 2 of v2 (praise command + reaction handling). Bot reaction filtering must be in place before the praise command is tested in a real channel.

---

### Pitfall S7: Duplicate Event Delivery from Slack's Retry Mechanism

**What goes wrong:**
Slack retries failed event deliveries up to 3 times with exponential backoff. "Failed" means your server did not return HTTP 200 within 3 seconds. In practice, if your server is slow (DB query, cold start), Slack will send 2–4 copies of the same event. Each copy looks identical — same `event_id`, same `event_ts`. Without deduplication, the bot processes the briq award multiple times.

This is distinct from the slash command timeout (Pitfall S2): Events API retries arrive with a `X-Slack-Retry-Num` header, which slash command retries do not. However, relying solely on this header is dangerous — the header is not guaranteed if the request was dropped at the network layer before your server processed it.

**Prevention:**
- Check `X-Slack-Retry-Num` header in all event handlers; if present and > 0, look up the `event_id` in a short-term deduplication store and skip processing if already handled
- Store every processed `event_id` in Redis or PostgreSQL with a 10-minute TTL
- Acknowledge events immediately (HTTP 200) before queuing them for async processing — this is the only reliable way to stop retries
- Implement an in-process job queue (or use BullMQ) for all event processing; the HTTP handler does nothing except validate signature + enqueue + return 200

**Detection:** Duplicate ledger entries with the same `event_id` in the metadata column; users reporting double-awards from reactions.

**Phase to address:**
Phase 1 of v2 (Slack bot foundation). Deduplication must be in the event pipeline before any stateful command is handled.

---

### Pitfall S8: Slash Command Name Conflicts Between Apps

**What goes wrong:**
Slack allows multiple apps to register the same slash command name. The most recently installed app's version takes precedence and silently overrides all others. If another app in the workspace already uses `/give`, the Briq bot's `/give` command is invisible to users — they invoke the other app. There is no error; the command just does something unexpected or nothing.

The reverse also applies: if Briq is installed before a conflicting app, Briq's commands stop working when the conflicting app is installed. Users assume Briq is broken.

**Prevention:**
- Use a namespaced command prefix as a fallback option: `/briq give`, `/briq status`, etc. Slack allows slash commands with subcommands (everything after the command name goes into the `text` field)
- Document this limitation in the admin onboarding: "If another app uses /give, Briq's /give will stop working; contact your workspace admin or use /briq instead"
- Register both `/give` (primary, user-friendly) and `/briq` (fallback with subcommand routing) in the app manifest
- The admin web panel should surface a warning if command conflict is detected (not straightforward to detect via API — mainly a documentation/onboarding concern)

**Detection:** Users reporting that `/give` opens a different app; support tickets about commands not working in specific workspaces.

**Phase to address:**
Phase 2 of v2 (slash command implementation). Command routing must handle both `/give` and `/briq give` patterns from the start.

---

## Moderate Pitfalls (Slack)

### Pitfall S9: Rate Limits — chat.postMessage Is Tier 3 (50 req/min) but 1/sec Per Channel

**What goes wrong:**
Slack's `chat.postMessage` has a Tier 3 global rate limit (50+ per minute per token), but also a hard limit of **1 message per second per channel**. In a community summary posting scenario — where the bot sends a summary to the group channel AND individual DM confirmations to each member — burst posting will hit the per-channel limit. Slack returns HTTP 429 with a `Retry-After` header. If this header is ignored, the bot enters a self-reinforcing retry spiral that can pause all message delivery for 10 minutes.

**Prevention:**
- Respect the `Retry-After` header on every 429 response; use an exponential backoff queue
- For community summaries that involve multiple channels: stagger delivery with 1-second intervals between channels
- For DM blasts (e.g. daily allocation notifications to all members): process the queue at a controlled rate; do not fan out all DMs simultaneously
- `conversations.history` and `conversations.replies` are Tier 3 but restricted to 1 req/min for non-Marketplace apps created after May 29, 2025 — avoid polling these methods; use the Events API instead

**Phase to address:**
Phase 3 of v2 (community summary + scheduler integration).

---

### Pitfall S10: `app_uninstalled` Event Arrives Without Guaranteed Token Cleanup

**What goes wrong:**
When a workspace admin uninstalls the Briq app, Slack fires `app_uninstalled` followed by `tokens_revoked`. These events are not guaranteed to arrive in order, and there can be a gap between them. If the bot processes events between `app_uninstalled` and `tokens_revoked`, API calls with the still-technically-valid token may succeed briefly, then fail. Worse: if `app_uninstalled` is missed (the server was down), the bot continues attempting to use a revoked token, generating endless `invalid_auth` errors.

**Prevention:**
- Handle both `app_uninstalled` and `tokens_revoked` events; treat either as grounds to mark the workspace installation as `inactive` in the database
- After marking inactive: stop all scheduled jobs for that workspace; cancel pending DM queue entries; do not attempt further API calls
- On each API call, check if the workspace is still active before executing; treat `invalid_auth` as an implicit uninstall signal
- Surface uninstall events in the admin web panel: "Briq was removed from [workspace name] on [date]"

**Phase to address:**
Phase 1 of v2 (OAuth + installation lifecycle management).

---

### Pitfall S11: Block Kit Is Not Adaptive Cards — No Direct Port

**What goes wrong:**
The Teams bot uses `@microsoft/teams.cards` to build Adaptive Cards (JSON-based rich messages). Slack uses an entirely different format called Block Kit. There is no automated conversion layer. Attempting to send an Adaptive Card to Slack results in the message being dropped or rendered as raw JSON. Attempting to use a shared "message template" abstraction that outputs to both formats adds significant complexity.

Specific differences that affect Briq's appreciation flow:
- Adaptive Cards support `Action.Submit` with persistent card state; Block Kit interactive elements expire after ~30 days and cannot be updated after message delivery
- Block Kit supports only inline text and limited markdown (no HTML); rich formatting done differently
- Praise cards with reaction buttons need to be rebuilt entirely in Block Kit format

**Prevention:**
- Treat Teams and Slack message templates as separate implementations from the start; share only the data model (e.g. `PraiseCardData`), not the rendering code
- Use `@slack/web-api` types for Block Kit construction; do not use `@microsoft/teams.cards` for Slack messages
- Create a `MessageBuilder` interface with platform-specific implementations: `TeamsMessageBuilder` and `SlackMessageBuilder`
- Block Kit interactive elements (buttons, overflow menus) require subscribing to the `interactivity` feature and handling `block_actions` payloads separately from slash commands

**Phase to address:**
Phase 2 of v2 (message templates + praise card implementation).

---

### Pitfall S12: Slack App Needs Marketplace Listing to Avoid Strict Rate Limits on Conversations API

**What goes wrong:**
As of May 29, 2025, Slack imposed stricter rate limits on `conversations.history` and `conversations.replies` for non-Marketplace apps: **1 request per minute** with a maximum of 15 results per page. Internal apps and apps already in the Marketplace are exempt. If Briq uses `conversations.history` to backfill context or verify messages for the praise flow, and is not yet in the Marketplace, this limit will be hit immediately in any active channel.

**Prevention:**
- Do not rely on `conversations.history` for real-time bot operation; the bot should react to events as they arrive, not poll conversation history
- For `/praise` verification (checking that the praised message exists), store the message timestamp and channel ID when the `/praise` command is issued — do not retrieve via history
- If `conversations.history` is needed for administrative features (e.g. admin web panel showing past praise messages), implement it with rate limiting and caching; warn in the admin UI that this feature is rate-limited for non-Marketplace apps

**Phase to address:**
Phase 1 of v2 (architecture decision). The Events API-first design must be established before any feature reaches for the conversations history API.

---

### Pitfall S13: Ephemeral vs In-Channel Response Strategy Inconsistency

**What goes wrong:**
Slack slash command responses default to `ephemeral` (visible only to the invoking user). Appreciation actions like `/give` need to post something visible to the channel (to celebrate the act publicly) while keeping balance details private (ephemeral to the giver). Using the wrong `response_type` for each message type creates UX that is either too noisy (every give posts publicly, including the balance confirmation) or too private (the give is invisible to the team).

An additional gotcha: the initial HTTP 200 response from a slash command is a one-time opportunity for an ephemeral acknowledgment. Subsequent `response_url` calls can set different `response_type` values, but the `replace_original` and `delete_original` flags control whether they replace the acknowledgment or stack as new messages. Misusing these creates duplicate messages or orphaned "Giving your briq..." messages that never get cleaned up.

**Prevention:**
- Define the response strategy per command explicitly:
  - `/give`: ephemeral acknowledgment (balance deducted confirmation) + in-channel give announcement + recipient DM
  - `/status`: always ephemeral (balance is private)
  - `/convert`: always ephemeral (personal financial operation)
  - `/praise`: in-channel praise card + private DM to praised user
  - `/help`: always ephemeral
- Use `response_url` with `replace_original: true` to replace the provisional "Giving your briq..." message with the final confirmation
- Test every command's response type with another user present in the channel to verify what they see vs. what only the invoker sees

**Phase to address:**
Phase 2 of v2 (slash command implementation). Response type decisions must be documented in the command spec before any handler is written.

---

### Pitfall S14: Slack Workspace Isolation — One Group per Workspace vs. Multi-Group Support

**What goes wrong:**
The Teams bot supports users belonging to multiple Briq groups, with balance selection when a recipient is in multiple shared groups. In Slack, workspace context implies a specific group (one workspace = one Slack team). If a user is somehow in two Slack workspaces that both use Briq, they have two separate Slack identities (different user IDs, potentially different emails). The multi-group disambiguation logic from Teams cannot be ported directly to Slack.

A related issue: a user might have both a Teams identity and a Slack identity mapped to the same internal Briq user. If they use `/give` in Teams and `/give` in Slack targeting the same recipient, the recipient should have a unified received balance — not two separate balances per platform. This requires the cross-platform identity bridge to be working before dual-platform groups are possible.

**Prevention:**
- For v2, simplify to: one Slack workspace = one Briq group; do not support multi-group within a single Slack workspace in the first release
- Document the cross-platform scenario (Teams + Slack user in same Briq group) as a v3 concern
- The `PlatformIdentity` schema with email as the unification key (see Pitfall S1 prevention) is the prerequisite for any cross-platform balance unification

**Phase to address:**
Phase 1 of v2 (data model). Scope decision on cross-platform groups must be made before any user creation logic is written.

---

## Minor Pitfalls (Slack)

### Pitfall S15: Slack Signature Verification Is Non-Optional

**What goes wrong:**
Every HTTP request Slack sends to the bot includes a `X-Slack-Signature` header containing an HMAC-SHA256 signature of the request body using the app's Signing Secret. If this signature is not verified, any external actor can POST fake slash commands claiming to be Slack. A malicious POST of `/give @target 100` would award briqs with no legitimate user action.

Bolt for JavaScript verifies signatures automatically when using the built-in `App` constructor. The risk arises when developers bypass Bolt and handle raw HTTP requests — for example, a custom Express route for webhooks.

**Prevention:**
- Use Bolt for JavaScript exclusively for all Slack-facing HTTP handling; do not create raw Express routes for Slack endpoints
- If raw endpoints are necessary (e.g. for OAuth callback handling), use `@slack/bolt`'s `ExpressReceiver` and let it handle signature verification
- Never disable signature verification in production, even during debugging
- The Signing Secret is separate from the Bot Token; store both in environment variables; never log either

**Phase to address:**
Phase 1 of v2 (Slack bot foundation). Bolt's built-in verification is the default; the pitfall is opting out of it.

---

### Pitfall S16: Slack App Privacy Policy and Marketplace Requirements

**What goes wrong:**
If Briq is distributed beyond a single workspace (even to a handful of organisations), Slack classifies it as "commercially distributed at scale" and expects a Marketplace review. Without review, the app faces the strict `conversations.history` rate limits (see Pitfall S12) and potential enforcement action (token revocation, app suspension). Additionally, the Marketplace requires: a public privacy policy URL, a support email with 2-business-day response commitment, TLS 1.2+ on all endpoints, and a clear description of every data collection practice.

Specific privacy requirements that affect Briq:
- Must document that appreciation message content (the reason text) is stored and for how long
- Must document that user display names and IDs are stored
- Must provide a mechanism for users to request deletion of their data (GDPR Article 17 compliance)
- Cannot use workspace data to train LLMs (explicit Slack policy)

**Prevention:**
- Prepare the privacy policy and data retention documentation as part of v2 launch, not as an afterthought
- Implement a data export/deletion API in the admin panel (this is good practice regardless of Marketplace requirements, and aligns with the platform's not-for-profit transparency commitment)
- Use minimum necessary scopes; document the justification for each scope in the app listing
- Do not submit to the Marketplace without testing the full security review checklist

**Phase to address:**
Phase 3 of v2 (admin + distribution). Do not defer privacy policy beyond the first non-developer workspace installation.

---

### Pitfall S17: Slash Commands Cannot Be Invoked in Threads

**What goes wrong:**
Slack's slash commands (developer-registered) cannot be invoked from within message threads — only from the main channel composer. If a user is in a thread discussing work and tries to use `/give` directly in the thread, the command either fails or the response appears in the thread unexpectedly.

Briq's appreciation flow is designed to work "where the conversation is happening." If users are collaborating in a thread and want to give a briq in context, they must exit the thread, go to the channel, and invoke `/give` there. This friction may reduce spontaneous giving.

**Prevention:**
- Document this limitation explicitly in the user onboarding and `/help` response
- Design the `/give` confirmation message to clarify where it was given from ("You gave [person] a briq from #general")
- This is a Slack platform limitation and cannot be worked around; do not attempt hacky workarounds (e.g. listening for message events in threads that start with `/give`) — they will break when users update their Slack client

**Phase to address:**
Phase 2 of v2 (slash command UX). The limitation should be acknowledged in help text.

---

## Phase-Specific Warnings (Slack v2)

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|----------------|------------|
| Data model extension | User IDs stored without workspace scope | Enforce `(slackWorkspaceId, slackUserId)` compound key; use email as cross-platform bridge |
| OAuth installation flow | Single hardcoded bot token for all workspaces | Implement `InstallationStore` backed by PostgreSQL from the first line of OAuth code |
| Token rotation (if enabled) | Race condition on concurrent refresh | Distributed lock; monitor token expiry; consider deferring rotation until scale demands it |
| Slash command handlers | Synchronous processing exceeds 3-second limit | Ack-then-queue pattern on every state-mutating handler; `trigger_id` deduplication |
| Reaction handling | Bot's own reactions re-trigger praise flow | Filter `event.user === botUserId`; only process reactions on designated praise messages |
| Event delivery | Duplicate events from Slack retries | Deduplicate on `event_id`; store in short-TTL table; ack before processing |
| DM delivery | `cant_dm_bot` failures for restricted users | Always call `conversations.open` first; implement notification fallback to ephemeral in-channel |
| Community summary | Rate limiting on DM blasts | Stagger DM delivery at 1/sec; honour `Retry-After` on 429s |
| Block Kit messages | Porting Adaptive Card templates directly | Separate `MessageBuilder` implementations per platform |
| App distribution | Marketplace rate limits and review requirements | Prepare privacy policy and data retention docs before first non-developer workspace installation |

---

## Security Mistakes (Slack-Specific)

| Mistake | Risk | Prevention |
|---------|------|------------|
| Not verifying Slack request signatures | Any attacker can POST fake `/give` commands | Use Bolt for JavaScript which verifies signatures by default; never bypass it |
| Storing bot token without workspace isolation | Token leak exposes all workspaces' bot access | Store tokens encrypted per workspace; use `team_id` as lookup key |
| Using the same bot token across workspaces | API calls fail for non-developer workspaces | Implement per-workspace `InstallationStore` before any workspace goes live |
| Logging the full slash command payload | Exposes user display names, channel IDs, and command text (including appreciation reasons) | Log only `team_id`, `user_id`, `command`, and outcome; redact `text` field |
| Not cleaning up workspace data after `app_uninstalled` | Retained data after user revocation; potential GDPR violation | Handle `app_uninstalled` + `tokens_revoked` events; mark workspace inactive; honour deletion requests |
| Requesting excessive scopes (e.g. `channels:history`) | Slack Marketplace rejection; undermines trust; over-collection of conversation data | Minimum required scopes: `commands`, `chat:write`, `im:write`, `users:read`, `reactions:read`, `reactions:write` |

---

## Technical Debt Patterns (Teams — Existing)

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Balance as integer field (not ledger) | Simple schema, fast queries | Cannot audit transactions, invariant unverifiable, v2 store launch becomes rewrite | Never — ledger is not significantly more complex at start |
| Synchronous command handler (no queue) | Simpler code, easier to debug locally | Timeout-induced duplicate awards in production | Never for state-mutating commands; acceptable for read-only commands like `/status` |
| Skip idempotency checks in MVP | Faster initial build | First duplicate award in production destroys user trust in the currency | Never — idempotency is a one-time investment |
| Single-tenant bot registration only | Easier setup, no admin consent complexity | Cannot serve multiple pilot organisations without re-architecture | Acceptable only if confirmed single-org during entire v1 pilot |
| Hardcoding serviceUrl in bot config | One less config variable | Bot breaks for any organisation whose Teams instance uses a different service URL | Never — Teams documentation explicitly warns against this |
| Client-side privacy filtering | Less complex API layer | Any network interception reveals other users' data; client bugs leak data | Never — privacy constraints require server-side enforcement |

---

## Integration Gotchas (Teams — Existing)

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Teams message reactions (`messageReaction`) | Assuming reactions only arrive as `messageReaction` activity type | Also handle cases where they arrive as `message` type with `reactionsAdded`/`reactionsRemoved` fields; check both paths |
| Teams message reactions | Processing a reaction change as two separate events without deduplication | A reaction change fires remove + add in quick succession; deduplicate by user + message ID within a short window to avoid double-counting |
| Teams message reactions | Bot entering "typing..." state on every reaction | Treat `messageReaction` as an out-of-band event; return immediately without typing indicator |
| Teams proactive messaging | Using a hardcoded `serviceUrl` | Always use the `serviceUrl` from the incoming activity; it varies by tenant |
| Teams app installation | Assuming users have the bot in personal scope | Require org-wide admin installation, or use Graph API pre-installation before sending any proactive message |
| Teams multi-tenant | Creating new multi-tenant bot registrations post-July 2025 | Multi-tenant bot creation is deprecated; use single-tenant registration + M365 Agents SDK multi-channel approach |
| Teams admin consent | Building without testing the enterprise consent flow | Corporate IT departments often have "Do not allow user consent" set; test the full admin-consent path before any pilot |
| Daily cron (briq allocation) | Missing-run detection | Every allocation job run must be idempotent and record its execution; detect and alert on missed runs before users notice |

---

## Performance Traps (Teams — Existing)

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Loading full transaction history per balance display | `/status` becomes slow; admin panel times out | Store running balance as a materialised view updated by triggers, computed from ledger | ~500 active users with 30 days of history |
| Per-user database query on daily community summary generation | Summary job takes minutes on large groups | Aggregate in a single GROUP BY query; consider pre-computing daily totals in a summary table | Groups of ~100+ users |
| Emoji reaction fan-out in active channels | Every reaction in a busy channel triggers bot processing | Rate-limit reaction processing per message; ignore reactions on messages older than N hours | Channels with >50 active users during a busy day |
| Teams bot cold starts on serverless (Azure Functions Consumption plan) | First command of the day takes 8-12 seconds, hits Teams timeout | Use a dedicated compute plan (at minimum Basic App Service) or keep-warm pings | Any serverless deployment without warm-up strategy |
| Fetching user display names from Graph API on every notification | Notification latency grows; Graph API rate limits hit | Cache user display names with a reasonable TTL (e.g. 24 hours); batch lookups | Groups of ~50+ users generating concurrent notifications |

---

## "Looks Done But Isn't" Checklist (Updated for v2 Slack)

**Teams (v1 — existing):**
- [ ] **`/give` command:** Looks done when it sends a confirmation to the giver. Missing: recipient notification delivered; balance correctly deducted; idempotency guard in place; self-give blocked.
- [ ] **`/praise` command + reactions:** Looks done when reactions are counted. Missing: duplicate reaction events deduplicated; reaction removal handled; settlement summary posted after reaction window closes (not just accumulated forever).
- [ ] **Daily briq allocation:** Looks done when the cron job runs. Missing: idempotency (won't double-allocate if run twice); missed-run detection; allocation for newly added users who join mid-day.
- [ ] **Privacy:** Looks done when the UI only shows own data. Missing: API endpoints verified to not return other users' data; automated test suite asserting cross-user data isolation.
- [ ] **Multi-group support:** Looks done when a user can be in multiple groups. Missing: `/give` correctly identifies which group to deduct from; group disambiguation prompt only appears when ambiguous.
- [ ] **Daily community summary:** Looks done when it posts to a channel. Missing: anonymisation confirmed (no per-user attribution); minimum threshold respected (summary suppressed if activity is too low); posting time configured per group by admin.
- [ ] **Conversion mechanic:** Looks done when received briqs can become giveable briqs. Missing: atomic ledger transaction (not two separate updates); economy invariant test verifying no briqs were created or destroyed.
- [ ] **Proactive notification delivery:** Looks done when it works for the developer's own account. Missing: tested for a user who has never directly messaged the bot (conversationReference may not exist).
- [ ] **Teams app consent:** Looks done in a dev tenant with relaxed settings. Missing: tested against a tenant with enterprise IT consent policies ("Do not allow user consent").
- [ ] **Store threshold notification:** Looks done when it fires when balance crosses a threshold. Missing: rate-limiting to max once per day per user even if multiple thresholds crossed; suppressed if store is not yet live.

**Slack (v2 — new):**
- [ ] **Slack `/give` command:** Looks done when it sends an ephemeral confirmation. Missing: ack-then-queue pattern (HTTP 200 before database write); `trigger_id` deduplication; recipient DM via `conversations.open` + `chat.postMessage`; in-channel announcement with correct `response_type`.
- [ ] **Slack reaction handling:** Looks done when `reaction_added` events are processed. Missing: bot's own reactions filtered out; only reactions on designated praise messages processed; `item_user` missing case handled; deduplication by `event_id`.
- [ ] **Slack workspace installation:** Looks done when one workspace is installed. Missing: per-workspace `InstallationStore` in PostgreSQL; `app_uninstalled` + `tokens_revoked` handlers; workspace marked inactive on uninstall.
- [ ] **Slack identity mapping:** Looks done when user lookup by Slack ID works in the developer workspace. Missing: `(team_id, user_id)` compound key enforced; email as cross-platform bridge; tested with a second workspace where the same person has a different Slack user ID.
- [ ] **Slack DM delivery:** Looks done when DMs work in developer testing. Missing: `conversations.open` called before every new DM; fallback implemented for `cant_dm_bot`; DM blasts rate-limited to 1/sec.
- [ ] **Slack signature verification:** Looks done when Bolt is used. Missing: no custom Express routes bypassing Bolt for any Slack-facing endpoint.
- [ ] **Block Kit messages:** Looks done when messages render. Missing: interactive elements expire after ~30 days warning acknowledged; `block_actions` handler registered for any interactive elements in praise cards.

---

## Pitfall-to-Phase Mapping (Combined)

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Wrong SDK (Bot Framework instead of M365 Agents) | v1 Phase 1 | `package.json` contains `@microsoft/agents-sdk`; no `botbuilder` dependency |
| Timeout + duplicate awards (Teams) | v1 Phase 1 | Load test `/give` with slow DB write; verify no duplicate ledger entries |
| Proactive messaging gap (Teams) | v1 Phase 2 | Test delivering notification to fresh user who has never messaged the bot |
| Privacy violation | v1 Phase 1 | Automated test: log in as User A, assert no User B data in any response |
| Gamification creep | Every phase | Written checklist applied to every feature spec involving user communication |
| Economy inflation | v1 Phase 1 | Economy invariant test passes on every commit |
| Reaction event duplicates (Teams) | v1 Phase 2 | Integration test: fire reactionsAdded + reactionsRemoved for same user; verify net-1 award |
| Admin consent / enterprise deployment | v1 Phase 3 | Tested against tenant with "Do not allow user consent" policy |
| Slack workspace-scoped user IDs (S1) | v2 Phase 1 | Schema has `(slackWorkspaceId, slackUserId)` compound key; email bridge tested cross-workspace |
| Slack 3-second timeout + duplicates (S2) | v2 Phase 1 | Load test `/give` in Slack; `trigger_id` deduplication table; no duplicate ledger entries |
| Slack DM without conversations.open (S3) | v2 Phase 2 | Test DM delivery to user who has disabled DMs from apps; fallback fires correctly |
| Multi-workspace token isolation (S4) | v2 Phase 1 | Install on second test workspace; both workspaces receive correct bot responses |
| Token rotation race condition (S5) | v2 Phase 1 | Decision logged: rotation enabled or disabled; if enabled, distributed lock tested |
| Bot's own reactions trigger event (S6) | v2 Phase 2 | Bot reacts to a message; verify no briq is awarded; `item_user` missing case tested |
| Duplicate events from Slack retries (S7) | v2 Phase 1 | Event deduplication table present; same `event_id` processed only once under load |
| Slash command name conflict (S8) | v2 Phase 2 | `/briq give` subcommand routing works as fallback; documented in help text |
| Rate limiting on chat.postMessage (S9) | v2 Phase 3 | Community summary DM fan-out tested with >10 workspace members; 429 handling verified |
| `app_uninstalled` lifecycle (S10) | v2 Phase 1 | Simulate uninstall event; workspace marked inactive; scheduled jobs cancelled |
| Block Kit vs Adaptive Cards (S11) | v2 Phase 2 | No `@microsoft/teams.cards` imported in Slack code; `SlackMessageBuilder` is separate class |
| Conversations history rate limits (S12) | v2 Phase 1 | No `conversations.history` calls in bot's real-time event path |
| Ephemeral vs in-channel response strategy (S13) | v2 Phase 2 | Response type matrix documented; tested with second user present in channel |
| Workspace = group scope (S14) | v2 Phase 1 | Data model limits Slack groups to one per workspace; documented in schema comments |
| Signature verification bypass (S15) | v2 Phase 1 | No raw Express routes for Slack endpoints; Bolt used for all Slack HTTP handling |
| Privacy policy + Marketplace requirements (S16) | v2 Phase 3 | Privacy policy URL live before first non-developer workspace installation |
| Thread slash command limitation (S17) | v2 Phase 2 | `/help` output mentions thread limitation; UX tested in threads |

---

## Recovery Strategies (Combined)

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Built on deprecated Bot Framework SDK | HIGH | Full rewrite of bot layer; M365 Agents SDK migration is not drop-in; business logic can be preserved but transport/handler layer must be rewritten |
| Discovered duplicate briq awards in production (Teams or Slack) | MEDIUM | Audit ledger for duplicates using activity/trigger ID deduplication; issue corrective ledger entries; communicate transparently to affected users |
| Privacy leak discovered (user A can see user B's data) | HIGH | Immediately revoke the leaking endpoint; notify all potentially affected users; audit all endpoints; may require regulatory notification depending on jurisdiction |
| Proactive messaging not working (Teams) | MEDIUM | Retroactively request admin to perform org-wide installation; backfill missed "first briq received" notifications |
| Economy inflation discovered (briqs created from bugs) | HIGH | Freeze conversions temporarily; audit full ledger; determine root cause; issue corrective entries; communicate transparently |
| Slack workspace-scoped ID confusion — wrong user received briqs | HIGH | Audit all ledger entries created via Slack with no `(team_id, user_id)` compound key validation; reverse any cross-workspace mismatch awards; implement compound key retroactively |
| Slack bot token exposed or revoked | MEDIUM | Rotate the token immediately via Slack app settings; update the stored token in the database for that workspace; notify the workspace admin |
| Slack app suspended by Slack (policy violation) | HIGH | Review Slack Developer Policy; contact Slack support; implement required changes; resubmit for review; communicate downtime to affected workspaces |

---

## Sources

**Teams (v1):**
- Microsoft Learn — Bot Framework SDK to M365 Agents SDK migration: https://learn.microsoft.com/en-us/microsoft-365/agents-sdk/bf-migration-guidance
- Andrew Connell (Voitanos) — Teams development own goals and SDK churn analysis: https://www.voitanos.io/blog/microsoft-teams-development-own-goals/
- Microsoft Learn — Proactive messaging in Teams: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/send-proactive-messages
- Microsoft Learn — Rate limiting for Teams bots: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/rate-limit
- Microsoft Learn — Manage long-running bot operations: https://learn.microsoft.com/en-us/azure/bot-service/bot-builder-howto-long-operations-guidance?view=azure-bot-service-4.0
- Microsoft Learn — Teams message reaction events: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/subscribe-to-conversation-events
- Bonusly — Transparency and gaming the system in recognition programs: https://bonusly.com/post/transparency-gaming-the-system
- Guusto — Why recognition programs fail even with active users: https://blog.guusto.com/why-most-recognition-programs-fail-even-when-theyre-used
- NectarHR — 12 common employee recognition mistakes: https://nectarhr.com/blog/employee-recognition-mistakes
- All Digital Rewards — Pitfalls of peer recognition platforms: https://alldigitalrewards.com/blog/rethinking-peer-recognition-navigating-the-pitfalls-for-healthier-workplace-cultures/
- Bonusly — 5 peer-to-peer recognition ideas that fail: https://bonusly.com/post/5-peer-to-peer-recognition-ideas-prone-to-catastrophic-failure
- Microsoft Learn — Multi-tenant bot deprecation: https://learn.microsoft.com/en-us/answers/questions/2282177/what-impact-will-the-deprecation-of-multi-tenant-c
- Microsoft Learn — Teams apps permissions and consent: https://learn.microsoft.com/en-us/microsoftteams/app-permissions

**Slack (v2):**
- Slack Developer Docs — Implementing Slash Commands: https://docs.slack.dev/interactivity/implementing-slash-commands
- Slack Developer Docs — Rate Limits: https://docs.slack.dev/apis/web-api/rate-limits/
- Slack Developer Docs — Rate Limit Changes for Non-Marketplace Apps (May 2025): https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps/
- Slack Developer Docs — Token Types: https://docs.slack.dev/authentication/tokens/
- Slack Developer Docs — Using Token Rotation: https://docs.slack.dev/authentication/using-token-rotation/
- Slack Developer Docs — Installing with OAuth: https://docs.slack.dev/authentication/installing-with-oauth/
- Slack Developer Docs — reaction_added Event Reference: https://docs.slack.dev/reference/events/reaction_added/
- Slack Developer Docs — conversations.open Method: https://docs.slack.dev/reference/methods/conversations.open/
- Slack Developer Docs — chat.postMessage Method: https://docs.slack.dev/reference/methods/chat.postMessage/
- Slack Developer Docs — Marketplace App Guidelines and Requirements: https://docs.slack.dev/slack-marketplace/slack-marketplace-app-guidelines-and-requirements/
- Slack Developer Docs — App Developer Policy: https://docs.slack.dev/developer-policy/
- Slack Developer Docs — Block Kit: https://docs.slack.dev/block-kit/
- Slack Developer Docs — Interaction Guidelines for Apps: https://api.slack.com/start/planning/guidelines
- Bolt for JavaScript — Token Rotation Concepts: https://docs.slack.dev/tools/bolt-js/concepts/token-rotation/
- GitHub — bolt-js issues: Multiple reaction_added events fired: https://github.com/slackapi/bolt-js/issues/552
- GitHub — bolt-js issues: Receiving multiple requests from single event: https://github.com/slackapi/bolt-js/issues/914
- Microsoft Learn — Automate User Provisioning into Slack with Microsoft Entra ID: https://learn.microsoft.com/en-us/entra/identity/saas-apps/slack-provisioning-tutorial (email-based identity bridging)
- code.dblock.org — AI Slop: A Slack API Rate Limiting Disaster (March 2026): https://code.dblock.org/2026/03/12/ai-slop-a-slack-api-rate-limiting-disaster.html

---
*Pitfalls research for: Teams bot + Slack bot + peer appreciation platform with virtual currency (Briq)*
*Teams section researched: 2026-03-31 | Slack section researched: 2026-04-02*
