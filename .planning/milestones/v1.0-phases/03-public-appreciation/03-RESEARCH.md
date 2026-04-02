# Phase 3: Public Appreciation - Research

**Researched:** 2026-04-01
**Domain:** Teams SDK v2 message reactions, Adaptive Cards, praise flow, scheduled settlement, community summary
**Confidence:** HIGH (core SDK facts verified from installed node_modules type declarations and official docs)

## Summary

Phase 3 introduces the public praise flow in Teams. The three primary technical challenges are: (1) posting a static Adaptive Card to a channel and capturing its message ID, (2) receiving emoji reaction events via the Teams platform and crediting briqs, and (3) scheduling settlement and community summary jobs.

The most important discovery is that Teams SDK v2 (`@microsoft/teams.apps`) does NOT expose `messageReaction` as a named route. The platform sends `messageReaction` activities to the bot endpoint, but the SDK's router has no registered handler for this type by name. The SDK DOES expose a catch-all `app.on('activity', ...)` handler that fires for ALL activity types — verified directly in the installed SDK source. This catch-all is how the bot receives and processes reaction events. The `IMessageReactionActivity` type is fully defined in `@microsoft/teams.api` with `reactionsAdded`, `reactionsRemoved`, `replyToId`, and `from` fields.

For praise card posting and settlement, the pattern is: post a `MessageActivity` with an Adaptive Card to the channel's `conversationId` (captured at install time), capture the returned `SentActivity.id`, store it in a new `PraiseMessage` database table, then match incoming `messageReaction` activities by `activity.replyToId`. Settlement and community summary run as `node-cron` jobs following the exact pattern already in `apps/bot/src/scheduler/`.

**Primary recommendation:** Use `app.on('activity', ...)` as the catch-all for `messageReaction` activities; capture `SentActivity.id` from `app.send()` return value to track praise messages; schedule settlement with a per-minute poll cron job following the existing scheduler pattern.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Praise posts use an Adaptive Card (not plain text) — one place where visual emphasis is warranted.
- **D-02:** Card is static — no live reaction count. Count only appears in recipient's private settlement DM.
- **D-03:** Card displays: initiator name, recipient name, reason, and the group's briq emoji as a reaction call-to-action.
- **D-04:** /praise in a DM is rejected with a friendly redirect: "Praise is meant for the group! Head to a channel where the bot is active and try again."
- **D-05:** Time-based cutoff — configurable duration after praise is posted. Default: 4 hours. Admin-configurable per group.
- **D-06:** Late reactions silently ignored — no briq given, no notification. Emoji stays on message.
- **D-07:** Initiator automatically gives 1 briq when starting /praise. Deducted from daily allocation.
- **D-08:** Each member can react once per praise message. Duplicate reactions ignored.
- **D-09:** Member with exhausted daily allocation who reacts gets a private DM warning — never visible in group chat.
- **D-10:** After settlement, recipient receives a private DM summary: who initiated, how many joined, the reason.
- **D-11:** Community summary: narrative style, celebratory and ambient. Example: "Today, 14 briqs were shared across the team."
- **D-12:** Anonymisation: show reason text only, strip all names. No giver, no receiver identified.
- **D-13:** Below minimum threshold: no summary posted. Silence is fine.
- **D-14:** Summary includes ALL briqs — both private /give and public /praise reactions combined.
- **D-15:** Summary delivery time configurable per group by admin. Posted to a dedicated channel.
- **D-16:** Summary tone is celebratory and ambient, not analytical.
- **D-17:** Add `customEmoji` field to Group model in schema. Default 🧱 until admin changes it.
- **D-18:** Any emoji reaction on the praise message counts as 1 briq — avoids UX friction.
- **D-19:** Default 🧱 is used as fallback if no custom emoji configured.

