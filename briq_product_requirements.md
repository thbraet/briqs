# Briq — Product Requirements Document

## Overview

Briq is an appreciation platform that integrates into existing communication tools (Slack, Microsoft Teams, WhatsApp) and allows people within a community to give each other small tokens of appreciation called briqs. A dedicated web and/or mobile application handles administration, personal statistics, and gift redemption.

---

## Guiding Principles

Every product decision must be evaluated against these principles:

1. **Giving must be frictionless.** Any friction at the moment of giving suppresses spontaneous behavior.
2. **No comparison between users.** No user should ever be able to see another user's briq statistics, balance, or history.
3. **Appreciation must feel unexpected.** The system must never create a habit loop where briqs are expected as a reward for specific behavior.
4. **Intrinsic motivation only.** No leaderboards, rankings, streaks, or nudges that create competitive pressure.
5. **Physical redemption is the only personal public signal.** Visibility of individual appreciation happens in the real world through redeemed gifts, not on a screen.
6. **Community warmth is visible, individual scores are not.** Aggregate, anonymous appreciation dynamics are shared with the whole group to sustain engagement. Individual balances and histories are never visible to others.

---

## System Architecture

### Two Surfaces

**1. Chat Integration Layer (high-frequency)**
- Lives inside Slack, Microsoft Teams, and WhatsApp
- Handles all giving interactions
- This is where the majority of user activity happens

**2. Web / Mobile Application (low-frequency)**
- Admin configuration and group management
- Personal statistics dashboard (own behavior only)
- Gift redemption
- This surface is used infrequently

---

## User Roles

### Platform Admin (Briq team)
- Manages platform-level configuration
- Monitors for misuse
- Has no visibility into individual user data

### Group Admin
- Creates and manages one or more groups
- Configures the briq store for their group(s)
- Sets the gift budget
- Adds users to groups (via phone number for WhatsApp, or user account for Slack/Teams)
- Chooses which communication channel the group operates on
- Selects the daily summary delivery time
- Optionally configures a custom briq emoji for their group (Slack and Teams only)
- One store can serve multiple groups

### End User
- Gives and receives briqs via chat integrations
- Views their own statistics and balance in the web/mobile app
- Redeems received briqs for gifts

---

## The Briq Economy

### Daily Giveable Allocation
- Every user receives X briqs per day to give to others
- X is a configurable platform parameter, calibrated over time
- Unused giveable briqs expire at the end of the day — they do not roll over
- Users cannot exceed their daily giveable allocation under any circumstances

### Received Balance
- Starts at zero when a user joins a group
- Accumulates as other users give briqs to them
- Never expires
- Is private — no other user can see it

### Conversion (Received → Giveable)
- Users may convert a portion of their received briqs into giveable briqs at a **1:1 rate**
- This is encouraged: it keeps appreciation circulating without inflating the total supply
- The total number of briqs in circulation across a group remains predictable at all times: always proportional to (X × number of active users)
- Conversion does not increase the total supply — it redistributes existing briqs

### Redemption
- Users redeem received briqs for items in their group's briq store
- Redemption reduces the user's received balance
- The monetary value of all redeemable items must never exceed the group's configured gift budget
- Redemption is intentionally infrequent and meaningful

---

## Available Commands

All commands are used inside the chat integration (Slack, Teams, or WhatsApp). Everything else happens in the web/mobile app.

| Command | Description |
|---------|-------------|
| `/give [number] to [person] for [reason]` | Give briqs to a person with an optional reason message |
| `/praise [person] for [reason]` | Start a public group praise — others join by reacting with the briq emoji |
| `/convert [number]` | Convert received briqs into giveable briqs at a 1:1 rate |
| `/status` | Check your current received balance and remaining daily giveable allocation |
| `/redeem` | Opens a deep link to the store in the web/mobile app |
| `/help` | Lists available commands and brief descriptions |

---

## Core User Interactions

### Giving Briqs (Chat Integration)

**Command format:**
```
/give [number] to [person] [for reason]
```

- The `for` reason field is optional but strongly encouraged via UX
- The reason field placeholder text should read "what specifically did they do?" rather than a generic label, to nudge towards more meaningful messages
- Users are aware that their reason message will appear anonymously in the daily community summary — they should adapt the tone accordingly
- The number of briqs is variable (configurable by platform admin — may be locked to 1 in future if variable amounts create wrong incentives)
- The giver must have sufficient daily allocation remaining
- The recipient is notified immediately with the sender's name and message

