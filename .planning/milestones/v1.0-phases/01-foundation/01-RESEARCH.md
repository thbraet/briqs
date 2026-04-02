# Phase 1: Foundation - Research

**Researched:** 2026-03-31
**Domain:** Monorepo scaffolding, Teams SDK v2 bot adapter, Prisma 7 ledger schema, economy invariant, daily reset scheduler
**Confidence:** HIGH (all stack choices confirmed via npm registry + official sources)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Economy Reset Timing**
- D-01: Daily allocation resets at midnight in the group's configured timezone (per-group timezone, not UTC)
- D-02: Each group's allocation resets independently — a user in multiple groups with different timezones sees each group reset at its own midnight
- D-03: A user joining a group mid-day receives the full daily allocation immediately (not prorated, not deferred to next day)

**Group & Organisation Hierarchy**
- D-04: Flat hierarchy: organisation → groups (no nested subgroups). MGRP-03 ("unlimited subgroups") is interpreted as unlimited groups per org
- D-05: No hard limit on groups per organisation — practical limits come from admin effort, not the system
- D-06: A user can belong to groups across multiple organisations (e.g., consultant in Company X and Company Y). Each org's groups are fully isolated
- D-07: Daily allocation amount (X) is configurable per-group — each group admin sets X independently

**Ledger Entry Metadata**
- D-08: Rich metadata per ledger entry: amount, sender, recipient, group, timestamp, reason text, transaction type (give/praise/convert/allocation/expiry), source command, and idempotency key
- D-09: Strictly append-only ledger — no updates, no deletes. Corrections are new compensating entries (e.g., 'reversal' type)
- D-10: Balance is computed from ledger entries (SUM), not maintained as a separate cached value. Single source of truth. Cache can be added later if needed

**Bot Identity & Tone**
- D-11: Bot is named "Briq" in Teams
- D-12: Warm and concise tone — "Done! Alice got 3 briqs!" not verbose confirmations
- D-13: Error messages maintain the warm tone with actionable guidance

### Claude's Discretion
- Database table naming conventions and index strategy
- Exact monorepo package boundaries beyond the established structure
- Prisma schema organisation (single file vs split)
- Test framework configuration and CI pipeline setup
- Idempotency key generation strategy

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FOUND-01 | Platform uses Teams AI SDK v2 (`@microsoft/teams.apps`) as the bot framework — not deprecated Bot Framework SDK | Teams SDK v2 confirmed at v2.0.6 (March 2026); `botbuilder` archived Dec 2025 |
| FOUND-02 | Briq economy modelled as immutable ledger (not mutable balance fields) | Prisma `$transaction` + `@@unique(idempotencyKey)` + append-only pattern researched |
| FOUND-03 | All currency-mutating operations use idempotency keys to prevent duplicate awards from Teams retries | Prisma unique constraint + P2002 error handling pattern documented |
| FOUND-04 | Database schema enforces economy invariant: total briqs in circulation = (X × active users × days active) | Ledger SUM approach; invariant enforced via test, not DB trigger; test strategy documented |
| ECON-01 | Every user receives X briqs per day to give (X is configurable per group) | Per-group `dailyAllocation` field; `allocation` entry type in ledger on each reset |
| ECON-02 | Unused daily giveable briqs expire at end of day — no rollover | `expiry` ledger entry type written by daily reset job |
| ECON-03 | Received balance starts at zero when user joins and accumulates over time | `received` computed as SUM of `give`/`praise` entries; zero baseline by default |
| ECON-04 | Received balance never expires and is private to the owner | No expiry entries for received-type; privacy enforced in service layer |
| ECON-06 | Conversion does not increase total supply — it redistributes existing briqs | `convert` entry debits received, credits giveable; supply-neutral by design |
| ECON-07 | Daily allocation reset runs automatically (cron/scheduler) | `node-cron` v4.2.1 with per-job IANA timezone; dynamic job per group researched |
| MGRP-01 | Users can belong to multiple groups across different organisations | `GroupMembership` join table; user identity org-agnostic |
| MGRP-02 | Each group has its own briq pool (group-scoped balances) | All ledger entries carry `groupId`; balance queries always filter by `groupId` |
| MGRP-03 | Admin can create unlimited subgroups within an organisation (interpreted as unlimited groups per org) | No hard limit in schema; flat `Group` model under `Organisation` |
</phase_requirements>

---

## Summary

Phase 1 is a greenfield foundation phase. All stack choices are locked in CLAUDE.md and have been verified against the npm registry as of 2026-03-31. No dependencies are missing or blocking.