### Claude's Discretion
- Exact Adaptive Card layout and styling for praise cards (covered in 03-UI-SPEC.md)
- Exact copy for settlement DM, exhausted-allocation DM, and community summary (covered in 03-UI-SPEC.md)
- Settlement scheduling mechanism (cron job, delayed task, etc.)
- Name-stripping approach for reason anonymisation
- How to track which praise messages are still in their reaction window
- Praise card Adaptive Card JSON structure (covered in 03-UI-SPEC.md)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PRSE-01 | User can start a public praise via `/praise [person] for [reason]` in any group channel | Parse command text (follow give-parser.ts pattern); guard against DM context (D-04) |
| PRSE-02 | Bot posts a formatted praise card in the channel with initiator name, recipient name, and reason | Use `MessageActivity.addCard('adaptiveCard', ...)` + `@microsoft/teams.cards` builders; post via `app.send(channelConversationId, activity)` |
| PRSE-03 | Any group member can react with briq emoji to give exactly 1 briq to recipient | Use `app.on('activity', ...)` catch-all to receive `messageReaction` activities; `activity.replyToId` matches `SentActivity.id` stored in PraiseMessage table |
| PRSE-04 | Each member can react exactly once per praise message | Track in PraiseReaction table; duplicate key constraint via idempotency key on ledger |
| PRSE-05 | Members with exhausted allocation who react receive private DM warning (never visible in group) | Use existing `sendDm()` function; `getGiveableBalance()` check before crediting |
| PRSE-06 | Successful reactions receive no confirmation message — reaction itself is the signal | Return 200 OK from handler without calling `send()` |
| PRSE-07 | Recipient receives private DM summary after praise settles | Per-minute cron job polls for `settledAt IS NULL AND windowClosesAt <= now`; use `sendDm()` |
| PRSE-08 | /praise only available in group chats, not DMs | Check `activity.conversation.conversationType !== 'personal'` |
| COMM-01 | Daily anonymous summary posted to dedicated channel showing total briqs and anonymised reasons | Per-group cron at configured time; query ledger for all briqs since last summary |
| COMM-02 | No individual attribution in summary | Name-stripping on reason strings; no actorId/recipientId in summary output |
| COMM-03 | Summary delivery time configurable per group | `summaryTime` field on Group model; re-schedule cron on group update |
| COMM-04 | Below configurable minimum, no summary posted | `minSummaryThreshold` field on Group model; guard before posting |
| COMM-05 | Summary tone celebratory and ambient | Copywriting contract already in 03-UI-SPEC.md |
| EMJI-01 | Group admin can replace default 🧱 with custom emoji | `customEmoji` field on Group model (D-17); Phase 4 admin panel sets it |
| EMJI-02 | Custom emoji applies to all praise interactions within that group | Read `group.customEmoji` at praise-post time; pass to card builder |
| EMJI-03 | Default 🧱 used as fallback if no custom emoji | `group.customEmoji ?? '🧱'` pattern everywhere emoji is used |
</phase_requirements>

---

## Standard Stack

### Core (verified from installed node_modules)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@microsoft/teams.apps` | 2.0.6 | Bot event routing, channel message posting | Already in project; `app.on('activity', ...)` is the catch-all for messageReaction |
| `@microsoft/teams.api` | 2.0.6 | Activity types including `IMessageReactionActivity` | Already in project; `SentActivity.id` is the message ID to track |
| `@microsoft/teams.cards` | 2.0.6 | Adaptive Card builder (type-safe) | Already in project; used for praise card |
| `node-cron` | 4.2.1 | Settlement and summary scheduled jobs | Already in project; proven pattern in `scheduler/group-reset.ts` |
| Prisma 7 | already installed | New PraiseMessage and PraiseReaction tables | Schema already defined; migration follows established pattern |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@briqs/services` | workspace | `recordGive()`, `getGiveableBalance()`, `getReceivedBalance()` | Use for all briq credit/debit operations in reaction handler |

### No New Packages Required
All required packages are already installed. No new `npm install` commands needed for Phase 3.

---

## Architecture Patterns

### Recommended Project Structure Additions
```
apps/bot/src/
├── commands/
│   └── praise.ts          # /praise command handler
├── parsing/
│   └── praise-parser.ts   # Parse /praise command text
├── scheduler/
│   ├── group-reset.ts     # existing
│   ├── praise-settlement.ts  # per-minute praise window expiry check
│   └── community-summary.ts  # per-group daily summary cron
└── __tests__/
    └── (praise tests alongside)