**Balance selection:**
- If the giver and recipient share only one group: balance selection is automatic, no UI shown
- If the giver and recipient share multiple groups: the giver is prompted to select which group balance to give from
- This selector should appear only when necessary — never by default

**Sender visibility:**
- The recipient always sees who sent the briqs
- There is no anonymous giving option

### Praising Someone (Chat Integration)

The `/praise` command is a special giving interaction that invites the whole group to collectively appreciate someone. Unlike `/give`, a praise is a public, group moment — visible in the chat channel where it is initiated.

**Command format:**
```
/praise [person] for [reason]
```

- No briq number is specified — every participant who joins gives exactly one briq
- The `for` reason is written by the initiator and is visible to the whole group
- Anyone in the group can initiate a praise — there is no restriction on who can start one
- The command must be used in a group chat — it is not available in direct messages
- It does not need to be in the dedicated briq channel — any group channel where the bot is present is valid

**What the bot posts:**

When a `/praise` is initiated, the bot posts a formatted message in the group chat:

> 🧱 **[Initiator name]** is praising **[recipient name]**
>
> *"[reason]"*
>
> React with 🧱 to add your appreciation

**Joining a praise via emoji reaction:**

- Any group member can react to the praise message with the briq emoji (🧱 by default) to give one briq to the recipient
- Each member can react with the briq emoji exactly once per praise message — one reaction equals one briq
- Members can add as many other emojis as they like — only the designated briq emoji counts as a briq
- The briq is deducted from the reactor's daily giveable allocation
- If a member has exhausted their daily allocation, they cannot react with the briq emoji — but they can still react with any other emoji freely
- If a member attempts to react with the briq emoji but has no allocation remaining, the reaction is silently blocked and they receive a **private DM** from the bot:

> You're out of briqs for today — your allocation resets tomorrow. You can still show your support with another emoji 🙌

The warning is always private. It is never visible in the group chat.

**No confirmation on successful reaction:**

- Members who successfully give a briq via reaction receive no confirmation message — the reaction itself is the signal
- This keeps the praise moment fluid and uninterrupted

**Recipient notification:**

- The recipient receives a private DM summarising the praise once it has settled (e.g. after a reasonable inactivity window):

> **[Initiator name]** started a praise for you, and **[N] people** joined in 🧱
>
> *"[reason]"*

---

### The Briq Emoji

The briq emoji is the designated reaction emoji used to give a briq within a praise. It is the only emoji that triggers a briq transfer in the reaction mechanic.

**Default emoji:** 🧱 (brick)
- Universally available across Slack, Teams, and WhatsApp
- Visually distinct — rarely used in casual daily conversation
- Directly tied to the product name and metaphor: each briq given builds something together

**Custom emoji:**
- Group admins can replace the default 🧱 with a custom emoji specific to their community (e.g. a company mascot, a team symbol)
- Custom emoji support depends on platform capabilities — Slack and Teams support custom emoji; WhatsApp does not
- If a custom emoji is set, it applies to all praise interactions within that group
- The platform default (🧱) remains the fallback if no custom emoji is configured

---



- User receives a notification in the chat interface
- Notification includes: sender name, number of briqs, and the reason message if provided
- No aggregate statistics are shown in the chat interface

### Viewing Personal Statistics (Web / Mobile App)

Users can view only their own data:
- Current received balance (per group)
- Current daily giveable allocation remaining
- History of briqs given (to whom, when, for what reason)
- History of briqs received (from whom, when, for what reason)
- Redemption history

**What is never shown:**
- Any statistics about other users
- Any ranking or comparison
- Individual briq balances or histories of other users

### Redeeming Briqs (Web / Mobile App)

- User browses their group's briq store
- Items display their briq cost
- User selects an item and confirms redemption
- Received balance is deducted
- Fulfillment is handled by the platform (automated personalisation webshop backend)
- Minimal HR overhead required — the company pays the bill, the platform handles logistics

### Daily Community Summary (Dedicated Channel)

Each group has a dedicated channel within its chat application (Slack, Teams, or WhatsApp) that serves as the heartbeat of the community's appreciation culture. Once per day, the platform posts an automated summary of the previous day's briq activity.

**Summary contents:**
- Total number of briqs given in the group that day
- A list or word cloud of reason messages, displayed without any names attached
- No individual attribution of any kind — neither giver nor receiver is identified

**Tone and purpose:**
- The channel is celebratory and ambient, not analytical
- It reminds members that appreciation is happening around them and encourages continued giving
- Reason messages appearing here create an implicit community standard for thoughtful, genuine messages — no technical enforcement needed