The central design challenge is the ledger model. Because balance is computed as a running SUM of ledger entries (D-10), correctness depends on two things: (1) idempotency keys with unique constraints to discard Teams retry duplicates, and (2) a daily reset job that writes expiry entries and allocation entries atomically per group. The economy invariant test (FOUND-04) is the primary correctness gate — it must pass on every commit.

The monorepo uses pnpm workspaces + Turborepo with the structure already decided: `apps/bot`, `apps/web`, `packages/db`, `packages/services`, `packages/api`. Phase 1 only scaffolds `apps/bot` (enough to connect to Azure Bot Service) and `packages/db` (Prisma schema + migrations). TypeScript project references are explicitly NOT recommended by Turborepo in 2026 — use the "internal packages" pattern instead.

**Primary recommendation:** Scaffold monorepo first, then `packages/db` with Prisma schema + seed, then `apps/bot` with Teams SDK v2 App initialisation, then the economy service with daily reset cron. The invariant test in `packages/db` is the phase gate — everything else flows from a correct schema.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@microsoft/teams.apps` | 2.0.6 | Teams bot core — activity handlers, message routing | Only non-deprecated SDK for new Teams bot development (Dec 2025); replaces archived `botbuilder` |
| `@microsoft/teams.api` | 2.0.6 | Microsoft Graph API wrapper | Same SDK family; used for proactive messaging conversation references in later phases |
| `@microsoft/teams.cards` | 2.0.6 | Adaptive Card builder | Type-safe card construction; avoids raw JSON errors |
| `prisma` | 7.6.0 | ORM + migration tooling | Pure TypeScript engine (no Rust binary); safe for monorepo and serverless; best migration tooling in TS ecosystem |
| `@prisma/client` | 7.6.0 | Type-safe database client | Generated from schema; required at runtime |
| `@prisma/adapter-pg` | 7.6.0 | pg driver adapter for Prisma 7 | Required in Prisma 7 — new adapter pattern replaces built-in driver |
| `pg` | 8.20.0 | PostgreSQL driver | Required by `@prisma/adapter-pg` |
| `node-cron` | 4.2.1 | Per-group timezone-aware cron scheduler | Native IANA timezone string support per job; no NestJS required; dynamic job registration |
| TypeScript | 6.0.2 | Language | CLAUDE.md requirement; all packages typed |
| `turbo` | 2.9.1 | Monorepo task orchestration | Build caching, `--filter` for per-package runs, pipeline dependency ordering |
| `vitest` | 4.1.2 | Unit + integration testing | Fast, native ESM, TypeScript-first; test bot handlers and economy invariant in isolation |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `zod` | 3.x | Input validation | Validate slash command arguments in later phases; schema-first |
| `dotenv` | 16.x | Environment variable loading | Required by Prisma 7 config pattern for `DATABASE_URL` |
| `tsx` | latest | TypeScript script execution | Run one-off scripts (seeding, migrations) during development |

### Alternatives Considered
| Recommended | Alternative | Tradeoff |
|-------------|-------------|----------|
| `node-cron` v4 | `cron` package v4 | `cron` (kelektiv/node-cron) also supports IANA timezones; `node-cron` has simpler API for greenfield use |
| `node-cron` v4 | pg_cron | pg_cron is a PostgreSQL extension — good for database-internal jobs but requires extension install, no TypeScript API, limited to single timezone config in postgresql.conf |
| `node-cron` v4 dynamic jobs | Single UTC job with per-group offset calculation | UTC job calculates when each group's midnight falls in UTC — simpler architecture but timezone offset changes with DST, making calculation error-prone. Per-job IANA timezone is safer. |
| Vitest projects config | separate vitest.workspace.ts | `vitest.workspace` is deprecated since Vitest 3.2; use `projects` option in root config |

**Installation (packages/db):**
```bash
pnpm add prisma @prisma/client @prisma/adapter-pg pg
pnpm add -D typescript vitest tsx
```

**Installation (apps/bot):**
```bash
pnpm add @microsoft/teams.apps @microsoft/teams.api @microsoft/teams.cards node-cron dotenv
pnpm add -D typescript vitest tsx
```

**Installation (root dev tools):**
```bash
pnpm add -D turbo typescript vitest
```

**Version verification (confirmed 2026-03-31 via npm registry):**
- `@microsoft/teams.apps`: 2.0.6 (published March 2026)
- `prisma`: 7.6.0
- `node-cron`: 4.2.1
- `vitest`: 4.1.2
- `turbo`: 2.9.1
- `typescript`: 6.0.2

---

## Architecture Patterns

### Recommended Project Structure
```
briqs/                          # monorepo root
├── pnpm-workspace.yaml         # workspace: apps/*, packages/*
├── turbo.json                  # pipeline: build, test, lint, dev
├── package.json                # private: true, root scripts
├── tsconfig.base.json          # shared TS config extended by all packages
├── apps/
│   ├── bot/                    # Teams bot server (Express + @microsoft/teams.apps)
│   │   ├── src/
│   │   │   ├── index.ts        # App init, start()
│   │   │   ├── commands/       # Slash command handlers (give, status, etc.)
│   │   │   └── scheduler/      # Daily reset cron jobs
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/                    # Next.js admin + dashboard (Phase 4)
├── packages/
│   ├── db/                     # Prisma schema, generated client, migrations
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── src/
│   │   │   └── index.ts        # Re-exports PrismaClient instance
│   │   └── package.json
│   ├── services/               # Business logic (economy, ledger operations)
│   │   ├── src/
│   │   │   ├── ledger.ts       # give, allocate, expire, convert
│   │   │   └── economy.ts      # invariant check, balance query
│   │   └── package.json
│   └── api/                    # Shared TypeScript types, Zod schemas
│       └── src/
│           └── index.ts
```

### Pattern 1: Teams SDK v2 App Initialisation
**What:** Create an `App` instance, register activity handlers, start on a port.
**When to use:** Entry point for `apps/bot`.
```typescript
// Source: https://github.com/microsoft/teams-sdk README
import { App } from '@microsoft/teams.apps';