packages/db/prisma/
└── schema.prisma          # Add PraiseMessage, PraiseReaction; update Group
packages/services/src/
└── praise.ts              # recordPraiseGive(), recordReactionBriq() service functions
```

### Pattern 1: Catch-All Activity Handler for messageReaction

**What:** Teams SDK v2 does not expose `messageReaction` as a named route. The bot receives it through the generic `app.on('activity', ...)` catch-all, which fires for ANY incoming activity type.

**When to use:** Any time you need to handle an activity type not in the SDK's named routes list. For Phase 3, this is the ONLY way to receive emoji reaction events.

**Verified:** Directly from installed SDK source at `node_modules/.pnpm/@microsoft+teams.apps@2.0.6/.../dist/routes/index.d.ts`:
```typescript
// IRoutes interface — 'activity' is the catch-all
interface IRoutes<TExtraCtx> extends ActivityRoutes<TExtraCtx>, ... {
  mention?: RouteHandler<IActivityContext<Activity, TExtraCtx>>;
  activity?: RouteHandler<IActivityContext<Activity, TExtraCtx>>;
}
```

And from the router source (via GitHub): `if (event === 'activity') { return true; }` — always matches.

**Implementation pattern:**
```typescript
// Source: verified from teams.apps router.ts (GitHub) + IMessageReactionActivity type (installed)
app.on('activity', async ({ activity }) => {
  if (activity.type !== 'messageReaction') return;

  const reactionActivity = activity as IMessageReactionActivity;
  const { replyToId, from } = reactionActivity;
  const reactionsAdded = reactionActivity.reactionsAdded ?? [];

  if (!replyToId || reactionsAdded.length === 0) return;

  // Look up PraiseMessage by Teams message ID
  const praise = await prisma.praiseMessage.findUnique({
    where: { teamsMessageId: replyToId }
  });
  if (!praise) return; // Not a praise card — ignore

  // ... window check, duplicate check, balance check, record briq
});
```

**Important:** `IMessageReactionActivity` is exported from `@microsoft/teams.api`:
```typescript
import type { IMessageReactionActivity } from '@microsoft/teams.api';
```

### Pattern 2: Capture SentActivity.id After Posting Praise Card

**What:** `app.send()` returns `Promise<SentActivity>` where `SentActivity = { id: string } & ActivityParams`. The `id` is the Teams message ID to store in `PraiseMessage.teamsMessageId` for matching incoming `messageReaction.replyToId`.

**Verified:** From installed SDK types at `node_modules/.pnpm/@microsoft+teams.api@2.0.6/.../activity-D9IFl5li.d.ts`:
```typescript
type SentActivity = { id: string; } & ActivityParams;
```

**Implementation pattern:**
```typescript
// Source: proactive messaging docs (official MS Learn, 2026-02-25)
// Post praise card to channel
const sent = await app.send(
  channelConversationId,
  new MessageActivity().addCard('adaptiveCard', cardPayload)
);
// sent.id is the Teams message ID — store this in PraiseMessage
await prisma.praiseMessage.create({
  data: {
    teamsMessageId: sent.id,
    // ...
  }
});
```

### Pattern 3: Channel Conversation ID for Proactive Posting

**What:** To post to a Teams channel (not reply to the praise initiator), you need the channel's `conversationId`. This is available on every activity as `activity.conversation.id`.

**When:** At `/praise` command time, `activity.conversation.id` IS the channel conversation ID. This can be stored in the `PraiseMessage` for reference, but is also available directly from the command activity.

**For community summary:** The group needs a stored channel conversation ID for the summary channel. This requires either:
1. Storing it when the bot is active in a channel (from any incoming message activity)
2. Admin configuration in Phase 4

For Phase 3, the simplest approach: store `activity.conversation.id` at praise-post time into the `PraiseMessage`, and store a per-group `summaryChannelConversationId` field populated from the first message the bot handles in each group.

### Pattern 4: Settlement Scheduler (per-minute poll)

**What:** A single global cron job runs every minute, queries `PraiseMessage` records where `windowClosesAt <= now AND settledAt IS NULL`, sends settlement DMs, marks settled.

**Why not per-praise timer:** setTimeout-based timers don't survive process restart. Cron poll is resilient and follows the established pattern.

**Pattern** (follows `group-reset.ts` exactly):
```typescript
// Source: apps/bot/src/scheduler/group-reset.ts pattern
import cron from 'node-cron';