**Timing:**
- Configurable per group by the admin
- Default suggestion: morning delivery, so members start their day with the previous day's warmth
- Groups with shift-based or non-standard rhythms should adapt this accordingly

**Minimum threshold:**
- If fewer than a configurable minimum number of briqs were given that day, no summary is posted
- This prevents quiet days from feeling louder than they are
- The minimum threshold is configurable by the admin

**What is never included:**
- Any named individual
- Any balance information
- Any comparison between days, teams, or people

---

## The Briq Store

### Admin Configuration
- Each group admin configures their own store
- One store can serve multiple groups
- Admins choose items that represent appreciation and generosity in the context of their community
- Examples: personalised items (mugs, prints), experiences (restaurant vouchers, events), meaningful gestures

### Platform-Level Constraints
- Pure cash or cash-equivalent items (gift cards redeemable for cash) are not permitted
- Items must not function as traditional status symbols that reinforce wealth-based social hierarchy
- External companies cannot pay for placement or visibility in any store
- The platform reserves the right to act on clear misuse of the store for compensation purposes

### Trust Model
- Admins are trusted by default to stock their store in the spirit of the platform
- No preemptive technical guardrails on item types beyond the above constraints
- Misuse will be addressed reactively, not preemptively

---

## Group Management

### Group Structure
- An organisation can create unlimited subgroups
- Each subgroup has its own briq pool and store (or shares a store with other subgroups)
- Subgroup granularity is the admin's decision — the platform imposes no limits
- Users can belong to multiple groups across different organisations and community types

### Adding Users
- **Slack / Teams:** Users added via their existing account
- **WhatsApp:** Users added via phone number; their WhatsApp account is linked to the group

### Communication Channel
- Each group operates on exactly one communication channel (Slack, Teams, or WhatsApp)
- The admin selects the channel during group setup
- A user may belong to groups on different channels simultaneously

---

## Notifications and Nudges

### What the platform sends:
- Welcome message when a user joins a group (onboarding nudge — once per group joined)
- Notification when a user receives briqs via `/give` (includes sender name and message)
- Praise summary DM to the recipient when a praise settles
- Private warning DM when a user tries to react with the briq emoji but has no daily allocation remaining
- Second nudge when a user receives their very first briq ever (fires once, lifetime)
- Store threshold notification when a user's balance crosses the cost of a newly affordable store item (maximum once per day)
- Daily community summary posted to the dedicated appreciation channel
- Redemption confirmation when a user redeems briqs for a gift

### What the platform never sends:
- "You haven't given any briqs today"
- Any reminder to give
- Any notification that references another user's balance or activity
- Any competitive or comparison-based messaging
- Any nudge beyond the two defined onboarding moments
- Any public message about a user's allocation status

---

## Onboarding

### New User Experience

Onboarding happens entirely inside the chat interface the group uses. There is no app to download, no account to create, and no form to fill in before the user can participate. The first interaction must feel warm and human, not administrative.

**Step 1 — Welcome message**

When a user is added to a group, they receive a direct message from the Briq bot immediately. The tone is personal and conversational, not a wall of instructions.

Example:
> Hey [name] 👋 Welcome to [group name]'s Briq community.
>
> Briq is how your community says thank you to each other. Every day you get a small number of briqs to give to the people around you — for a kind gesture, a good piece of work, a moment that deserved a thank you but never got one.
>
> When you collect enough briqs, you can exchange them for something meaningful in your group's store — experiences, personalised gifts, and more.
>
> There's nothing to install and nothing to set up. Just type `/give` when someone deserves a little appreciation.
>
> Your first briqs are ready. Who deserves one today?

Key principles of this message:
- It explains the concept in plain language, not a tutorial
- It mentions redemption naturally, so users understand briqs have meaning from the start
- It ends with a call to action that prompts the user to give, not to configure or explore
- **This is the first and only onboarding nudge.** No follow-up reminders, no tutorial sequences.

**Step 2 — First give (guided)**

If the user types `/give` without completing the full command, the bot gently guides them:

> Who do you want to appreciate? Try: `/give 1 to [name] for [what they did]`

No error messages. No jargon. Just a friendly nudge towards the right format.

**Step 3 — Confirmation of first give**

After successfully giving their first briq, the user receives a simple confirmation:

> Done ✓ [name] just received your appreciation. That's what Briq is all about.

Short. No fanfare. The meaning comes from the act itself, not from the platform celebrating them for doing it.

---

### First Briq Received — The Most Critical Moment

