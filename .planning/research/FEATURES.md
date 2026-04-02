# Feature Landscape: Slack Integration (v2.0)

**Domain:** Peer appreciation / social recognition platform (Slack bot integration)
**Researched:** 2026-04-02
**Confidence:** HIGH (Slack API capabilities), HIGH (Teams→Slack mapping), MEDIUM (Slack-specific UX differentiators)

---

## Context

This document focuses on the Slack integration milestone. The v1.0 Teams feature set is fully shipped. The question is: how do existing features map to Slack's interaction model, and what Slack-specific patterns should be adopted?

Existing features to port:
- `/give`, `/status`, `/convert`, `/help`, `/praise` slash commands
- Emoji reaction handling (praise cards trigger briq gifting on reaction)
- Daily anonymous community summary (scheduled, channel-posted)
- Welcome DM and onboarding flow
- Admin web panel (group wizard, settings, deployment tab)
- Personal dashboard (balance cards, history)

---

## Slack Interaction Model vs Teams Interaction Model

Understanding the capability gap and the interaction model differences is the prerequisite for all mapping decisions.

### Slash Commands

Slack slash commands are structurally identical to Teams slash commands at the protocol level:

- Triggered by `/command text` in any channel, DM, or private channel
- Slack sends an HTTP POST to the app's request URL within 3 seconds
- Response must acknowledge within **3 seconds** (same constraint as Teams' 5-second window, actually tighter)
- Responses can be **ephemeral** (only the invoker sees it) or **in-channel** (everyone sees it)
- Slash commands can include user mentions in the text (`@user` is translated to `<@U012ABCDEF>` in the payload)
- Commands cannot be used in threads (same Teams limitation applies)
- Command name collisions: most recently installed command wins — avoid generic names

**Mapping: All five Briq commands (`/give`, `/status`, `/convert`, `/help`, `/praise`) map cleanly to Slack slash commands with no architecture change.**

**Key difference from Teams:** In Teams, slash commands are registered in the app manifest's `commandLists` array. In Slack, each command is registered separately in the app configuration dashboard and given its own request URL (or all can point to the same server). Bolt.js routes by command name in code.

### Block Kit vs Adaptive Cards

Slack uses **Block Kit** instead of Teams' Adaptive Cards. They are conceptually similar (JSON-based, composable UI blocks) but the schemas are completely different.

| Capability | Teams Adaptive Cards | Slack Block Kit |
|------------|---------------------|-----------------|
| Text sections | `TextBlock` | `section` with `text` |
| User picker | `Input.ChoiceSet` with user graph query | `users_select` or `multi_users_select` element |
| Buttons | `Action.Submit` | `button` element in `actions` block |
| Images | `Image` | `image` block or element |
| Dividers | `ColumnSet` | `divider` block |
| Context/metadata | `Container` | `context` block |
| Modals | Task modules | Modals (views) with `views.open` |
| Input forms | Adaptive Card forms | Modal input blocks |

**All Adaptive Card JSON must be rewritten as Block Kit JSON.** There is no conversion tool. This is the most significant implementation effort of the Slack port.

The `@microsoft/teams.cards` builder used in v1 does not work for Slack. Slack has no official equivalent typed builder library (as of 2026-04-02) — Block Kit messages are constructed as plain JSON objects or using the `@slack/types` package for TypeScript definitions.

### Emoji Reactions (Reacji)

Slack's reaction system is functionally equivalent to Teams' reaction system for the Briq use case:

- `reaction_added` event fires when any user adds any emoji reaction to any message
- Event payload includes: reactor's user ID, emoji name, channel ID, and message timestamp (`ts`)
- `item_user` field provides the original message author's ID (may be absent for webhook/bot messages)
- Requires the `reactions:read` scope to subscribe to reaction events
- Requires the `reactions:write` scope to add reactions programmatically
- Rate limit: Tier 3 (50+ per minute) — adequate for a team-scale bot

**Mapping: The `/praise` emoji reaction mechanic maps directly.** When a user reacts to a `/praise` card posted in Slack, the `reaction_added` event fires with the reactor's ID and the channel/message context. The settlement logic (accumulate reactions → trigger briq gifts → post settlement DM) is identical in concept. Only the event subscription mechanism differs (Events API subscription vs Teams bot activity handler).

**Critical difference:** In Teams, the bot must be installed in a channel to receive reaction events. In Slack, the bot must have `reactions:read` scope and the channel must be accessible to the bot. Private channels require explicit invitation.

**Custom emoji for praise cards:** Slack supports custom workspace emoji. Groups can configure a custom briq emoji that appears in the praise card and is used for identification. If a custom emoji is used for reactions (e.g., `:briq:`), the `reaction_added` event still fires with the emoji name, allowing the bot to identify briq-specific reactions.

### Proactive DMs (Recipient Notifications)

Slack proactive DM pattern:

- Call `conversations.open` with the user's ID to get or create a DM channel
- Call `chat.postMessage` with the returned channel ID
- Required scopes: `chat:write`, `im:write`
- The user does not need to have interacted with the bot first (unlike some platforms)
- DMs persist across sessions (unlike Teams ephemeral responses)

**Mapping: Recipient DM notifications (give confirmation, first-briq-received moment, settlement DMs) all map cleanly.** The Teams pattern of opening a conversation reference is replaced by `conversations.open` + `chat.postMessage`.

**No equivalent of Teams' DM queue / flush-on-interaction pattern:** In Teams, bots cannot proactively DM users unless the bot is installed for that user (enterprise consent flow). In Slack, any bot with `im:write` scope can DM any workspace member without prior interaction — the queue fallback mechanism is not needed. This is a simplification.

### App Home (New in Slack, No Teams Equivalent)

Slack has a first-class **App Home** surface that does not exist in Teams. It is a private, per-user tab inside the app's entry in the Slack sidebar.

Structure:
- **Home tab**: Fully customizable Block Kit view, up to 100 blocks, published per-user via `views.publish`
- **Messages tab**: 1:1 conversation between user and bot (standard messaging)
- **About tab**: Auto-populated from app metadata

Triggered by: `app_home_opened` event (fires when user opens the tab)

Capabilities:
- Display personalized data (balances, history)
- Interactive buttons and menus (e.g., initiate a `/give` without typing the command)
- Acts as a persistent personal dashboard inside Slack itself

**This is Slack's answer to "I want to see my stats without leaving Slack."** The Teams equivalent is the web app personal dashboard accessed via a browser. In Slack, the App Home can replicate part of the personal dashboard experience natively.

### Modals (Slack Equivalent of Teams Task Modules)

Slack modals are dialog boxes triggered by `trigger_id` from user interactions:

- Triggered within 3 seconds of a user action (button click, slash command, shortcut)
- Support up to 3 stacked views
- Block Kit input elements: plain text, single/multi-select menus, user pickers, date/time pickers, radio buttons, checkboxes
- Built-in validation and error display per field
- `private_metadata` carries context between views (max 3000 chars)

**Use case for Briq:** The `/give` command on Teams prompts for group selection when a user belongs to multiple groups — this was done via Adaptive Card with button choices. In Slack, this can be done as a modal with a select menu, which is more standard UX.

### Global and Message Shortcuts

Slack shortcuts are discoverable UI entry points distinct from slash commands:

- **Global shortcuts**: Available in the message composer and search bar — no channel/message context required. Up to 5 per app.
- **Message shortcuts**: Appear in message context menus — retain the message's context. Up to 5 per app.
- Both open modals (require trigger_id)
- Users discover them through visual menus rather than remembering command syntax

**Potential Briq use cases:**
- Global shortcut: "Give a briq" — opens a modal with user picker and reason field; lower barrier than remembering `/give`
- Message shortcut: "Praise this message" — turns any message into a praise card with one click from the context menu

These are differentiators, not table stakes — the slash commands are sufficient for parity, but shortcuts lower the friction floor significantly.

### Scheduled Messages (Daily Community Summary)

Slack provides `chat.scheduleMessage` for future-delivery messages:

- Posts to any channel at a Unix timestamp (up to 120 days in advance)
- Same Block Kit formatting as regular messages
- Can be listed (`chat.scheduledMessages.list`) and cancelled (`chat.deleteScheduledMessage`)
- Only requires `chat:write` scope

**Mapping: The daily anonymous community summary scheduler maps directly.** The existing cron-based scheduler sends a message at a configured time. In Slack, the same logic works — `chat.scheduleMessage` can be called when the summary is computed, or `chat.postMessage` can be called from a cron job at the configured time.

**Timezone note:** The Teams implementation configures a summary time per group. Slack workspaces have a timezone setting, but individual users may be in different timezones. The summary time should remain group-configurable (admin setting), not auto-derived from Slack workspace timezone.

---

## Table Stakes for Slack Bot

Features users expect when installing a Slack appreciation bot. Missing any of these = product feels incomplete or broken.

| Feature | Why Expected | Slack Mechanism | Complexity | Teams Delta |
|---------|--------------|-----------------|------------|-------------|
| `/give @user [amount] [reason]` command | Core appreciation act; all Slack bots use slash commands as primary interface | Slash command + ephemeral response; parse `<@USERID>` from text | LOW | Rewrite command handler; Block Kit response instead of Adaptive Card |
| Recipient DM notification | If giving feels like shouting into a void, givers stop | `conversations.open` + `chat.postMessage` with Block Kit | LOW | Replace conversation reference pattern with `conversations.open` |
| `/status` command with balance display | Users need to know their allocation and received balance | Slash command + ephemeral Block Kit response | LOW | Rewrite Block Kit message only |
| `/convert` command | Already established in Teams; users expect the same mechanic | Slash command + ephemeral response | LOW | Rewrite Block Kit message only |
| `/help` command | In-context help is non-negotiable for adoption | Slash command + ephemeral Block Kit message | LOW | Rewrite Block Kit message only |
| `/praise` command with public card | Public appreciation layer; how community warmth is created | Slash command + `chat.postMessage` (in-channel, visible to all) | MEDIUM | Full Block Kit card rewrite; reaction listener wired to Slack Events API |
| Emoji reaction → briq gifting | Users expect reactions to do something if the bot posted a card with reactions | Events API `reaction_added` subscription | MEDIUM | Replace Teams activity handler with Slack Events API subscription |
| DM settlement after praise period | Participants expect to know what happened | `chat.postMessage` to each reactor and recipient | LOW | Replace Teams proactive DM with Slack proactive DM |
| Daily community summary | Expected by orgs that configured it in Teams; warmth signal for the group | `chat.scheduleMessage` or cron + `chat.postMessage` | LOW | Replace Teams scheduled message with Slack equivalent |
| Welcome DM on install | Cold-start problem exists on Slack too; app installs die silently without activation | `app_home_opened` event OR `member_joined_channel` event | MEDIUM | Replace Teams install event handler with Slack event equivalent |
| Graceful error handling | Wrong user, insufficient balance, wrong syntax — must produce clear feedback | Ephemeral `chat.postEphemeral` responses | LOW | Same logic, Block Kit error messages |
| Slack OAuth app installation flow | Slack apps require workspace-level OAuth install; admins must authorise the bot | OAuth 2.0 flow with Bolt.js `InstallProvider` | HIGH | Net-new; Teams used Azure Bot Service registration; Slack uses OAuth |

---

## Differentiators (Slack-Specific Enhancements)

Features that go beyond command parity and use Slack's unique capabilities to create a better experience than Teams v1.

| Feature | Value Proposition | Slack Mechanism | Complexity | Notes |
|---------|-------------------|-----------------|------------|-------|
| App Home personal dashboard | Users see their balance, history, and give stats without leaving Slack or opening a browser | `app_home_opened` → `views.publish` with Block Kit | MEDIUM | No Teams equivalent; replaces/supplements web dashboard for Slack users; shows giveable + received balance, recent activity |
| "Give a briq" global shortcut | Discoverable entry point for new users who don't remember `/give`; appears in compose menu | Global shortcut → modal with `users_select` + plain text input | MEDIUM | Reduces friction for infrequent users; complements slash command |
| "Praise this message" message shortcut | Turn any message into a praise card with one click from context menu | Message shortcut → modal confirmation → `chat.postMessage` praise card | MEDIUM | Context-aware; no equivalent in Teams; lowers barrier to `/praise` significantly |
| Multi-group selection via modal | When user belongs to multiple groups, prompt with a rich modal instead of a text-based prompt | Slash command text `[group]` arg + fallback to modal `static_select` | LOW | Cleaner than Teams card-based group selection; Slack modals are native pattern |
| Custom briq emoji reactions | Using a workspace-specific `:briq:` emoji makes praise cards feel native to the workspace | Custom emoji configuration in Slack workspace; used in Block Kit message text and as reaction trigger | LOW | Same as Teams custom emoji concept; easier to configure in Slack (no Azure Portal) |
| Ephemeral command responses | Status and balance info should only be visible to the invoker — ephemeral by default | `response_type: "ephemeral"` in slash command response | LOW | Aligns with privacy values; cleaner than Teams cards which post in channel |

---

## Anti-Features (Deliberately Not Building for Slack)

These are Slack-native patterns that competitors use but Briq should not adopt. They are listed explicitly because they may be suggested during development.

| Anti-Feature | Why Requested | Why Problematic | What to Do Instead |
|--------------|---------------|-----------------|-------------------|
| Reacji Channeler-style auto-forward | Slack has a built-in Reacji Channeler app; feels natural to forward all recognised messages to a #kudos channel | Creates a public feed of individual recognitions; enables implicit ranking and social pressure; contradicts privacy values | Daily anonymous community summary in the configured channel is the right visibility mechanism |
| Public briq balance in user profile or channel topic | Some appreciation bots post recipient totals publicly | Enables comparison and social status signalling; contradicts core value | Balances are strictly private to each user |
| Notification when a colleague gives someone else a briq | "Be the first to react!" mechanics are common in social apps | Unsolicited nudges that are not about the recipient; creates FOMO-driven giving | No notifications except those directly relevant to the recipient |
| Leaderboards in App Home or summary | Tempting because App Home can display rich ranked data | Same reason as Teams: erodes intrinsic motivation, creates exclusion | App Home shows your own stats only |
| `/give` or reaction-giving in thread replies | Threads are a natural context; some bots listen to thread reactions | Slack's slash commands cannot be invoked in threads; reaction events in threads are edge cases; adds complexity for marginal use | Keep `/give` and praise reactions scoped to top-level messages in configured channels |
| Slack Connect (cross-workspace appreciation) | Slack Connect lets external partners into shared channels; could enable cross-org giving | Multi-org briq economies require shared group membership and balance scoping that doesn't exist; privacy guarantees across org boundaries are much harder | Restrict bot to workspace-internal channels only in v2 |

---

## Feature Dependencies (Slack-Specific)

```
[Slack OAuth App Installation]
    └──required by all features──> [Bot token (xoxb-) with correct scopes]
                                       └──requires──> [Slack App config in api.slack.com dashboard]
                                       └──requires──> [OAuth redirect URL in web app]

[/give Slack command]
    └──requires──> [Slash command registered in Slack App config]
    └──requires──> [User identity mapping: Slack user ID ↔ Briq user record]
    └──requires──> [conversations.open for recipient DM]
    └──requires──> [Block Kit: give confirmation message]

[/praise Slack command]
    └──requires──> [Slash command registered]
    └──requires──> [chat.postMessage (in-channel)]
    └──requires──> [Block Kit: praise card]
    └──requires──> [reaction_added event subscription (Events API)]
                       └──requires──> [reactions:read scope]
                       └──requires──> [Event subscription URL configured in Slack App]
    └──requires──> [Praise settlement DMs]
                       └──requires──> [im:write scope]

[App Home personal dashboard]
    └──requires──> [app_home_opened event subscription]
    └──requires──> [views.publish API call]
    └──requires──> [Block Kit: balance + history view]
    └──requires──> [User identity mapping (Slack user ID → Briq user)]

[Global shortcut: "Give a briq"]
    └──requires──> [Global shortcut registered in Slack App config]
    └──requires──> [Modal with users_select + text input]
    └──requires──> [trigger_id captured from shortcut payload]
    └──requires──> [/give logic reused]

[Message shortcut: "Praise this message"]
    └──requires──> [Message shortcut registered in Slack App config]
    └──requires──> [trigger_id captured from message context]
    └──requires──> [Message context: channel + ts of source message]
    └──requires──> [/praise logic reused]

[Daily community summary]
    └──requires──> [Bot is member of configured summary channel]
    └──requires──> [chat:write scope]
    └──requires──> [Cron job or chat.scheduleMessage]
    └──requires──> [Existing anonymisation layer (shared with Teams)]

[Slack user identity mapping]
    └──required by all commands──> [users.info API to get Briq-side identity]
    └──requires──> [users:read scope]
    └──NOTE──> [Slack user ID (U...) is different from Teams AAD ID; separate lookup table or identity field needed]
```

### Dependency Notes

- **OAuth install is the foundation.** Unlike Teams (which used Azure Bot Service and an admin consent URL), Slack requires a full OAuth 2.0 installation flow that the web app must handle. The bot token is issued per-workspace. This is net-new infrastructure with no Teams equivalent.

- **User identity mapping is the critical cross-cutting concern.** The existing Briq user records use Teams AAD IDs (from `@microsoft/teams.apps` context). Slack users have a separate Slack user ID (`U...`). The Briq user model needs a `slackUserId` field. The first time a Slack user runs any command, the bot must look up or create the Briq user record mapped to their Slack ID.

- **Block Kit rewrites are all leaf-node work** — they affect presentation only, not business logic. The economy invariants, balance calculations, and privacy guarantees are platform-agnostic and live in the shared PostgreSQL layer.

- **reaction_added scope covers all channels the bot is in.** The bot only needs `reactions:read` and the event subscription URL — no per-channel setup. This is simpler than the Teams emoji reaction pattern.

- **App Home is optional but high-value.** It does not block command parity (all commands work without it) but it provides a meaningful Slack-native experience improvement.

- **Shortcuts are optional and additive.** They reuse existing slash command logic and open modals — no new business logic required. Complexity comes from the modal UX, not the backend.

---

## MVP Recommendation for Slack Integration

### Phase: Command Parity (must ship)

Minimum viable Slack integration — same appreciation experience as Teams, no more.

1. Slack OAuth app installation flow (bot + web app)
2. User identity mapping (Slack user ID → Briq user record)
3. `/give` slash command with Block Kit response + recipient DM
4. `/status` slash command with ephemeral Block Kit response
5. `/convert` slash command with ephemeral Block Kit response
6. `/help` slash command with ephemeral Block Kit response
7. `/praise` slash command with in-channel Block Kit card + emoji reaction settlement
8. `reaction_added` event subscription (wired to praise settlement)
9. Daily anonymous community summary (cron + `chat.postMessage`)
10. Welcome DM on install / first interaction
11. Admin web panel updates: Slack workspace tab, channel config for Slack groups

### Phase: Slack-Native Enhancements (add after parity validated)

Features that use Slack's unique surfaces to improve the experience.

1. App Home personal dashboard (`app_home_opened` → `views.publish`)
2. "Give a briq" global shortcut (modal with user picker)
3. "Praise this message" message shortcut (context-aware praise from any message)

### Defer

- Slack Connect (cross-workspace) — out of scope for v2
- Slack Enterprise Grid support — no enterprise customers yet; adds token management complexity

---

## Slack Required OAuth Scopes Summary

| Scope | Purpose |
|-------|---------|
| `commands` | Slash command registration |
| `chat:write` | Post messages in channels and DMs |
| `im:write` | Open and write to DM conversations |
| `reactions:read` | Subscribe to `reaction_added` events |
| `reactions:write` | Add reactions to messages (optional — for praise card acknowledgement) |
| `users:read` | Resolve Slack user IDs to profile info |
| `channels:join` | Join configured channels where bot should post summaries |

---

## Competitor Slack Interaction Patterns (Reference)

| Bot | Core Give Mechanic | Uses Reactions? | Uses Slash Commands? | Uses Shortcuts? | Has App Home? |
|-----|-------------------|-----------------|---------------------|-----------------|---------------|
| HeyTaco | Emoji mention (🌮 @user) in message text | No (emoji in text) | Yes (secondary) | No | No |
| Bonusly | `/give @user 10 points reason` | No | Yes (primary) | No | No |
| Karma | `@user++` mention in text | Limited | Yes | No | No |
| **Briq (proposed)** | `/give @user [amount] [reason]` | Yes (praise settlement) | Yes (primary) | Yes (shortcut entry points) | Yes (balance/history) |

Briq's interaction model is deliberately more intentional than HeyTaco's emoji-mention pattern. Typing `/give` requires deliberate action. This is a feature, not a limitation — it filters out accidental or casual giving and makes each briq feel more meaningful.

---

## Sources

- [Implementing Slash Commands — Slack Developer Docs](https://docs.slack.dev/interactivity/implementing-slash-commands) (HIGH confidence — official docs)
- [Block Kit Elements — Slack Developer Docs](https://docs.slack.dev/reference/block-kit/block-elements/) (HIGH confidence — official docs)
- [App Home — Slack Developer Docs](https://docs.slack.dev/surfaces/app-home/) (HIGH confidence — official docs)
- [Modals — Slack Developer Docs](https://docs.slack.dev/surfaces/modals) (HIGH confidence — official docs)
- [reaction_added event — Slack Developer Docs](https://docs.slack.dev/reference/events/reaction_added/) (HIGH confidence — official docs)
- [reactions.add method — Slack Developer Docs](https://docs.slack.dev/reference/methods/reactions.add/) (HIGH confidence — official docs)
- [chat.scheduleMessage — Slack Developer Docs](https://docs.slack.dev/reference/methods/chat.scheduleMessage/) (HIGH confidence — official docs)
- [Implementing Shortcuts — Slack Developer Docs](https://docs.slack.dev/interactivity/implementing-shortcuts/) (HIGH confidence — official docs)
- [Installing with OAuth — Slack Developer Docs](https://docs.slack.dev/authentication/installing-with-oauth/) (HIGH confidence — official docs)
- [Bolt for JavaScript — @slack/bolt v4.6.0](https://www.npmjs.com/package/@slack/bolt) (HIGH confidence — official SDK)
- [Sending and Scheduling Messages — Slack Developer Docs](https://docs.slack.dev/messaging/sending-and-scheduling-messages/) (HIGH confidence — official docs)
- [HeyTaco — Employee Recognition for Slack](https://heytaco.com) (MEDIUM confidence — competitor product analysis)
- [9 Best Slack Employee Recognition Apps 2025 — Springworks](https://www.springworks.in/blog/best-slack-employee-recognition-apps/) (MEDIUM confidence — market overview)
- [Guidelines for Global and Message Shortcuts — Slack](https://api.slack.com/start/designing/shortcuts) (HIGH confidence — official design guidelines)

---
*Feature research for: Briq v2.0 — Slack integration milestone*
*Researched: 2026-04-02*