export function startSettlementPoller(): void {
  cron.schedule('* * * * *', async () => {
    try {
      await settleExpiredPraises(app);
    } catch (err) {
      console.error('[settlement] Error:', err);
      // Never rethrow — cron must not crash process
    }
  });
}
```

### Pattern 5: Community Summary Scheduler (per-group cron at configured time)

**What:** Each group gets its own cron job at the admin-configured summary time (follows `scheduleGroupReset` pattern exactly). The summary time is stored as an HH:MM string or cron expression in the `Group` model.

**New Group fields needed:**
- `summaryTime: String?` — e.g., `"17:00"` — time to post daily summary in group timezone
- `minSummaryThreshold: Int @default(5)` — minimum briqs for summary to post
- `summaryChannelConversationId: String?` — Teams conversation ID for summary channel

**Pattern:**
```typescript
// Similar to scheduleGroupReset — store tasks in Map<string, ScheduledTask>
export function scheduleGroupSummary(group: GroupWithSummaryFields, app: App): void {
  if (!group.summaryTime || !group.summaryChannelConversationId) return;
  const [hour, minute] = group.summaryTime.split(':');
  const cronExpr = `${minute} ${hour} * * *`;
  const task = cron.schedule(cronExpr, async () => {
    await postCommunitySummary(group, app);
  }, { timezone: group.timezone });
  summaryTasks.set(group.id, task);
}
```

### Pattern 6: Adaptive Card Construction for Praise Card

**Verified from official Teams SDK docs (building-adaptive-cards page):**
```typescript
// Source: https://microsoft.github.io/teams-sdk/typescript/in-depth-guides/adaptive-cards/building-adaptive-cards/
import { AdaptiveCard, TextBlock, ColumnSet, Column } from '@microsoft/teams.cards';
import { MessageActivity } from '@microsoft/teams.api';

const emoji = group.customEmoji ?? '🧱';

