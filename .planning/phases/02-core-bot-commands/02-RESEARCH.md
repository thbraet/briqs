# Phase 2: Core Bot Commands - Research

**Researched:** 2026-03-31
**Domain:** Teams SDK v2 command handling, proactive DM delivery, conversation reference storage, onboarding flows
**Confidence:** HIGH

## Summary

Phase 2 wires up four slash commands (`/give`, `/status`, `/convert`, `/help`) to the existing service layer built in Phase 1, then adds the notification infrastructure required to send private DMs to recipients. The ledger and economy operations (`recordGive`, `recordConversion`, `getBalance`) are complete and ready to call. The primary new engineering work is: (1) a `ConversationReference` storage table so the bot can DM any user proactively, (2) command parsing and multi-group selection state machine, and (3) the first-briq onboarding flow with a 30-second delayed nudge.

The Teams SDK v2 (`@microsoft/teams.apps` 2.0.6) proactive send API is `app.send(conversationId, activity)`. The SDK hardcodes the Teams service URL and assumes `conversationType: 'personal'`, so the only value that needs to be persisted from the install event is the user's 1:1 conversation ID (`activity.conversation.id`). No full `ConversationReference` blob needs to be stored — a simple `UserConversation` table with `userId` + `conversationId` columns is sufficient.

The `install.add` route fires when the org-wide bot install provisions a personal scope conversation for each user. Storing the conversation ID there satisfies D-01/D-02 (org-wide pre-install, capture on install). Subsequent DM sends go through `app.send(conversationId, text)` from any context outside an active activity handler.

**Primary recommendation:** Build command handlers as individual modules in `apps/bot/src/commands/`, wire them into `index.ts` via pattern routing, add a `UserConversation` Prisma model for DM routing, and implement multi-group selection via in-memory Map keyed on `activity.from.id` with a short TTL.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**D-01:** Org-wide bot install — admin pre-installs bot for all org members so the bot has conversation references from day one.

**D-02:** Store conversation reference on install event — capture and persist when Teams fires the install event, not on first user interaction.

**D-03:** DM failure handling: silent retry once after a short delay, then log the failure for admin visibility. No public channel fallback. No queuing system.

**D-04:** Plain text everywhere — all command responses (/give, /status, /help, /convert, errors) use plain text, not Adaptive Cards.

**D-05:** /give confirmation is a one-liner: "Done! Alice got 3 briqs" with reason quoted below. No remaining balance shown in confirmation.

**D-06:** /status with multiple groups uses a stacked list — one block per group with "to give" and "received" on the same line, separated by a dot.

**D-07:** Recipient DM notification: plain text with sender name, briq count, and reason. Same warm tone as sender confirmation.

**D-08:** When giver and recipient share multiple groups, bot replies with a numbered text list showing group name and remaining balance. User replies with the number.

**D-09:** Always ask for group selection when multiple groups match — no remembered last-used group.

**D-10:** When giver and recipient share only one group, selection is automatic — no prompt shown.

**D-11:** First-briq-received notification is a distinct multi-line message: celebratory header, sender info with reason, and a brief "welcome to giving" note with /give hint. Structurally different from regular receive notifications.

**D-12:** 30-second follow-up nudge focuses on giving only — no store mention. Copy: "Psst — you have X briqs to give today. Who deserves a thank you?" with /give syntax hint.

**D-13:** Nudge fires exactly once per user lifetime, 30 seconds after first briq received. Never repeated.

**D-14:** Welcome DM on group join (ONBD-01): brief warm intro — what briqs are, daily allocation count, /give suggestion, /help pointer. No tutorial sequence.

### Claude's Discretion