The first time a user receives a briq is the single most important moment in the entire user experience. This is what converts a passive member into an active participant. It must feel genuinely warm, personal, and slightly surprising — never transactional or automated-feeling.

**The notification:**

> [Sender name] just sent you a briq 🧱
>
> *"[reason message]"*
>
> Someone in your community noticed. That's what Briq is for.

Key principles:
- The reason message is displayed prominently — it is the emotional core of the notification
- The sender's name comes first — the human connection is front and center
- The closing line "Someone in your community noticed" is fixed platform copy — it anchors the meaning of the moment without over-explaining
- The notification arrives as a direct message, separate from any group channel, so it feels personal

**The second nudge (sent 30 seconds later, first time only):**

> You now have briqs to give too. And when you collect enough, you can spend them in your group's store. Someone around you probably deserves a briq today.

Key principles:
- Deliberately delayed 30 seconds — lets the warmth of the first message land before anything else appears
- Reminds the user of both directions: giving and redeeming
- **This nudge fires exactly once**, on the occasion of the first ever briq received. It is never sent again under any circumstances.

---

### Store Threshold Nudge

When a user's received briq balance crosses the cost threshold of one or more items in their group's store, they receive a direct message notification.

Example (single item unlocked):
> 🎁 You've collected enough briqs to redeem **[item name]**. Head to your store to claim it: [link to store]

Example (multiple items unlocked simultaneously):
> 🎁 You've collected enough briqs to redeem **[item 1]** and **[item 2]**. Head to your store to claim them: [link to store]

Key principles:
- Triggered purely by the user's own accumulated balance — it never feels like a push, because the user has genuinely earned it
- Fires each time the balance crosses the threshold of one or more items they couldn't previously afford
- Names the newly unlocked item(s) explicitly — concrete and exciting, not vague
- Links directly to the redemption page in the web/mobile app
- Never fires more than once per day, even if multiple thresholds are crossed simultaneously — items unlocked on the same day are bundled into a single notification

---

### Admin Onboarding

- Target admins are digitally comfortable users
- The platform does not aim to serve non-digitally-savvy admins
- Admin setup flow covers: creating a group, selecting a channel, adding users, configuring the store, setting a gift budget, and selecting the daily summary delivery time
- The admin setup should be completable in under 10 minutes for a straightforward group
- After setup, the admin receives a checklist confirmation before the group goes live

---

## Privacy and Data

- No user can access another user's balance, history, or statistics under any circumstances
- Sender identity is always visible to the recipient — no anonymous giving
- The platform does not sell or share user data
- Financial data of the platform is publicly disclosed (transparency commitment)

---

## Integration Requirements

### Slack
- Bot integration via Slack API
- Supports `/give`, `/praise`, `/convert`, `/status`, `/redeem`, and `/help` slash commands
- Delivers briq notifications as DMs
- Supports emoji reactions on praise messages
- Supports custom emoji for the briq reaction

### Microsoft Teams
- Bot integration via Teams Bot Framework
- Supports all commands
- Delivers notifications via Teams chat
- Supports emoji reactions on praise messages
- Supports custom emoji for the briq reaction

### WhatsApp
- Integration via WhatsApp Business API
- Feasibility of all commands requires technical investigation
- Users are added to groups via phone number
- Does not support custom emoji — default 🧱 emoji is used for all WhatsApp groups
- Emoji reaction support on praise messages requires technical investigation

---

## Out of Scope (Current Version)

The following are explicitly not being built:

- Leaderboards or any public ranking of users
- Anonymous giving
- Structured feedback forms or performance review features
- Support for non-digitally-savvy admins
- Household or chore-based use cases
- Any profit mechanism for the platform
- External company advertising within the store
- Cash or cash-equivalent redemption items

---

## Open Questions / To Be Resolved

| Question | Status |
|----------|--------|
| What is the initial calibration of X (daily briq allocation)? | To be determined through pilot |
| Should the number of briqs per give be variable or fixed at 1? | Variable at launch, monitored for misuse |
| What are the exact WhatsApp Business API limitations for bot commands? | Technical investigation required |
| What is the full cost model and at-cost billing structure? | Financial modelling required |
| Should the conversion rate from received → giveable be 1:1 or adjusted? | **1:1 — no inflation of supply by users** |
| What does the first-briq notification look like exactly? | See Onboarding section |
| What is the default minimum threshold of briqs before a daily summary is posted? | **50% of group members must have given at least one briq that day** |
| What is the default delivery time for the daily summary, and how is it communicated during admin onboarding? | **Admin selects delivery time in the admin panel during group setup** |