const card = new AdaptiveCard(
  new ColumnSet(
    new Column(
      new TextBlock(`${emoji} ${recipientName} received praise`, {
        size: 'Large', weight: 'Bolder', color: 'Accent', wrap: true
      }),
      new TextBlock(reason, {
        size: 'Default', weight: 'Default', color: 'Default', wrap: true
      }),
      new TextBlock(`— from ${initiatorName}`, {
        size: 'Small', weight: 'Default', color: 'Subtle'
      })
    )
  ),
  // separator
  new TextBlock(`React to give ${recipientName} a briq ${emoji}`, {
    size: 'Small', color: 'Subtle', wrap: true
  })
);
// card.version = '1.5'; // Required for Teams compatibility (UI-SPEC)
```

Then send via:
```typescript
const activity = new MessageActivity().addCard('adaptiveCard', card);
const sent = await app.send(channelConversationId, activity);
```

### Pattern 7: Name Stripping for Community Summary

**What:** Reason strings may contain names. Strip before posting to summary channel (D-12).

**Recommended approach** (Claude's discretion — lightweight, no external library):
1. Remove `@mention` patterns: `/\@[\w\s]+/g`
2. Remove known member display names (fuzzy match): query `GroupMembership` for display names, regex-escape each, replace in reason strings
3. Fall back to omitting the reason if uncertain

**Alternative:** Skip name-stripping entirely — only omit reasons that contain an exact `@mention` pattern. This is simpler and covers the most common case. Keeping names that appear without `@` is acceptable given the reason is still anonymised at the aggregate level. The decision document (D-12) says "strip it or skip that reason" — skipping is explicitly allowed.

### Anti-Patterns to Avoid

- **Hand-rolling a delay timer for settlement:** `setTimeout` for 4 hours doesn't survive process restart. Use per-minute cron poll instead.
- **Storing praise window in memory only:** Process restart loses all active windows. The `PraiseMessage` table with `windowClosesAt` in PostgreSQL is the only durable approach.
- **Using named SDK routes for messageReaction:** There are none. The catch-all `app.on('activity', ...)` is the only path.
- **Posting the praise card as a reply:** Use `app.send(conversationId, activity)` where `conversationId` is the channel ID, NOT `send(activity)` which replies to the command — praise must appear as a top-level channel message.
- **Using `activity.conversation.id` from a DM context:** DM conversation IDs and channel conversation IDs are different formats. Guard PRSE-08 prevents /praise in DMs, so this should not be an issue.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Sending DMs | Custom Teams API call | `sendDm()` in `notifications/dm.ts` | Already has retry logic, conversation reference lookup |
| Briq ledger transactions | Custom DB queries | `recordGive()` in `packages/services/src/ledger.ts` | Has idempotency, serializable transactions, INSUFFICIENT_BALANCE handling |
| Giveable balance check | Manual ledger query | `getGiveableBalance()` in `packages/services/src/economy.ts` | Correct aggregation logic verified in Phase 1 |
| Cron scheduling | Custom setInterval | `node-cron` following `scheduler/group-reset.ts` pattern | Timezone-aware, process-restart-safe, established pattern |
| Adaptive Card JSON | Raw JSON objects | `@microsoft/teams.cards` builder classes | Type safety, IntelliSense, schema validation |

---

## Schema Changes Required

### Group model additions
```prisma
model Group {
  // ... existing fields ...
  customEmoji                  String?   // EMJI-01: defaults to 🧱 in code
  summaryTime                  String?   // COMM-03: "HH:MM" format, group timezone
  minSummaryThreshold          Int       @default(5)  // COMM-04
  summaryChannelConversationId String?   // COMM-01: Teams channel conversation ID
  praiseWindowMinutes          Int       @default(240) // D-05: 4 hours default

  praiseMessages PraiseMessage[]
}
```

### New PraiseMessage table
```prisma
model PraiseMessage {
  id                 String    @id @default(cuid())
  teamsMessageId     String    @unique  // returned by app.send() as SentActivity.id
  groupId            String
  initiatorId        String
  recipientId        String
  reason             String?
  channelConversationId String  // Teams channel conversation ID (to reply/post to)
  windowClosesAt     DateTime
  settledAt          DateTime?
  createdAt          DateTime  @default(now())

  group     Group  @relation(fields: [groupId], references: [id])
  reactions PraiseReaction[]

  @@index([windowClosesAt, settledAt])
  @@map("praise_messages")
}
```

### New PraiseReaction table
```prisma
model PraiseReaction {
  id           String   @id @default(cuid())
  praiseId     String
  reactorId    String
  credited     Boolean  @default(true)  // false if allocation was exhausted
  createdAt    DateTime @default(now())

  praise PraiseMessage @relation(fields: [praiseId], references: [id])

  @@unique([praiseId, reactorId])  // D-08: one reaction per member
  @@map("praise_reactions")
}
```

### SummaryLog table (for tracking when summaries were last posted)
```prisma
model SummaryLog {
  id          String   @id @default(cuid())
  groupId     String
  totalBriqs  Int
  postedAt    DateTime @default(now())

  group Group @relation(fields: [groupId], references: [id])

  @@index([groupId, postedAt])
  @@map("summary_logs")
}
```

---

## Common Pitfalls

### Pitfall 1: messageReaction Route Does Not Exist in Teams SDK v2

**What goes wrong:** Developer writes `app.on('messageReaction', handler)` — TypeScript does not throw a compile error for unrecognised event names, but the handler never fires.

**Why it happens:** Teams SDK v2 only routes named activity types it recognises. `messageReaction` is not in the `IRoutes` interface as a named key.

**How to avoid:** Use `app.on('activity', ...)` as the catch-all, then filter on `activity.type === 'messageReaction'` inside.

**Warning signs:** Handler registered but never called; no TypeScript error.

### Pitfall 2: app.send() vs send() — Channel vs Reply

**What goes wrong:** Using the injected `send` parameter (from `({ send }) => ...`) posts a reply to the incoming message, not a new top-level channel message. Praise cards must appear as independent channel posts.

**Why it happens:** The injected `send` in activity handlers is scoped to the current conversation thread.

**How to avoid:** Always use `app.send(conversationId, activity)` directly (the `app` instance method) with the stored channel conversation ID.

**Warning signs:** Praise card appears threaded under the `/praise` command message, not as a top-level post.

### Pitfall 3: SentActivity.id vs activity.id

**What goes wrong:** Developer stores `activity.id` (the ID of the incoming `/praise` command activity) instead of `sent.id` (the ID of the praise card message). When reactions arrive, `replyToId` points to the praise card ID, not the command ID.

**Why it happens:** Both look like IDs; the mistake is easy in a transaction flow.

**How to avoid:** Always use the return value from `app.send()` to populate `PraiseMessage.teamsMessageId`.

### Pitfall 4: Initiator Self-Reaction

**What goes wrong:** Initiator reacts to their own praise card. This would debit their allocation a second time.

**Why it happens:** D-07 already debits the initiator when the command is issued. If they also react, they would give twice.

**How to avoid:** In the reaction handler, check if `reactorId === praise.initiatorId`. If yes, treat as duplicate (D-08) — silently ignore, no DM. The `PraiseReaction` unique constraint `[praiseId, reactorId]` prevents DB double-write; handle the P2002 as a duplicate.

**Warning signs:** Initiator's allocation goes below zero; economy invariant breaks.

### Pitfall 5: reactionsAdded vs reactionsRemoved — Track Removal

**What goes wrong:** User adds reaction, briq credited; user removes reaction, but the briq is NOT reversed. User exploits by adding and removing reactions without briqs going through.

**Why it happens:** `reactionsAdded` and `reactionsRemoved` are separate fields. The handler only processes `reactionsAdded`, ignoring `reactionsRemoved`.

**How to avoid:** The Briq design treats reactions as one-way — once a briq is given, it is not reversed on reaction removal (like a real gift). The reaction handler should ONLY process `reactionsAdded`, and the `PraiseReaction` record being present prevents any future duplicate. This is correct by design, not a bug — but document it explicitly so the implementation doesn't accidentally try to reverse briqs.

**Note:** This is intentional per D-06 and D-08 — late or duplicate reactions are silently ignored. Removal of a reaction after crediting does NOT reverse the briq.

### Pitfall 6: Settlement Timing and Process Restart

**What goes wrong:** Praise windows set with `setTimeout(settle, 4 * 60 * 60 * 1000)` — process restarts during the 4-hour window, settlement never fires.

**Why it happens:** setTimeout is in-memory only.

**How to avoid:** Store `windowClosesAt` in the `PraiseMessage` table. Run a global per-minute cron: `SELECT * FROM praise_messages WHERE windowClosesAt <= now AND settledAt IS NULL`. This is resilient to restarts, handles backlog, and requires no per-praise scheduling.

### Pitfall 7: Community Summary Double-Post on Restart

**What goes wrong:** Bot restarts at 17:05, cron re-initializes, summary fires again for groups that already received their 17:00 summary.

**Why it happens:** `node-cron` fires at the next matching time after registration. If bot restarts at 17:05 with a `17:00` schedule, it fires at 17:00 tomorrow — no issue. But if restart happens exactly at 17:00, there's a small race window.

**How to avoid:** Track the last summary post time in `SummaryLog`. Before posting, check `SELECT * FROM summary_logs WHERE groupId = ? AND postedAt > (today at summaryTime - 1 hour)`. If recent summary exists, skip.

### Pitfall 8: Group Has No Summary Channel Configured

**What goes wrong:** Community summary cron fires but `group.summaryChannelConversationId` is null — no channel to post to.

**Why it happens:** Phase 3 needs a summary channel, but admin configuration panel is Phase 4.

**How to avoid:** Phase 3 must seed `summaryChannelConversationId` from the first channel activity the bot handles in each group (the group chat's conversation ID from the `/praise` command). Store it on first `/praise` execution if not already set. The scheduler guard: if `!group.summaryChannelConversationId`, skip summary for that group.

---

## Code Examples

### Catch-All Reaction Handler
```typescript
// Source: teams.apps router source + IMessageReactionActivity type (verified from installed SDK)
import type { IMessageReactionActivity } from '@microsoft/teams.api';