- Exact copy/wording for all messages (within tone constraints)
- /help command content and ordering
- Command parsing strategy (regex, structured parsing, etc.)
- Error message specifics for each error type (insufficient balance, unknown user, bad syntax)
- How to detect "first briq received" state (database flag vs ledger query)
- Conversation reference storage schema
- 30-second delay implementation (setTimeout, scheduled job, etc.)

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| GIVE-01 | User can give briqs via `/give [number] to [person] for [reason]` | Command parsing regex; `recordGive()` is ready |
| GIVE-02 | `for [reason]` is optional but encouraged | Parser must handle optional clause; placeholder wording per Claude's discretion |
| GIVE-03 | Giver must have sufficient allocation; clear error if not | `recordGive()` throws `INSUFFICIENT_BALANCE`; handler catches and replies |
| GIVE-04 | Multiple shared groups → prompt giver to select | In-memory pending-selection Map; numbered text list per D-08 |
| GIVE-05 | Single shared group → auto-select, no prompt | Group membership query; proceed directly if exactly one match |
| GIVE-06 | Recipient receives immediate private DM | `app.send(conversationId, text)` from stored `UserConversation`; D-03 retry logic |
| GIVE-07 | Variable briq amounts per give | Parser accepts `[number]` token; no hardcoding to 1 |
| ECON-05 | User can convert via `/convert [number]` | `recordConversion()` is ready; handler catches `INSUFFICIENT_RECEIVED_BALANCE` |
| INFO-01 | User can check balance via `/status` | `getBalance()` per group; format per D-06 |
| INFO-02 | `/status` shows balance per group for multi-group users | Query all `GroupMembership` for user; call `getBalance()` per group |
| INFO-03 | User can see commands via `/help` | Static text handler; per Claude's discretion for content/ordering |
| INFO-04 | Graceful errors for bad syntax, unknown user, insufficient balance | Per-command error branches; copy per Claude's discretion |
| ONBD-01 | Welcome DM when user added to group | `conversationUpdate` or `install.add` event; `app.send()` to stored conversation ID |
| ONBD-02 | `/give` without completing → friendly example | Parser handles incomplete command; returns guided example |
| ONBD-03 | After first successful give → short confirmation | Per D-05: "Done! Alice got 3 briqs" |
| ONBD-04 | First receive → specially crafted warm notification | First-briq detection flag in DB; structurally different DM per D-11 |
| ONBD-05 | 30s after first briq received → single nudge | `setTimeout(30000)` after first-briq DM; write nudge-sent flag before firing |
| ONBD-06 | No follow-up reminders beyond the above | Enforced by nudge-sent flag; no cron, no repeat |
</phase_requirements>

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@microsoft/teams.apps` | 2.0.6 | Bot routing and proactive send | Locked in Phase 1; only non-deprecated Teams SDK |
| `@briqs/services` | workspace | Ledger, economy operations | Built in Phase 1; ready to import |
| `@briqs/db` | workspace | Prisma client, schema migrations | Built in Phase 1 |
| Prisma 7 | 7.x | New `UserConversation` migration | Already wired; `npx prisma migrate dev` |
| Node.js `setTimeout` | built-in | 30-second onboarding nudge | No external scheduler needed for a one-shot 30s delay |

### No New npm Packages Needed

All Phase 2 work uses libraries already installed. The `@microsoft/teams.api` and `@microsoft/teams.cards` packages are already in `apps/bot/package.json` for Phase 3+ but are not needed in Phase 2 (plain text only, per D-04).

**Version verification (checked 2026-03-31):**
- `@microsoft/teams.apps@2.0.6` — installed and confirmed in `apps/bot/package.json`
- `@briqs/services` — workspace package, Phase 1 complete
- `@briqs/db` (Prisma 7) — installed, migration tooling working

---

## Architecture Patterns

### Recommended Project Structure

```
apps/bot/src/
├── commands/
│   ├── give.ts          # /give handler — parse, group select, execute, DM recipient
│   ├── status.ts        # /status handler — balance per group
│   ├── convert.ts       # /convert handler — received → giveable
│   └── help.ts          # /help handler — static command list
├── notifications/
│   ├── dm.ts            # sendDm(userId, text) — wraps app.send() with retry (D-03)
│   └── onboarding.ts    # firstBriqReceived(), welcomeDm(), scheduleNudge()
├── parsing/
│   └── give-parser.ts   # parseGiveCommand(text) → { amount, recipient, reason? }
├── state/
│   └── pending-selection.ts  # in-memory Map for multi-group selection flow
├── scheduler/           # (Phase 1 — already exists)
└── index.ts             # (Phase 1 — wire new command handlers here)
```

### Pattern 1: Command Routing via `app.on('message', ...)`

The existing `app.on('message', ...)` handler in `index.ts` dispatches to command modules. Teams SDK v2 delivers all slash commands as `message` activities with `activity.text` set to the command string.

**Important:** `app.message(pattern, handler)` is the preferred pattern for pattern-matched routing. It takes a string or RegExp:

```typescript
// Source: Teams SDK v2 app.routing.d.ts (local SDK dist)
app.message('/give', async ({ activity, send }) => { /* ... */ });
// OR the existing catch-all pattern already in index.ts
app.on('message', async ({ activity, send }) => {
  const text = (activity.text ?? '').trim();
  if (text.startsWith('/give')) { /* dispatch to give handler */ }
});
```

The existing `app.on('message', ...)` catch-all in `index.ts` is already there and works. Replacing stub dispatches with real handler imports is the minimal change path.

### Pattern 2: Proactive DM via `app.send(conversationId, text)`

**Source:** SDK dist `app.js` line 340 — inspected directly from installed package.

`app.send(conversationId, activity)` is the proactive send method. It:
- Takes a conversation ID string (not a full `ConversationReference`)
- Hardcodes `serviceUrl: 'https://smba.trafficmanager.net/teams'` (or `process.env.SERVICE_URL`)
- Hardcodes `conversationType: 'personal'`

This means the only thing that needs to be stored is the user's 1:1 personal conversation ID, captured from `activity.conversation.id` during the `install.add` event.

```typescript
// Capture on install (install.add route):
app.on('install.add', async ({ activity }) => {
  await prisma.userConversation.upsert({
    where: { userId: activity.from.id },
    update: { conversationId: activity.conversation.id },
    create: {
      userId: activity.from.id,
      conversationId: activity.conversation.id,
    },
  });
  // Then send welcome DM (D-14)
  await app.send(activity.conversation.id, welcomeText);
});