const app = new App({
  // credentials injected via env: MICROSOFT_APP_ID, MICROSOFT_APP_PASSWORD
});

app.on('message', async ({ activity, send }) => {
  const text = activity.text?.trim() ?? '';
  if (text.startsWith('/give')) {
    // dispatch to give command handler
  }
  await send('Unknown command. Type /help for available commands.');
});

(async () => {
  await app.start(process.env.PORT ? parseInt(process.env.PORT) : 3978);
})();
```
**Note on slash command routing:** Teams SDK v2 routes ALL slash commands as `'message'` activities with the text field set to the command string (e.g., `/give 3 to @Alice for great help`). Pattern-match on `activity.text` to dispatch commands. The `commandLists` in the app manifest provides autocomplete hints in the Teams UI but does NOT change the activity type — all commands arrive as messages.

### Pattern 2: Prisma 7 Ledger Schema (append-only)
**What:** All economy mutations are INSERT-only `LedgerEntry` records. No UPDATE on balance fields.
**When to use:** Every briq state change — allocation, give, expiry, conversion.
```prisma
// Source: Prisma docs + CONTEXT.md D-08/D-09
model LedgerEntry {
  id             String          @id @default(cuid())
  idempotencyKey String          @unique
  type           EntryType       // allocation | give | expiry | convert | reversal
  amount         Int             // positive = credit, negative = debit
  groupId        String
  actorId        String          // Teams user ID of sender (or system for allocation/expiry)
  recipientId    String?         // null for allocation/expiry entries
  reason         String?
  sourceCommand  String?         // "/give", "/praise", "daily-reset"
  createdAt      DateTime        @default(now())

  group          Group           @relation(fields: [groupId], references: [id])
  actor          User            @relation("actor", fields: [actorId], references: [id])
  recipient      User?           @relation("recipient", fields: [recipientId], references: [id])

  @@index([groupId, actorId, type])
  @@index([groupId, recipientId, type])
  @@index([createdAt])
  @@map("ledger_entries")
}

enum EntryType {
  allocation
  give
  praise
  expiry
  convert_out     // debit received balance
  convert_in      // credit giveable balance
  reversal
}
```

### Pattern 3: Idempotency Key + Prisma Unique Constraint (Teams Retry Safety)
**What:** Use `@@unique(idempotencyKey)` so duplicate Teams retry requests silently fail with P2002.
**When to use:** All ledger INSERT operations.
```typescript
// Source: Prisma docs — https://www.prisma.io/docs/orm/prisma-client/queries/transactions
import { Prisma } from '@prisma/client';