app.on('activity', async ({ activity }) => {
  if (activity.type !== 'messageReaction') return;

  const reaction = activity as IMessageReactionActivity;
  const reactionsAdded = reaction.reactionsAdded ?? [];
  if (reactionsAdded.length === 0) return; // Only process additions

  const { replyToId, from } = reaction;
  if (!replyToId || !from?.id) return;

  await handlePraiseReaction({
    teamsMessageId: replyToId,
    reactorId: from.id,
    reactorName: from.name ?? '',
  });
});
```

### Posting Praise Card and Capturing Message ID
```typescript
// Source: proactive messaging pattern (MS Learn, 2026-02-25) + SentActivity type (installed SDK)
import { MessageActivity } from '@microsoft/teams.api';
import { AdaptiveCard, TextBlock } from '@microsoft/teams.cards';

const emoji = group.customEmoji ?? '🧱';
const card = new AdaptiveCard(/* ... per UI-SPEC schema ... */);
const activity = new MessageActivity().addCard('adaptiveCard', card);

// app.send returns SentActivity = { id: string } & ActivityParams
const sent = await app.send(channelConversationId, activity);
const teamsMessageId = sent.id; // Store this in PraiseMessage
```

### Proactive DM Using Existing Pattern
```typescript
// Source: apps/bot/src/notifications/dm.ts — existing function, no changes needed
await sendDm(app, recipientId, settlementText);
```

### Per-Minute Settlement Cron
```typescript
// Source: apps/bot/src/scheduler/group-reset.ts pattern
import cron from 'node-cron';