// Proactive DM from give handler:
async function sendDm(userId: string, text: string): Promise<void> {
  const record = await prisma.userConversation.findUnique({ where: { userId } });
  if (!record) {
    // Recipient has no stored conversation — log and skip (D-03)
    console.warn(`No conversation reference for user ${userId}`);
    return;
  }
  try {
    await app.send(record.conversationId, text);
  } catch (err) {
    // Retry once after short delay (D-03)
    await new Promise(r => setTimeout(r, 2000));
    try {
      await app.send(record.conversationId, text);
    } catch (retryErr) {
      console.error(`DM delivery failed for ${userId}:`, retryErr);
    }
  }
}
```

### Pattern 3: Install Event Route

```typescript
// Source: Teams SDK v2 routes/install.d.ts (local SDK dist)
// Route name: `install.add` (action: 'add' from IInstalledActivity)
app.on('install.add', async ({ activity, send }) => {
  // activity.from.id = Teams user AAD object ID
  // activity.conversation.id = 1:1 personal conversation ID
});
```

The `install.add` event fires both for personal-scope install (org-wide pre-install per D-01) and when the bot is added to a team. Check `activity.conversation.conversationType` to distinguish personal vs. team install if needed.

### Pattern 4: Multi-Group Selection State Machine (D-08, D-09)

Because Teams bot conversations are stateless across turns, the pending group selection must be stored in memory between the `/give` command and the user's numeric reply. An in-memory Map with a short TTL (60 seconds) is appropriate:

```typescript
// state/pending-selection.ts
type PendingGive = {
  senderId: string;
  recipientId: string;
  amount: number;
  reason?: string;
  groups: Array<{ id: string; name: string; giveable: number }>;
  expiresAt: number;
};

const pendingSelections = new Map<string, PendingGive>();

export function setPending(userId: string, data: PendingGive): void {
  pendingSelections.set(userId, { ...data, expiresAt: Date.now() + 60_000 });
}

export function getPending(userId: string): PendingGive | null {
  const entry = pendingSelections.get(userId);
  if (!entry || entry.expiresAt < Date.now()) {
    pendingSelections.delete(userId);
    return null;
  }
  return entry;
}

export function clearPending(userId: string): void {
  pendingSelections.delete(userId);
}
```

The main `app.on('message', ...)` handler checks for a pending selection before routing to command handlers — if the message is a single digit and a pending selection exists for the user, it resolves the selection.

### Pattern 5: First-Briq Detection

Two viable approaches:

**Option A — DB flag (recommended):** Add a boolean `hasReceivedFirstBriq` to `GroupMembership` (or a standalone `UserMilestone` table). Set it to `true` on first credited give entry. Fast lookup, no ledger query needed.

**Option B — Ledger query:** Count give/praise credits for the user. First briq = `count === 1` at the moment of the current transaction.

Recommendation: DB flag on `GroupMembership`. The ledger query approach has a race condition under concurrent gives (two senders simultaneously triggering "first briq"). A flag with a unique constraint or upsert avoids the race.

```typescript
// Detect and mark first briq in the give handler, after recordGive() succeeds:
const membership = await prisma.groupMembership.findUnique({
  where: { userId_groupId: { userId: recipientId, groupId } },
});
if (!membership?.hasReceivedFirstBriq) {
  await prisma.groupMembership.update({
    where: { userId_groupId: { userId: recipientId, groupId } },
    data: { hasReceivedFirstBriq: true },
  });
  // Send warm first-briq DM (D-11) then schedule nudge (D-12/D-13)
  await sendFirstBriqDm(recipientId, senderName, amount, reason);
  scheduleNudge(recipientId, giveable);
} else {
  // Send regular receive DM (D-07)
  await sendReceiveDm(recipientId, senderName, amount, reason);
}
```

### Pattern 6: 30-Second Nudge (D-12, D-13)

```typescript
// notifications/onboarding.ts
export function scheduleNudge(recipientId: string, giveable: number): void {
  setTimeout(async () => {
    const conversationRecord = await prisma.userConversation.findUnique({
      where: { userId: recipientId },
    });
    if (!conversationRecord) return;
    const text =
      `Psst — you have ${giveable} briqs to give today. ` +
      `Who deserves a thank you? Try /give [number] to @name for [reason]`;
    await sendDm(recipientId, text);
  }, 30_000);
}
```

The nudge-fired flag is implicit: `hasReceivedFirstBriq` is already set to `true` before `scheduleNudge()` is called, so a server restart between the give and the 30s timeout means the nudge won't fire again (the next give will see `hasReceivedFirstBriq = true` and send a regular DM). This is an acceptable edge case — the nudge is a nice-to-have, not critical path. If stricter "exactly once even across restarts" is needed, add a `nudgeSentAt` timestamp column — but per D-13 ("once, lifetime"), the flag approach is sufficient and simpler.

### Pattern 7: Give Command Parser

```typescript
// parsing/give-parser.ts
// Handles: /give 3 to @Alice for helping with the launch
// Handles: /give 3 to Alice       (no @, no reason)
// Handles: /give 3 to @Alice      (reason optional per GIVE-02)
const GIVE_PATTERN = /^\/give\s+(\d+)\s+to\s+@?(\S+)(?:\s+for\s+(.+))?$/i;