async function recordGive(data: GiveData, idempotencyKey: string) {
  try {
    return await prisma.ledgerEntry.create({
      data: {
        idempotencyKey,
        type: 'give',
        amount: data.amount,
        groupId: data.groupId,
        actorId: data.senderId,
        recipientId: data.recipientId,
        reason: data.reason,
        sourceCommand: '/give',
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      // Duplicate — Teams retry, silently return null
      return null;
    }
    throw e;
  }
}
```

### Pattern 4: Interactive Transaction for Give (balance check + ledger insert atomically)
**What:** Check available giveable balance and insert ledger entry in a single serializable transaction.
**When to use:** Any operation that requires read-check-write atomicity (give, convert).
```typescript
// Source: Prisma docs transactions
async function give(senderId: string, groupId: string, amount: number, idempotencyKey: string) {
  return prisma.$transaction(async (tx) => {
    // Compute available giveable balance from ledger
    const agg = await tx.ledgerEntry.aggregate({
      where: {
        groupId,
        actorId: senderId,
        type: { in: ['allocation', 'give', 'expiry', 'convert_in'] },
      },
      _sum: { amount: true },
    });
    const available = agg._sum.amount ?? 0;
    if (available < amount) throw new Error('INSUFFICIENT_BALANCE');

    return tx.ledgerEntry.create({
      data: { type: 'give', amount: -amount, actorId: senderId, groupId, idempotencyKey },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
```

### Pattern 5: Per-Group Timezone Daily Reset (node-cron)
**What:** Schedule one cron job per group at "0 0 * * *" with the group's IANA timezone. When midnight fires for that group, write expiry + allocation entries.
**When to use:** `ECON-07` — daily allocation reset.
```typescript
// Source: node-cron npm page (node-cron v4)
import cron from 'node-cron';
import type { Group } from '@prisma/client';

function scheduleGroupReset(group: Group): cron.ScheduledTask {
  return cron.schedule(
    '0 0 * * *',
    async () => {
      await runDailyReset(group.id);
    },
    {
      timezone: group.timezone, // IANA string e.g. 'Europe/Amsterdam'
      scheduled: true,
    }
  );
}

// On bot startup: load all active groups and schedule each
const tasks = new Map<string, cron.ScheduledTask>();

async function initScheduler() {
  const groups = await prisma.group.findMany({ where: { active: true } });
  for (const group of groups) {
    tasks.set(group.id, scheduleGroupReset(group));
  }
}
```

### Pattern 6: Internal Packages (Turborepo — no TypeScript project references)
**What:** `packages/db` exports its entry via `package.json` `exports` field pointing to source TypeScript. No build step needed for internal consumption.
**When to use:** All internal packages in Phase 1.
```json
// packages/db/package.json
{
  "name": "@briqs/db",
  "exports": {
    ".": "./src/index.ts"
  }
}
```
Turborepo resolves internal packages without a build step. TypeScript project references are explicitly NOT recommended in Turborepo 2026 documentation.

### Anti-Patterns to Avoid
- **Mutable balance field:** Never maintain a `balance` column that gets UPDATEd. D-10 mandates SUM-based computation. A mutable field is unsyncable with the ledger and breaks audit.
- **UTC-only cron for per-group reset:** A single UTC cron cannot reliably represent midnight for every IANA timezone. DST transitions shift the offset twice yearly — calculate at IANA level, not UTC offset.
- **Importing `botbuilder` or `@microsoft/teamsfx`:** Both are deprecated/archived. The invariant test should assert no such imports exist in the codebase (FOUND-01).
- **Ledger entry without idempotency key:** Teams may retry the same message multiple times with identical activity IDs. Any entry without a unique idempotency constraint can produce double-awards silently.
- **TypeScript project references in Turborepo:** Adds configuration overhead with no benefit; use the internal packages `exports` pattern instead.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Timezone-aware cron scheduling | Custom setTimeout + UTC offset calculation | `node-cron` v4 with `timezone` option | DST handling is non-trivial; IANA timezone database changes; node-cron handles this correctly |
| Idempotency deduplication | In-memory seen-key set | PostgreSQL `@unique` constraint + P2002 catch | Memory-based deduplication doesn't survive server restarts; database constraint is atomic |
| Duplicate-safe ledger inserts | "check then insert" SELECT + INSERT pattern | Prisma `create` + catch `P2002` | Check-then-insert has a race condition window; unique constraint + exception is atomic |
| Type-safe Adaptive Cards | Raw JSON objects | `@microsoft/teams.cards` builder | Raw JSON has no compile-time validation; builder catches shape errors at build time |
| Economy invariant verification | Ad-hoc scripts | Vitest test running on every commit | Manual verification misses regressions; CI gate enforces correctness continuously |

**Key insight:** In a financial-adjacent ledger system, every "simple" custom solution hides a race condition or edge case (DST shifts, concurrent requests, server restarts). Use the primitives that have already solved these problems.

---

## Common Pitfalls

### Pitfall 1: Teams Sends Multiple Activity IDs for One User Action
**What goes wrong:** Teams may retry a bot message delivery if the bot doesn't respond within its timeout window. Each retry arrives as a separate HTTP request but with the SAME `activity.id`. Without idempotency handling, this results in double-awarding briqs.
**Why it happens:** Teams bot framework retries failed deliveries up to 3 times. If the bot's response is slow (DB latency, cold start), Teams considers it failed and retries.
**How to avoid:** Use `activity.id` (or a deterministic hash of it) as the idempotency key. Catch `P2002` from Prisma and return the same success response as the original.
**Warning signs:** Users receiving 2x or 3x the intended briqs; duplicate ledger entries with identical amounts and near-identical timestamps.

### Pitfall 2: Economy Invariant Test is Too Weak
**What goes wrong:** The invariant test passes but only tests the happy path. It doesn't test: (a) mid-day join receiving full allocation, (b) multi-group users keeping balances isolated, (c) expiry not touching received balance.
**Why it happens:** Invariant tests are often written as "total giveable + total received = total allocated" which is a necessary but insufficient condition.
**How to avoid:** Write a comprehensive invariant that covers: (1) supply conservation across give/receive pairs, (2) no cross-group leakage, (3) expiry only affects giveable entries, (4) convert is supply-neutral.
**Warning signs:** Invariant test passes but a separate scenario test for multi-group user shows cross-contamination.

### Pitfall 3: node-cron Job Not Restarted After Group Creation
**What goes wrong:** Admin creates a new group via the web app in Phase 4. No cron job exists for it, so daily resets never fire for that group.
**Why it happens:** Phase 1 scaffolds `initScheduler()` at bot startup. New groups created at runtime need dynamic job registration.
**How to avoid:** Design `scheduleGroupReset()` to be called both at startup AND when a new group is created. Store running tasks in a `Map<groupId, ScheduledTask>` and expose `addGroupSchedule(group)` and `removeGroupSchedule(groupId)` functions.
**Warning signs:** New groups created after bot restart never getting daily allocation.

### Pitfall 4: `packages/db` Generates PrismaClient to Wrong Path
**What goes wrong:** Prisma 7 generates the client to `./generated/client` by default. If `packages/db/src/index.ts` imports from the wrong path, the monorepo fails to build.
**Why it happens:** Prisma 7 changed the default output path. Older tutorials show `@prisma/client` as the import; Prisma 7 requires an explicit `output` in the schema generator block.
**How to avoid:** Set `output = "../src/generated/client"` in `schema.prisma`'s generator block. Export `PrismaClient` from `packages/db/src/index.ts` using this path. All other packages import from `@briqs/db`.
**Warning signs:** Build fails with "Cannot find module '@prisma/client'" or TypeScript errors on generated types.

### Pitfall 5: Multi-Tenant Bot Registration Deprecated
**What goes wrong:** Attempting to create a Multi-Tenant Azure Bot registration fails silently or produces auth errors, because Microsoft deprecated new multi-tenant bot creation after July 31, 2025.
**Why it happens:** The Azure Portal may still show the option but the backend rejects new multi-tenant registrations.
**How to avoid:** Use Single Tenant or User-Assigned Managed Identity bot type in Azure Bot Service. This is documented in CLAUDE.md and confirmed in STATE.md.
**Warning signs:** "Authorization denied" errors when bot attempts to authenticate with Teams.

### Pitfall 6: Balance Computed Without Giveable vs Received Distinction
**What goes wrong:** A single SUM query returns net balance without distinguishing giveable briqs (allocation - give - expiry + convert_in) from received briqs (give received + praise received - convert_out). They must be tracked separately (ECON-04: received never expires).
**Why it happens:** Ledger entry design without clear type-to-account mapping leads to ambiguous queries.
**How to avoid:** Define explicitly which entry types affect which "account":
- **Giveable account:** `+allocation`, `-give (as actor)`, `-expiry`, `+convert_in`
- **Received account:** `+give (as recipient)`, `+praise (as recipient)`, `-convert_out`
Never mix these in a single balance query.
**Warning signs:** Users seeing received balance drop after daily reset, or expiry reducing received balance.

---

## Code Examples

### Economy Invariant Test (Vitest)
```typescript
// Source: FOUND-04 requirement + Prisma transactions pattern
// packages/db/src/__tests__/economy-invariant.test.ts

import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '../index';

describe('economy invariant', () => {
  it('total giveable allocated equals total given + remaining + expired', async () => {
    // For each group: SUM(allocation) = SUM(give as actor) + current giveable balance + SUM(expiry)
    const groups = await prisma.group.findMany();
    for (const group of groups) {
      const [totalAllocated, totalGiven, totalExpired, currentGiveable] =
        await Promise.all([
          prisma.ledgerEntry.aggregate({ where: { groupId: group.id, type: 'allocation' }, _sum: { amount: true } }),
          prisma.ledgerEntry.aggregate({ where: { groupId: group.id, type: 'give' }, _sum: { amount: true } }),
          prisma.ledgerEntry.aggregate({ where: { groupId: group.id, type: 'expiry' }, _sum: { amount: true } }),
          // current giveable = allocated - given - expired + convert_in - convert_out (giveable side)
          computeGiveableBalance(prisma, group.id, '*'),
        ]);
      // Invariant: no briqs created or destroyed
      expect(Math.abs(totalAllocated._sum.amount ?? 0))
        .toEqual(Math.abs(totalGiven._sum.amount ?? 0) + Math.abs(totalExpired._sum.amount ?? 0) + currentGiveable);
    }
  });

  it('convert entries are supply-neutral', async () => {
    const convertOut = await prisma.ledgerEntry.aggregate({
      where: { type: 'convert_out' }, _sum: { amount: true }
    });
    const convertIn = await prisma.ledgerEntry.aggregate({
      where: { type: 'convert_in' }, _sum: { amount: true }
    });
    // convert_out is negative, convert_in is positive — they must cancel
    expect((convertOut._sum.amount ?? 0) + (convertIn._sum.amount ?? 0)).toBe(0);
  });
});
```

### Prisma Schema Core Tables (abbreviated)
```prisma
// packages/db/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
  output   = "../src/generated/client"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Organisation {
  id        String   @id @default(cuid())
  name      String
  tenantId  String   @unique  // Azure tenant ID
  createdAt DateTime @default(now())
  groups    Group[]
  @@map("organisations")
}

model Group {
  id              String    @id @default(cuid())
  orgId           String
  name            String
  timezone        String    // IANA e.g. "Europe/Amsterdam"
  dailyAllocation Int       @default(5)  // X briqs per day per member
  active          Boolean   @default(true)
  createdAt       DateTime  @default(now())

  org             Organisation    @relation(fields: [orgId], references: [id])
  memberships     GroupMembership[]
  ledgerEntries   LedgerEntry[]
  @@map("groups")
}

model User {
  id           String   @id  // Teams user ID (AAD object ID)
  displayName  String
  email        String?  @unique
  createdAt    DateTime @default(now())

  memberships  GroupMembership[]
  actorEntries LedgerEntry[]    @relation("actor")
  recipientEntries LedgerEntry[] @relation("recipient")
  @@map("users")
}

model GroupMembership {
  id        String   @id @default(cuid())
  userId    String
  groupId   String
  joinedAt  DateTime @default(now())

  user   User  @relation(fields: [userId], references: [id])
  group  Group @relation(fields: [groupId], references: [id])
  @@unique([userId, groupId])
  @@map("group_memberships")
}

model LedgerEntry {
  id             String    @id @default(cuid())
  idempotencyKey String    @unique
  type           EntryType
  amount         Int       // positive = credit, negative = debit
  groupId        String
  actorId        String
  recipientId    String?
  reason         String?
  sourceCommand  String?
  createdAt      DateTime  @default(now())

  group     Group  @relation(fields: [groupId], references: [id])
  actor     User   @relation("actor", fields: [actorId], references: [id])
  recipient User?  @relation("recipient", fields: [recipientId], references: [id])

  @@index([groupId, actorId, type])
  @@index([groupId, recipientId, type])
  @@index([groupId, createdAt])
  @@map("ledger_entries")
}

enum EntryType {
  allocation
  give
  praise
  expiry
  convert_out
  convert_in
  reversal
}
```

### Teams SDK v2 App Initialisation
```typescript
// Source: microsoft/teams-sdk README
// apps/bot/src/index.ts
import { App } from '@microsoft/teams.apps';

const app = new App();

app.on('message', async ({ activity, send }) => {
  const text = (activity.text ?? '').trim();

  if (text.startsWith('/give')) {
    // TODO Phase 2: dispatch to give handler
    await send('Give command coming in Phase 2!');
    return;
  }

  await send("I don't understand that. Try /help.");
});

(async () => {
  const port = parseInt(process.env.PORT ?? '3978');
  await app.start(port);
  console.log(`Briq bot running on port ${port}`);
})();
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Bot Framework SDK (`botbuilder`) | `@microsoft/teams.apps` v2 | Archived Dec 2025 | `botbuilder` receives no security patches; must use Teams SDK v2 |
| TeamsFx SDK (`@microsoft/teamsfx`) | `@microsoft/teams.apps` v2 | Deprecated Sep 2025 | Community-only support; new tooling ignores it |
| Multi-tenant Azure Bot registration | Single Tenant or User-Assigned Managed Identity | Deprecated Jul 31, 2025 | New multi-tenant bots cannot be created |
| TypeScript project references in monorepos | Internal packages pattern (no build step) | Turborepo recommendation 2025-2026 | Reduces configuration complexity; faster inner-loop |
| Vitest `vitest.workspace.ts` | `projects` option in root vitest config | Vitest 3.2 | `vitest.workspace` deprecated; use `projects` array |
| Prisma with Rust engine | Prisma 7 pure TypeScript engine | Prisma 7 (2025) | Safe for serverless/edge; no binary dependency |

**Deprecated/outdated:**
- `botbuilder` npm package: Archived December 2025 — do not import
- `@microsoft/teamsfx`: Deprecated September 2025 — community-only until Sept 2026
- `vitest.workspace.ts` file: Deprecated in Vitest 3.2 — use `projects` in root config
- TypeScript project references for internal packages: Not recommended by Turborepo 2026

---

## Open Questions

1. **Idempotency key generation strategy (Claude's discretion)**
   - What we know: Must be unique per user action, deterministic from Teams activity data, so retries produce the same key
   - What's unclear: Whether `activity.id` alone is sufficient (Teams guarantees uniqueness per message) or whether we need `${activity.id}:${actorId}:${type}` for safer namespacing
   - Recommendation: Use `activity.id` as the primary idempotency key for user-initiated commands. For system-generated entries (allocation, expiry), use `${groupId}:${type}:${date}` (e.g., `group_123:allocation:2026-04-01`).

2. **Prisma schema: single file vs split (Claude's discretion)**
   - What we know: Prisma 7 supports multi-file schemas via `prismaSchemaFolder` preview feature
   - What's unclear: Whether the feature is stable enough for production in Prisma 7.6
   - Recommendation: Use a single `schema.prisma` file for Phase 1. All models fit comfortably in one file at this scale. Split when the file exceeds ~300 lines.

3. **Bot startup: load all groups for scheduler at init**
   - What we know: `initScheduler()` must query all active groups on startup to register cron jobs
   - What's unclear: What happens if DB is unavailable at bot startup time
   - Recommendation: Retry DB connection with exponential backoff (max 5 attempts) before starting the scheduler. Fail fast with clear error log if DB is unavailable.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Bot server, all packages | ✓ | v25.7.0 | — (Note: v25 is odd/unstable release; Node 22 LTS recommended per CLAUDE.md — use `nvm use 22` or `.nvmrc`) |
| pnpm | Monorepo package manager | ✓ | 10.30.3 | — |
| npm | Package registry queries | ✓ | 11.10.1 | — |
| PostgreSQL | Primary database | NOT CHECKED | — | Must be provisioned (local Docker or managed service) |
| Azure Bot Service | Teams bot routing | NOT CHECKED | — | Required; cannot be substituted |
| Dev Tunnels / ngrok | Local bot testing | NOT CHECKED | — | Required for Teams to reach local bot; install via M365 Agents Toolkit |

**Missing dependencies with no fallback:**
- PostgreSQL: Must be running before `prisma migrate dev` can execute. Recommend `docker run -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16` for local development.
- Azure Bot Service: Teams routes all bot messages through Azure Bot Service. Registration required before bot can receive any messages from Teams.
- Dev Tunnels: Required for local bot testing. Install M365 Agents Toolkit VS Code extension or use `devtunnel` CLI.

**Node.js version note:** Node v25.7.0 is installed but is an odd (unstable) release. CLAUDE.md specifies Node 22 LTS. Add `.nvmrc` with `22` to the monorepo root and document this in the README.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 |
| Config file | `vitest.config.ts` (root) with `projects: ['packages/*', 'apps/*']` |
| Quick run command | `pnpm --filter @briqs/db test` |
| Full suite command | `turbo run test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FOUND-01 | No `botbuilder` or `@microsoft/teamsfx` imports exist | unit (import scan) | `pnpm --filter @briqs/bot test` | ❌ Wave 0 |
| FOUND-02 | Ledger entries are append-only (no UPDATE/DELETE paths in service layer) | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| FOUND-03 | Same idempotency key submitted twice → exactly one ledger entry | unit (with test DB) | `pnpm --filter @briqs/db test` | ❌ Wave 0 |
| FOUND-04 | Economy invariant: total in circulation = X × active users × days active | unit (with test DB) | `pnpm --filter @briqs/db test` | ❌ Wave 0 |
| ECON-01 | User receives X briqs on daily reset; X is per-group configurable | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| ECON-02 | Unused giveable briqs expire at end of day (expiry entry written) | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| ECON-03 | Received balance starts at zero; accumulates correctly | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| ECON-04 | Received balance unaffected by expiry | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| ECON-06 | Convert is supply-neutral (convert_out + convert_in = 0) | unit | `pnpm --filter @briqs/db test` | ❌ Wave 0 |
| ECON-07 | Daily reset cron fires; writes allocation + expiry entries | integration (test DB) | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| MGRP-01 | User can be member of groups across multiple orgs; balances isolated | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| MGRP-02 | Give in group A does not affect balance in group B | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |
| MGRP-03 | Organisation can have unlimited groups (no hard limit) | unit | `pnpm --filter @briqs/services test` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter @briqs/db test && pnpm --filter @briqs/services test`
- **Per wave merge:** `turbo run test`
- **Phase gate:** Full suite green (`turbo run test`) before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/db/src/__tests__/ledger.test.ts` — covers FOUND-02, FOUND-03, FOUND-04, ECON-06
- [ ] `packages/services/src/__tests__/economy.test.ts` — covers ECON-01, ECON-02, ECON-03, ECON-04, ECON-07, MGRP-01, MGRP-02, MGRP-03
- [ ] `apps/bot/src/__tests__/imports.test.ts` — covers FOUND-01 (assert no deprecated SDK imports)
- [ ] `packages/db/prisma/test.env` — test database URL configuration
- [ ] Root `vitest.config.ts` with `projects` array — framework config
- [ ] `packages/db/src/test-helpers.ts` — shared Prisma test client + reset utilities
- [ ] Framework install: `pnpm add -D vitest` in root + each package

---

## Project Constraints (from CLAUDE.md)

These directives have the same authority as locked decisions. The planner MUST NOT recommend approaches that contradict them.

| Directive | Impact on Phase 1 |
|-----------|-------------------|
| Use `@microsoft/teams.apps` v2 only — no `botbuilder`, no `@microsoft/teamsfx` | All bot code must import from `@microsoft/teams.apps` family only |
| TypeScript throughout | All packages use `.ts` files; strict mode recommended |
| Prisma 7 with `@prisma/adapter-pg` | PrismaClient init uses the pg adapter pattern, not legacy direct connection |
| Node.js 22 LTS | Add `.nvmrc`; warn that v25 is installed but non-LTS |
| pnpm workspaces + Turborepo | `pnpm-workspace.yaml` + `turbo.json`; no npm/yarn at package level |
| PostgreSQL 16+ | Docker or managed service; ACID transactions for all balance mutations |
| Single Tenant bot registration in Azure | Multi-tenant registration is deprecated (July 2025) |
| Bot on persistent compute (App Service or Railway), NOT Vercel | Teams requires <5s response; cold starts violate this |
| No leaderboards, streaks, rankings, or comparative features | Economy service must never expose aggregate per-user rankings |
| Privacy: no user can access another user's balance | Service layer must enforce; not just UI |
| No unsolicited nudges | Daily reset must NOT trigger any user notifications |

---

## Sources

### Primary (HIGH confidence)
- `npm view @microsoft/teams.apps version` — confirmed v2.0.6 published March 2026
- `npm view prisma version` — confirmed v7.6.0
- `npm view node-cron version` — confirmed v4.2.1
- `npm view vitest version` — confirmed v4.1.2
- `npm view turbo version` — confirmed v2.9.1
- [Prisma Transactions docs](https://www.prisma.io/docs/orm/prisma-client/queries/transactions) — interactive transaction pattern, P2002/P2034 error codes, idempotency design
- [Prisma Models docs](https://www.prisma.io/docs/orm/prisma-schema/data-model/models) — `@@unique`, `@@index`, `@map`, `@@map` syntax
- [microsoft/teams-sdk GitHub README](https://github.com/microsoft/teams-sdk) — `App` class pattern, `app.on('message')`, `app.start()`
- [Teams SDK Sending Messages](https://microsoft.github.io/teams-sdk/typescript/essentials/sending-messages/) — `send()` API in activity handlers
- [Turborepo structuring docs](https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository) — `apps/`, `packages/`, `pnpm-workspace.yaml`, internal packages pattern

### Secondary (MEDIUM confidence)
- [Turborepo TypeScript guide](https://turborepo.dev/docs/guides/tools/typescript) — project references NOT recommended; internal packages preferred (verified against official Turborepo docs)
- [node-cron timezone example](https://dev.to/evanloria4/node-cron-automation-in-nodejs-4949) — IANA timezone string pattern (verified: node-cron v4 accepts `timezone` option in schedule options)
- [Vitest 3.2 blog](https://vitest.dev/blog/vitest-3-2.html) — `vitest.workspace` deprecated; use `projects` in root config

### Tertiary (LOW confidence)
- WebSearch results for multi-timezone cron architecture — no official source found; pattern derived from node-cron docs + general cron best practices

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified against npm registry 2026-03-31
- Architecture: HIGH — patterns derived from official Prisma docs, Teams SDK official README, Turborepo official docs
- Pitfalls: MEDIUM-HIGH — Teams retry behaviour and P2002 handling verified; multi-timezone cron pattern is best-practice derived
- Test strategy: HIGH — Vitest + Prisma test DB pattern is standard

**Research date:** 2026-03-31
**Valid until:** 2026-04-30 (stable ecosystem; Teams SDK v2 is new but API surface for Phase 1 is minimal)