export function startSettlementPoller(app: App): void {
  cron.schedule('* * * * *', async () => {
    try {
      const expired = await prisma.praiseMessage.findMany({
        where: { windowClosesAt: { lte: new Date() }, settledAt: null },
        include: { reactions: { where: { credited: true } } },
      });
      for (const praise of expired) {
        await settleOnePraise(app, praise);
        await prisma.praiseMessage.update({
          where: { id: praise.id },
          data: { settledAt: new Date() },
        });
      }
    } catch (err) {
      console.error('[settlement] poller error:', err);
      // Never rethrow
    }
  });
}
```

### Check conversationType for PRSE-08 Guard
```typescript
// activity.conversation.conversationType is 'personal' for 1:1 DMs
if (activity.conversation?.conversationType === 'personal') {
  await send("Praise is meant for the group! Head to a channel where the bot is active and try again.");
  return;
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Named `messageReaction` route | Catch-all `app.on('activity', ...)` | Teams SDK v2 (Nov 2025) | Must filter `activity.type` manually |
| Bot Framework SDK `onReactionsAdded` | None — use catch-all + type guard | Dec 2025 (BF archived) | Same result, different API surface |
| Multi-tenant bot registration | Single Tenant or User-Assigned MSI | July 2025 | Already handled in Phase 1 |

**Note on `reactionsAdded` type structure:** The `IMessageReactionActivity.reactionsAdded` is `MessageReaction[]`. Each `MessageReaction` has a `type` field (string: 'like', 'heart', 'laugh', etc.) but per D-18, ANY reaction type counts as 1 briq. Do not filter on reaction type.

---

## Open Questions

1. **Channel conversation ID for summary channel**
   - What we know: `activity.conversation.id` from the `/praise` command is the channel conversation ID
   - What's unclear: Groups without any /praise activity before summary time has no conversation ID stored
   - Recommendation: Seed `summaryChannelConversationId` from first `/praise` command in a group; guard summary scheduler to skip if null

2. **Teams reaction types vs custom emoji**
   - What we know: D-18 says any emoji counts; custom emoji in Teams requires the emoji to be installed in the org
   - What's unclear: Whether custom emoji configured in the Briq app (EMJI-01) is a Teams-installed emoji or just display text in the Adaptive Card
   - Recommendation: For Phase 3, `customEmoji` is purely display text in the praise card and settlement DM. Any native Teams reaction on the message counts. EMJI-01/02 admin configuration of the display emoji is Phase 4 work.

3. **`replyToId` format stability**
   - What we know: The JSON payload shows `replyToId` as a numeric timestamp string (e.g., `"1575667808184"`), but `SentActivity.id` format may differ
   - What's unclear: Whether `SentActivity.id` and `messageReaction.replyToId` use the same format
   - Recommendation: Log both in a test scenario during first integration. The Teams platform documentation confirms `replyToId` IS the ID of the original bot message. This should match `SentActivity.id`.

---

## Environment Availability

Step 2.6: SKIPPED — Phase 3 is a code and schema change only. All external dependencies (Teams bot infrastructure, Azure Bot Service, PostgreSQL) were validated and deployed in Phase 1/2. No new external dependencies are introduced.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 |
| Config file | `apps/bot/vitest.config.ts` |
| Quick run command | `cd apps/bot && pnpm test` |
| Full suite command | `pnpm -r test` (all packages) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PRSE-01 | `/praise @Bob for reason` parses correctly | unit | `pnpm --filter @briqs/bot test -- praise-parser` | ❌ Wave 0 |
| PRSE-01 | `/praise` without reason parses gracefully | unit | `pnpm --filter @briqs/bot test -- praise-parser` | ❌ Wave 0 |
| PRSE-08 | `/praise` in DM context rejected | unit | `pnpm --filter @briqs/bot test -- commands/praise` | ❌ Wave 0 |
| PRSE-07 | Settlement DM sent after window closes | unit | `pnpm --filter @briqs/bot test -- scheduler/praise-settlement` | ❌ Wave 0 |
| PRSE-04/06 | Duplicate reaction silently ignored | unit | `pnpm --filter @briqs/bot test -- commands/praise` | ❌ Wave 0 |
| PRSE-05 | Exhausted allocation → private DM only | unit | `pnpm --filter @briqs/bot test -- commands/praise` | ❌ Wave 0 |
| COMM-01 | Summary posted at configured time | unit | `pnpm --filter @briqs/bot test -- scheduler/community-summary` | ❌ Wave 0 |
| COMM-04 | Below threshold → no summary | unit | `pnpm --filter @briqs/bot test -- scheduler/community-summary` | ❌ Wave 0 |
| EMJI-03 | Falls back to 🧱 when customEmoji null | unit | `pnpm --filter @briqs/bot test -- commands/praise` | ❌ Wave 0 |
| schema | PraiseMessage, PraiseReaction tables migrated | smoke | `npx prisma migrate dev --name phase3` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter @briqs/bot test`
- **Per wave merge:** `pnpm -r test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/bot/src/parsing/__tests__/praise-parser.test.ts` — covers PRSE-01 parsing
- [ ] `apps/bot/src/commands/__tests__/praise.test.ts` — covers PRSE-04, PRSE-05, PRSE-06, PRSE-08, EMJI-03
- [ ] `apps/bot/src/scheduler/__tests__/praise-settlement.test.ts` — covers PRSE-07
- [ ] `apps/bot/src/scheduler/__tests__/community-summary.test.ts` — covers COMM-01, COMM-04
- [ ] Prisma migration file for Phase 3 schema additions

---

## Sources

### Primary (HIGH confidence)
- Installed SDK types: `node_modules/.pnpm/@microsoft+teams.api@2.0.6/.../activities/message/message-reaction.d.ts` — `IMessageReactionActivity` interface with `reactionsAdded`, `reactionsRemoved`
- Installed SDK types: `node_modules/.pnpm/@microsoft+teams.api@2.0.6/.../activity-D9IFl5li.d.ts` — `SentActivity = { id: string } & ActivityParams`
- Installed SDK types: `node_modules/.pnpm/@microsoft+teams.apps@2.0.6/.../dist/routes/index.d.ts` — `IRoutes` interface confirming `activity` catch-all
- [Proactive Messaging — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/teams-sdk/essentials/sending-messages/proactive-messaging) (2026-02-25) — `app.send(conversationId, activity)` pattern, `MessageActivity` construction
- [Building Adaptive Cards — Teams SDK docs](https://microsoft.github.io/teams-sdk/typescript/in-depth-guides/adaptive-cards/building-adaptive-cards/) — `AdaptiveCard`, `TextBlock`, `MessageActivity.addCard()` API
- [Activity Type Reference — Teams SDK docs](https://microsoft.github.io/teams-sdk/typescript/essentials/on-activity/activity-ref) — confirmed `messageReaction` is NOT a named route; `activity` IS a named catch-all route
- [Conversation Events — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/subscribe-to-conversation-events) (2026-03-16) — `messageReaction` activity JSON structure; `replyToId`, `reactionsAdded`, `from` fields

### Secondary (MEDIUM confidence)
- [Teams SDK GitHub — teams.ts/packages/apps/src/router/router.ts](https://github.com/microsoft/teams.ts/blob/main/packages/apps/src/router/router.ts) — `if (event === 'activity') { return true; }` confirms catch-all behavior (via WebFetch — MEDIUM: source accessed via WebFetch, not directly)

### Tertiary (LOW confidence)
- State.md research flag: "Phase 3: Emoji reaction events in Teams SDK v2 — verify messageReaction vs embedded message activity structure before implementation" — RESOLVED: confirmed messageReaction arrives as separate activity type, not embedded in message

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified from installed node_modules
- Architecture patterns: HIGH — core types verified from installed SDK; proactive send pattern from official MS docs
- messageReaction catch-all: HIGH — IRoutes interface verified from installed SDK; router behavior verified from GitHub source
- SentActivity.id: HIGH — type definition verified from installed SDK
- Pitfalls: HIGH — derived from type system analysis and established project decisions
- Schema additions: HIGH — follows established Prisma patterns in existing schema

**Research date:** 2026-04-01
**Valid until:** 2026-05-01 (Teams SDK v2 is actively developed; check for patch releases)