export type ParsedGive = {
  amount: number;
  recipientMention: string;  // raw mention string for user lookup
  reason?: string;
};

export function parseGiveCommand(text: string): ParsedGive | null {
  const match = text.trim().match(GIVE_PATTERN);
  if (!match) return null;
  return {
    amount: parseInt(match[1], 10),
    recipientMention: match[2],
    reason: match[3]?.trim(),
  };
}
```

Teams strips `<at>` mention tags but preserves the display name in `activity.text`. The `@?` in the regex handles both `@Alice` and bare `Alice`. For actual user lookup, the mention entity in `activity.entities` carries the AAD object ID — use that, not the display name string.

```typescript
// Resolving @mention to user ID from activity.entities
const mentionEntity = activity.entities?.find(
  (e) => e.type === 'mention' && e.mentioned?.name === recipientMention
);
const recipientId = mentionEntity?.mentioned?.id;
```

### Anti-Patterns to Avoid

- **Storing full ConversationReference blobs:** Only the conversation ID is needed; `app.send()` builds the rest from its own state.
- **Using `context.send()` for recipient DMs:** `context.send()` replies in the current conversation. Use `app.send(conversationId, text)` for out-of-band DMs.
- **Querying ledger to detect first briq on every give:** Slow under load; use a DB flag.
- **Building a queue for D-03 retry:** Explicitly out of scope; one retry after a short delay is sufficient.
- **Adaptive Cards for any Phase 2 response:** D-04 locks all responses to plain text.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Bot auth / token signing | Custom JWT verification | `@microsoft/teams.apps` App class with `CLIENT_ID`/`CLIENT_SECRET` env vars | SDK handles all token validation middleware |
| Balance atomicity | Custom mutex or locking | `recordGive()` Serializable transaction already in `@briqs/services` | Race conditions in INSUFFICIENT_BALANCE check are handled |
| Idempotency key generation | Custom UUID | `${activity.id}:give:${senderId}:debit` — use activity ID as seed | Teams activity IDs are unique per send; retries reuse same ID |
| Teams user lookup by name | Graph API call | `activity.entities` mention entity carries AAD user ID directly | No extra API call needed for basic give flow |
| Proactive DM auth | Custom bot token management | `app.send()` — SDK fetches bot token internally | Token management is inside ActivitySender |

**Key insight:** The service layer from Phase 1 already handles the hardest parts (ACID balance transactions, idempotency, economy invariant). Phase 2 is primarily plumbing between Teams activities and these services, plus state management for multi-turn flows.

---

## Common Pitfalls

### Pitfall 1: `install.add` Fires for Team Installs Too

**What goes wrong:** Treating all `install.add` events as personal-scope installs. When an admin installs the bot in a team channel, an `install.add` fires with `activity.conversation.conversationType === 'channel'`. Storing this as a 1:1 DM conversation ID will fail when trying to send a personal DM.

**Why it happens:** The route fires for all installation contexts.

**How to avoid:** Filter on `activity.conversation.conversationType === 'personal'` before storing the conversation reference. Only personal-scope conversations can receive personal DMs.

**Warning signs:** `app.send()` succeeds but the DM appears in a channel instead of personal chat, or fails with a 403.

### Pitfall 2: Multi-Group Selection State Lost on Restart

**What goes wrong:** User types `/give` with multiple group matches, gets the selection prompt, server restarts before they reply. On restart, the pending-selection Map is empty. User reply (a number) hits the catch-all "I don't know that one" handler.

**Why it happens:** In-memory Map does not survive process restarts.

**How to avoid:** The in-memory Map is acceptable for v1 pilot (D-09 does not require persistence). Handle the fallback gracefully: if a user sends a number with no pending selection, respond "Hmm, I'm not sure what that refers to — try /give again" rather than the generic unknown-command response.

**Warning signs:** Users report the bot responding to their selection number with a generic error.

### Pitfall 3: `activity.text` Contains Mention Markup

**What goes wrong:** On some Teams clients, `activity.text` includes `<at>BotName</at>` at the start when the bot is mentioned. The `/give` regex fails to match.

**Why it happens:** Teams sends the bot mention as inline markup in text; the SDK's `stripMentions` option normalizes this but requires explicit configuration.

**How to avoid:** Configure `App` with `activity: { mentions: { stripText: true } }` so `activity.text` is clean before it reaches handlers.

```typescript
const app = new App({
  activity: { mentions: { stripText: true } },
});
```

**Warning signs:** `/give` commands from team channels never match; direct message commands work fine.

### Pitfall 4: 30-Second nudge fires for every re-run in dev

**What goes wrong:** During development, `hasReceivedFirstBriq` is reset between test DB wipes. The nudge fires every time the test give transaction runs.

**Why it happens:** `cleanDatabase()` deletes `GroupMembership` rows, resetting the flag.

**How to avoid:** Expected in dev. In tests, mock `scheduleNudge()` so `setTimeout` doesn't pollute test output.

### Pitfall 5: `getGiveableBalance()` called outside transaction returns stale data

**What goes wrong:** For the multi-group selection flow, the balance shown in the selection prompt (D-08) is read-once. Between prompt and selection, another give could reduce balance to zero. When selection resolves, `recordGive()` re-checks balance inside a Serializable transaction — this is the authoritative check and will throw `INSUFFICIENT_BALANCE` correctly.

**Why it happens:** Two-phase give flow (prompt + confirm) has a TOCTOU window.

**How to avoid:** Treat the balance in the selection prompt as informational only. Always rely on `recordGive()`'s transactional check for enforcement. Error message after stale-prompt failure: "Your balance changed since the prompt — you now have X to give."

### Pitfall 6: User not in DB when bot tries to look up `recipientId`

**What goes wrong:** The recipient is a valid Teams user but has never been added to a Briq group. The `user` table has no record. `recordGive()` will throw a Prisma foreign key constraint error on the `actorId`/`recipientId` fields.

**Why it happens:** `User.id` in the schema is the Teams AAD object ID — not auto-created. Users are created when they join a group.

**How to avoid:** Before calling `recordGive()`, verify the recipient exists in `user` table AND has a `GroupMembership` in the relevant group. Return a clear error: "Alice isn't in this group yet — ask your admin to add them."

---

## Code Examples

### Install Event — Capture Conversation Reference

```typescript
// Source: Teams SDK v2 routes/install.d.ts + app.js send() — local SDK dist
app.on('install.add', async ({ activity }) => {
  if (activity.conversation.conversationType !== 'personal') return;

  await prisma.userConversation.upsert({
    where: { userId: activity.from.id },
    update: { conversationId: activity.conversation.id },
    create: {
      userId: activity.from.id,
      conversationId: activity.conversation.id,
    },
  });

  // Welcome DM (D-14 / ONBD-01)
  const alloc = 5; // TODO: look up from group config
  const welcomeText =
    `Welcome to Briq! You can give up to ${alloc} briqs a day to recognise ` +
    `the people around you.\n\nTry /give [number] to @name for [reason]\n\nNeed help? Type /help`;
  await app.send(activity.conversation.id, welcomeText);
});
```

### Proactive DM Wrapper with Retry (D-03)

```typescript
// Source: app.d.ts send() signature — local SDK dist
export async function sendDm(userId: string, text: string): Promise<void> {
  const record = await prisma.userConversation.findUnique({ where: { userId } });
  if (!record) {
    console.warn(`[DM] No conversation record for user ${userId}`);
    return;
  }
  const attempt = async () => app.send(record.conversationId, text);
  try {
    await attempt();
  } catch (err) {
    await new Promise(r => setTimeout(r, 2_000));
    try {
      await attempt();
    } catch (retryErr) {
      console.error(`[DM] Failed after retry for user ${userId}:`, retryErr);
    }
  }
}
```

### Give Handler Skeleton

```typescript
// commands/give.ts
import { IActivityContext } from '@microsoft/teams.apps';
import { recordGive } from '@briqs/services';
import { parseGiveCommand } from '../parsing/give-parser';
import { setPending, getPending, clearPending } from '../state/pending-selection';
import { sendDm, sendFirstBriqDm, sendReceiveDm } from '../notifications/dm';
import { scheduleNudge } from '../notifications/onboarding';
import { prisma } from '@briqs/db';

export async function handleGive(ctx: IActivityContext): Promise<void> {
  const { activity, send } = ctx;
  const senderId = activity.from.id;

  // Check if this is a pending group selection response
  const pending = getPending(senderId);
  if (pending && /^\d+$/.test((activity.text ?? '').trim())) {
    const idx = parseInt(activity.text!.trim(), 10) - 1;
    if (idx < 0 || idx >= pending.groups.length) {
      await send('That number is out of range. Please reply with a number from the list.');
      return;
    }
    clearPending(senderId);
    await executeGive(ctx, { ...pending, groupId: pending.groups[idx].id });
    return;
  }

  const parsed = parseGiveCommand(activity.text ?? '');
  if (!parsed) {
    await send(
      "Hmm, I didn't quite catch that. Try: /give [number] to @name for [reason]\n" +
      "For example: /give 3 to @Alice for her help with the launch"
    );
    return;
  }

  // Resolve recipient from mention entity
  const mentionEntity = activity.entities?.find(
    (e: any) => e.type === 'mention' && e.mentioned?.name === parsed.recipientMention
  );
  if (!mentionEntity?.mentioned?.id) {
    await send("I couldn't find that person — make sure to @mention them.");
    return;
  }
  const recipientId = mentionEntity.mentioned.id;

  // Find shared groups
  const sharedGroups = await findSharedGroups(senderId, recipientId);
  if (sharedGroups.length === 0) {
    await send("You and that person don't share a Briq group yet.");
    return;
  }

  if (sharedGroups.length === 1) {
    // GIVE-05: auto-select
    await executeGive(ctx, { senderId, recipientId, amount: parsed.amount, reason: parsed.reason, groupId: sharedGroups[0].id });
  } else {
    // GIVE-04: prompt for selection
    const list = sharedGroups
      .map((g, i) => `${i + 1}. ${g.name} — ${g.giveable} to give`)
      .join('\n');
    setPending(senderId, { senderId, recipientId, amount: parsed.amount, reason: parsed.reason, groups: sharedGroups, expiresAt: Date.now() + 60_000 });
    await send(`Which group should this come from?\n\n${list}\n\nReply with the number.`);
  }
}
```

### Schema Addition Required (Prisma Migration)

```prisma
// packages/db/prisma/schema.prisma — additions for Phase 2

model UserConversation {
  userId         String   @id  // Teams AAD object ID (FK to User.id)
  conversationId String       // Teams 1:1 personal conversation ID
  updatedAt      DateTime @updatedAt

  user User @relation(fields: [userId], references: [id])

  @@map("user_conversations")
}

// Add to GroupMembership:
model GroupMembership {
  // ... existing fields ...
  hasReceivedFirstBriq Boolean @default(false)
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Store full `ConversationReference` blob for proactive DMs | Store only `conversation.id`; `app.send(id, text)` builds the reference | Teams SDK v2 (2.0.6, 2026) | Simpler schema — no JSON blob needed |
| Bot Framework `continueConversation()` | `app.send(conversationId, activity)` | SDK v2 (replaces Bot Framework SDK) | Direct API; no connector/adapter plumbing |
| `app.on('message', pattern)` string-prefix matching | `app.message(regex, handler)` for typed route registration | Teams SDK v2 | Both work; `app.message` is more idiomatic for SDK v2 |
| Adaptive Cards for bot responses | Plain text activities | D-04 decision (this project) | Simpler implementation; no card schema needed |

**Deprecated/outdated:**
- `botbuilder` / `BotFrameworkAdapter.continueConversation()`: Archived Dec 2025. Replaced by `app.send()`.
- `TeamsFx` conversation helpers: Deprecated. Use SDK v2 directly.

---

## Open Questions

1. **`install.add` for personal scope only vs. team scope**
   - What we know: The route fires for both. We filter on `conversationType === 'personal'`.
   - What's unclear: Whether Teams also fires a personal-scope `install.add` for org-wide installs on a per-user basis, or only for explicit personal app installs. Need to validate during dev/test with the actual tenant.
   - Recommendation: Test with the Microsoft 365 Agents Toolkit dev tunnel. If org-wide pre-install does not fire personal-scope events, the fallback is capturing the conversation ID on first user interaction.

2. **`display name` vs. AAD object ID in `activity.entities`**
   - What we know: The mention entity should carry `mentioned.id` (AAD object ID) and `mentioned.name` (display name).
   - What's unclear: Whether personal chats (DMs between users, not bot commands) populate `entities` identically to team channel messages.
   - Recommendation: Log `activity.entities` in the dev environment to verify structure before relying on it.

3. **`GroupMembership` welcome DM trigger**
   - What we know: ONBD-01 says "when added to a group." Groups are admin-managed. The `conversationUpdate` route includes `membersAdded` but that's for Teams channels, not Briq groups.
   - What's unclear: Briq group membership is managed via the Phase 4 admin panel, not a Teams channel event. Welcome DM on Briq group join requires the admin panel to call a service function — this is a Phase 4 dependency. For Phase 2, the `install.add` welcome DM (D-14) covers the initial install moment.
   - Recommendation: Phase 2 implements welcome DM on `install.add` only. The group-join welcome DM (ONBD-01 fully) is deferred to Phase 4's admin panel integration. Document this in the plan.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | Bot runtime | ✓ | 25.7.0 (exceeds 22 LTS min) | — |
| PostgreSQL | DB for new migration | ✓ | 14.19 (local dev) | — |
| pnpm | Workspace installs | ✓ | 10.30.3 | — |
| `@microsoft/teams.apps` | Bot SDK | ✓ | 2.0.6 (installed) | — |
| Vitest | Unit tests | ✓ | 4.1.2 (in bot devDeps) | — |

**No missing dependencies.** All required tools are available. Teams tunnel for live bot testing requires the Microsoft 365 Agents Toolkit VS Code extension and a registered Azure Bot — those are infrastructure concerns that should already be resolved from Phase 1 testing.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 |
| Config file | `apps/bot/vitest.config.ts` |
| Quick run command | `cd apps/bot && pnpm test` |
| Full suite command | `pnpm --filter @briqs/bot test && pnpm --filter @briqs/services test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GIVE-01 | `/give 3 to @Alice for reason` parses and records | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| GIVE-02 | `/give 3 to @Alice` (no reason) parses successfully | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| GIVE-03 | Insufficient balance returns friendly error, no crash | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| GIVE-04 | Multiple shared groups → selection prompt with numbered list | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| GIVE-05 | Single shared group → auto-selects, no prompt | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| GIVE-06 | Recipient gets DM after successful give | unit (mock app.send) | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| GIVE-07 | Give accepts variable amounts (not hardcoded to 1) | unit | `pnpm --filter @briqs/bot test -- give-parser` | ❌ Wave 0 |
| ECON-05 | `/convert 5` records conversion, returns confirmation | unit | `pnpm --filter @briqs/bot test -- convert` | ❌ Wave 0 |
| INFO-01 | `/status` returns balance for single-group user | unit | `pnpm --filter @briqs/bot test -- status` | ❌ Wave 0 |
| INFO-02 | `/status` returns per-group breakdown for multi-group user | unit | `pnpm --filter @briqs/bot test -- status` | ❌ Wave 0 |
| INFO-03 | `/help` returns command list (non-empty, contains /give) | unit | `pnpm --filter @briqs/bot test -- help` | ❌ Wave 0 |
| INFO-04 | Bad syntax, unknown user, insufficient balance all return friendly text (no throw) | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| ONBD-01 | `install.add` sends welcome DM with allocation count | unit (mock app.send + prisma) | `pnpm --filter @briqs/bot test -- install` | ❌ Wave 0 |
| ONBD-02 | `/give` without completing returns guided example | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| ONBD-03 | First give confirmation is "Done! X got Y briqs" | unit | `pnpm --filter @briqs/bot test -- give` | ❌ Wave 0 |
| ONBD-04 | First receive triggers warm multi-line DM (structurally different from regular DM) | unit (mock) | `pnpm --filter @briqs/bot test -- onboarding` | ❌ Wave 0 |
| ONBD-05 | `scheduleNudge` fires once after 30s (fake timers) | unit | `pnpm --filter @briqs/bot test -- onboarding` | ❌ Wave 0 |
| ONBD-06 | Second receive does NOT trigger nudge again | unit | `pnpm --filter @briqs/bot test -- onboarding` | ❌ Wave 0 |

**Note:** All command handler tests mock `@briqs/db` and `@briqs/services` (pattern established by `scheduler.test.ts`). The service layer has its own integration tests against the real DB. Bot tests are pure unit tests using `vi.mock()`.

**For ONBD-05:** Use Vitest's fake timers (`vi.useFakeTimers()`, `vi.advanceTimersByTime(30_000)`) to avoid real 30-second waits.

### Sampling Rate

- **Per task commit:** `pnpm --filter @briqs/bot test`
- **Per wave merge:** `pnpm --filter @briqs/bot test && pnpm --filter @briqs/services test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `apps/bot/src/commands/__tests__/give.test.ts` — covers GIVE-01 through GIVE-07, ONBD-02, ONBD-03, INFO-04
- [ ] `apps/bot/src/commands/__tests__/status.test.ts` — covers INFO-01, INFO-02
- [ ] `apps/bot/src/commands/__tests__/convert.test.ts` — covers ECON-05
- [ ] `apps/bot/src/commands/__tests__/help.test.ts` — covers INFO-03
- [ ] `apps/bot/src/commands/__tests__/install.test.ts` — covers ONBD-01
- [ ] `apps/bot/src/notifications/__tests__/onboarding.test.ts` — covers ONBD-04, ONBD-05, ONBD-06
- [ ] `apps/bot/src/parsing/__tests__/give-parser.test.ts` — covers GIVE-07 and parser edge cases
- [ ] DB migration: `packages/db/prisma/schema.prisma` additions for `UserConversation` and `GroupMembership.hasReceivedFirstBriq`
- [ ] Prisma migration: `npx prisma migrate dev --name add_conversation_refs`

---

## Sources

### Primary (HIGH confidence)

- Local SDK dist: `/node_modules/.pnpm/@microsoft+teams.apps@2.0.6/node_modules/@microsoft/teams.apps/dist/` — app.js, app.d.ts, routes/install.d.ts, routes/conversation-update.d.ts, contexts/activity.d.ts — proactive send implementation, install route types, ConversationReference shape
- Local SDK dist: `/node_modules/.pnpm/@microsoft+teams.api@2.0.6/node_modules/@microsoft/teams.api/dist/` — IInstalledActivity, IConversationUpdateActivity, ConversationReference types
- Phase 1 source: `packages/services/src/ledger.ts`, `packages/services/src/economy.ts` — service APIs, error codes, idempotency patterns
- Phase 1 source: `packages/db/prisma/schema.prisma` — current schema; `UserConversation` and `hasReceivedFirstBriq` additions required
- Phase 1 source: `apps/bot/src/index.ts` — stub handlers confirming integration point

### Secondary (MEDIUM confidence)

- `CLAUDE.md` §Technology Stack — Teams SDK v2 package names, Azure Bot Service requirements, proactive messaging pattern summary

### Tertiary (LOW confidence)

- None — all critical findings verified against installed SDK source

---

## Project Constraints (from CLAUDE.md)

| Directive | Category |
|-----------|----------|
| Use `@microsoft/teams.apps` v2 only — `botbuilder` and `teamsfx` are forbidden | SDK selection |
| Plain text responses for bot commands (D-04 re-enforces) | No Adaptive Cards in Phase 2 |
| No leaderboards, streaks, rankings, or comparative nudges — ever | Out of scope guard |
| No unsolicited nudges ("you haven't given today") | The 30s nudge (ONBD-05) is triggered by user action, not proactive prodding — compliant |
| Privacy: No user can access another user's balance | `/status` must only return caller's own data |
| Financial model: at-cost, no margin | Economy invariant (Phase 1) must hold; no supply inflation |
| Azure Bot Service registration required (single tenant) | Infrastructure prerequisite for any bot messaging to work |
| Bot on persistent compute (not Vercel serverless) — Teams requires <5s response | Relevant for DM delivery timing but architectural decision is already made |
| Node.js 22 LTS | Runtime confirmed available (25.7.0 on dev machine; production should be 22 LTS) |
| TypeScript 5.x | Currently `typescript@6.0.2` in bot devDeps — check if 6.x is stable or if 5.x was intended |

**TypeScript version note:** `apps/bot/package.json` lists `typescript@6.0.2` as a devDependency. CLAUDE.md specifies `TypeScript 5.x`. TypeScript 6.0 was not released as of the knowledge cutoff (August 2025) — this version number may be a pre-release or typo. This was installed during Phase 1 and tests pass, so it is not a blocker for Phase 2, but worth flagging.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages inspected locally at installed versions
- Architecture patterns: HIGH — proactive send implementation read directly from `app.js` source; install route types confirmed from TypeScript declarations
- Pitfalls: HIGH — derived from SDK internals and existing codebase constraints; one MEDIUM item (install.add scope behavior) flagged as requiring live-tenant validation
- Test architecture: HIGH — follows established Vitest + vi.mock() pattern from Phase 1 scheduler tests

**Research date:** 2026-03-31
**Valid until:** 2026-04-30 (SDK v2 is active; no breaking changes expected in 30 days)
