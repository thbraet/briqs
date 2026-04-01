# Phase 4: Web Application - Research

**Researched:** 2026-04-01
**Domain:** Next.js 15 App Router, Auth.js v5 with Microsoft Entra ID, shadcn/ui, Prisma 7, role-based navigation, privacy enforcement
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Guided step-by-step wizard for first-time group setup: create group -> add users -> pick Teams channel -> configure summary timing -> set emoji -> review checklist. Progress bar shows current step.
- **D-02:** After wizard completes, admin lands on traditional settings pages for ongoing management. Wizard is first-time setup only.
- **D-03:** Pre-launch checklist is the final wizard step: review page showing all configured settings with green checkmarks. "Go Live" button activates the group (ADMN-09).
- **D-04:** Clean cards at top showing received balance and daily allocation per group. Below, a chronological history list. Minimal charts — warm and concise, not analytics-heavy.
- **D-05:** History shows all time with infinite scroll. No date range filter for v1.
- **D-06:** Two separate tabs for history: "Given" (who you gave to, when, reason) and "Received" (who gave to you, when, reason). Maps to DASH-03 and DASH-04.
- **D-07:** Group switcher at top (dropdown or tab bar) for users in multiple groups. Balance cards and history filter to selected group.
- **D-08:** Single app with role-based navigation. Admins see extra nav items (Group Settings, Members, Channel, Summary) alongside their personal dashboard. Non-admins see only dashboard items.
- **D-09:** Left sidebar navigation, collapsible on mobile. Standard admin dashboard pattern using shadcn/ui sidebar components.
- **D-10:** Root URL goes straight to Microsoft sign-in. No landing/marketing page.
- **D-11:** Group creator is the group's admin. Can transfer admin role later. No org-level admin hierarchy for v1.
- **D-12:** Unauthorized access attempts return 404 — don't confirm the resource exists.
- **D-13:** Identity linking via Azure AD Object ID. Auth.js returns the AAD object ID on sign-in; bot already stores this as User.id. Automatic match, no manual linking required.
- **D-14:** Non-members (people not in any briq group) can sign in but see a friendly empty state: "You're not in any briq groups yet."

### Claude's Discretion

- User-adding approach for the wizard (search by name, bulk import from Teams channel, or both — pick the most practical option given Graph API capabilities)
- Exact wizard step UI and progress bar design
- Sidebar nav item labels and icons
- Empty state illustrations and copy
- Settings page layout and field grouping
- Mobile responsive breakpoints
- Loading states and error handling UX
- Exact card design for balance display

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ADMN-01 | Admin can create and manage groups | Group creation API route + Prisma mutation; wizard flow covers creation path |
| ADMN-02 | Admin can add users to groups (via Teams account) | Microsoft Graph API `users` endpoint search; GroupMembership mutations; schema needs `role` field |
| ADMN-03 | Admin can select which Teams channel a group operates on | Graph API `teams/{id}/channels` listing; stored as `summaryChannelConversationId` on Group |
| ADMN-04 | Admin can set the daily summary delivery time | Settings form field; stored as `summaryTime` on Group (HH:mm format) |
| ADMN-05 | Admin can set the minimum briq threshold for daily summary posting | Settings form field; stored as `minSummaryThreshold` on Group |
| ADMN-06 | Admin can configure a custom briq emoji for their group | Settings form field; stored as `customEmoji` on Group |
| ADMN-07 | One store can serve multiple groups (infrastructure ready for v2 store) | Schema-only: no UI needed in v1; Group already has `orgId`; no implementation required |
| ADMN-08 | Admin setup completable in under 10 minutes | 5-step wizard with guided flow; each step is a single focused form |
| ADMN-09 | Admin receives a checklist confirmation before group goes live | Final wizard step: review page with `group.active = true` mutation on "Go Live" |
| DASH-01 | User can view own current received balance per group | `getReceivedBalance()` from `@briqs/services`; Server Component query per group membership |
| DASH-02 | User can view own remaining daily giveable allocation | `getGiveableBalance()` from `@briqs/services`; Server Component query per group membership |
| DASH-03 | User can view history of briqs given (to whom, when, reason) | LedgerEntry query: `actorId = user.id, type = 'give', amount < 0` ordered by createdAt desc |
| DASH-04 | User can view history of briqs received (from whom, when, reason) | LedgerEntry query: `recipientId = user.id, type in ['give', 'praise'], amount > 0` ordered by createdAt desc |
| DASH-05 | No user can ever see another user's balance, history, or statistics | Server-side auth guard on every API route: session userId must match requested userId; return 404 on mismatch (D-12) |
</phase_requirements>

---

## Summary

Phase 4 builds the Briq web application inside the existing monorepo at `apps/web/`. The directory exists but is empty (only `.gitkeep`). The entire Next.js 15 app must be scaffolded from scratch as the first task of this phase. The application has two surfaces: an admin setup wizard + settings pages, and a personal dashboard for all users.

The critical technical challenges are: (1) scaffolding Next.js 15 inside an existing Turborepo pnpm workspace without breaking the build pipeline; (2) configuring Auth.js v5 with MicrosoftEntraID to map to the existing `User.id = AAD Object ID` schema; (3) adding a `role` field to `GroupMembership` (schema migration required — this is the only pending schema change); (4) implementing server-side privacy enforcement so that API routes structurally cannot return another user's data (DASH-05).

The existing `@briqs/services` package exports `getGiveableBalance()`, `getReceivedBalance()`, and `getBalance()` which the web app imports directly via workspace reference. All LedgerEntry fields needed for history views (`actorId`, `recipientId`, `reason`, `createdAt`, `sourceCommand`, `type`) already exist in the schema. No new database tables are needed.

**Primary recommendation:** Scaffold the Next.js 15 app first (Wave 0), then implement auth + layout shell (Wave 1), then dashboard (Wave 2), then admin wizard + settings (Wave 3). Each wave is independently testable.

---

## Project Constraints (from CLAUDE.md)

- **Platform:** Microsoft Teams Bot Framework for chat integration (bot code is separate — this phase is web-only)
- **Privacy:** No user can access another user's balance, history, or statistics under any circumstances — enforce server-side with 404 on mismatch (not 403, per D-12)
- **No competition mechanics:** No leaderboards, streaks, rankings, or comparative nudges
- **No unsolicited nudges:** Platform never sends reminders to give
- **Technology stack is locked:** Next.js 15, React 19, Auth.js v5 with MicrosoftEntraID, `@auth/prisma-adapter` 1.x, shadcn/ui, Tailwind CSS 4.x, Prisma 7, PostgreSQL, Zod 3, React Hook Form 7
- **Monorepo:** pnpm workspaces, Turborepo 2.x — `apps/web` is the target directory
- **Prisma 7 pattern:** datasource URL in `prisma.config.ts`, not `schema.prisma`; use `@prisma/adapter-pg` with `Pool`
- **No TypeORM, no Drizzle, no Chakra/MUI** — Prisma + shadcn/ui + Tailwind only
- **Bot server on persistent compute** — web app is separate (Next.js can run on Vercel or same compute; no 5-second constraint applies to web)

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 15.5.14 (latest 15.x) | Web app framework | Mandated by CLAUDE.md; App Router for clean server/client split; ecosystem fit with Auth.js + Prisma |
| React | 19.2.4 (ships with Next.js 15) | UI rendering | Mandated by CLAUDE.md; ships with Next.js 15 |
| Auth.js (next-auth) | 4.24.13 (stable v4) | Authentication | **NOTE: See below — v5 beta vs v4 stable clarification** |
| `@auth/prisma-adapter` | 2.11.1 | Auth.js + Prisma session storage | Stores sessions in PostgreSQL |
| Prisma | 7.6.0 (already in repo) | Database ORM | Already in repo as `@briqs/db` workspace package |
| Tailwind CSS | 4.2.2 | Styling | Mandated by CLAUDE.md |
| shadcn/ui | latest (component registry) | UI components | Mandated by CLAUDE.md; installed via `npx shadcn@latest init` |

**Auth.js version clarification (HIGH confidence from npm registry):**

The npm registry shows `next-auth@latest` resolves to **4.24.13** (stable v4), not v5. Auth.js v5 (`next-auth@5.x`) is distributed as a beta/rc tag. CLAUDE.md says "Auth.js v5 (stable)" but the stable tag on npm is still v4. The App Router-native version is installable as `next-auth@beta` or by checking the Auth.js v5 docs for the exact install command.

**Recommendation:** Install `next-auth@beta` (which is Auth.js v5) as specified in CLAUDE.md. The `@auth/prisma-adapter` must be version-matched. Current `@auth/prisma-adapter@latest` is 2.11.1 — verify compatibility with next-auth@beta at install time.

Install command:
```bash
pnpm add next-auth@beta @auth/prisma-adapter
```

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Zod | 3.25.76 (latest 3.x) | Schema validation | Wizard form validation, API input validation |
| React Hook Form | 7.72.0 (latest 7.x) | Form management | Admin wizard forms, settings forms |
| `@hookform/resolvers` | 5.2.2 | Zod + RHF integration | Use `zodResolver` in every form |
| lucide-react | 1.7.0 | Icon library | Mandated by UI-SPEC |
| sonner | 2.0.7 | Toast notifications | Mandated by UI-SPEC for save confirmation / error feedback |
| `@microsoft/teams.api` | 2.0.6 (already in bot) | Graph API client | Wizard step 2 (user search) and step 3 (channel listing) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Auth.js v5 (next-auth@beta) | Auth.js v4 | v4 is "stable" on npm but is not App Router-native; CLAUDE.md mandates v5 |
| shadcn/ui | Radix UI directly | shadcn/ui wraps Radix with pre-styled components; faster to build; no runtime cost |
| Server Actions | tRPC / REST API | Server Actions are the Next.js 15 native pattern for form mutations; no boilerplate setup needed |

### Installation

Run inside `apps/web/` after scaffolding:
```bash
# Core dependencies
pnpm add next react react-dom next-auth@beta @auth/prisma-adapter

# UI
pnpm add tailwindcss lucide-react sonner

# Forms and validation
pnpm add zod react-hook-form @hookform/resolvers

# Workspace deps (already in repo)
# @briqs/db and @briqs/services added via pnpm-workspace.yaml pattern

# shadcn/ui (interactive installer — run inside apps/web)
npx shadcn@latest init

# shadcn components (from UI-SPEC component inventory)
npx shadcn@latest add sidebar avatar separator card badge tabs select skeleton progress button input label form switch table alert-dialog sonner tooltip sheet
```

**Version verification (confirmed from npm registry, 2026-04-01):**
- `next`: 16.2.2 is "latest" tag — however this is likely an error (Next.js 16 alpha); the stable 15.x is 15.5.14. Use `next@^15` to pin to v15.
- `react`: 19.2.4 latest
- `tailwindcss`: 4.2.2 latest
- `zod`: 3.25.76 latest
- `react-hook-form`: 7.72.0 latest
- `lucide-react`: 1.7.0 latest
- `sonner`: 2.0.7 latest

---

## Architecture Patterns

### Recommended Project Structure
```
apps/web/
├── app/
│   ├── layout.tsx              # Root layout — session provider wrapper
│   ├── page.tsx                # Root: redirect to /dashboard or /sign-in
│   ├── sign-in/
│   │   └── page.tsx            # Sign-in page (unauthenticated entry point, D-10)
│   ├── dashboard/
│   │   ├── layout.tsx          # Dashboard shell with sidebar (authenticated)
│   │   ├── page.tsx            # Overview: balance cards + group switcher
│   │   ├── given/
│   │   │   └── page.tsx        # Given history tab (DASH-03)
│   │   └── received/
│   │       └── page.tsx        # Received history tab (DASH-04)
│   ├── admin/
│   │   ├── wizard/
│   │   │   └── page.tsx        # 5-step wizard (ADMN-01 through ADMN-09)
│   │   └── settings/
│   │       └── page.tsx        # Settings pages post-wizard (D-02)
│   └── api/
│       ├── auth/
│       │   └── [...nextauth]/
│       │       └── route.ts    # Auth.js v5 route handler
│       ├── groups/
│       │   └── route.ts        # POST: create group
│       ├── groups/[groupId]/
│       │   ├── route.ts        # GET/PATCH: group settings
│       │   └── members/
│       │       └── route.ts    # GET/POST/DELETE: member management
│       └── users/
│           └── search/
│               └── route.ts    # Graph API user search (wizard step 2)
├── components/
│   ├── ui/                     # shadcn/ui copied components (auto-generated)
│   ├── sidebar-nav.tsx         # Role-aware sidebar component
│   ├── balance-cards.tsx       # DASH-01 / DASH-02 balance display
│   ├── history-list.tsx        # DASH-03 / DASH-04 infinite-scroll list
│   ├── group-switcher.tsx      # D-07 multi-group dropdown
│   └── wizard/
│       ├── wizard-shell.tsx    # Progress bar + step container
│       ├── step-create-group.tsx
│       ├── step-add-users.tsx
│       ├── step-pick-channel.tsx
│       ├── step-configure-summary.tsx
│       └── step-review.tsx     # Final checklist + Go Live
├── lib/
│   ├── auth.ts                 # Auth.js config (MicrosoftEntraID provider)
│   ├── prisma.ts               # Re-export @briqs/db prisma client
│   └── graph.ts                # Microsoft Graph API helpers (user search, channels)
├── package.json
├── next.config.ts
└── tsconfig.json
```

### Pattern 1: Auth.js v5 with MicrosoftEntraID — AAD Object ID as User.id

The existing schema uses `User.id = AAD Object ID`. Auth.js v5 MicrosoftEntraID provider returns the `sub` claim which IS the AAD object ID. The `@auth/prisma-adapter` must be configured to use this as the user's primary key.

```typescript
// apps/web/lib/auth.ts
import NextAuth from 'next-auth';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@briqs/db';

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AZURE_AD_CLIENT_ID!,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      tenantId: process.env.AZURE_AD_TENANT_ID!,
    }),
  ],
  callbacks: {
    session({ session, user }) {
      // Expose AAD object ID as session.user.id
      session.user.id = user.id;
      return session;
    },
  },
});
```

**Critical:** The `@auth/prisma-adapter` creates an `Account` table and `Session` table. These are not in the current schema — a Prisma migration is required to add them. Auth.js v5 with Prisma adapter requires specific model shapes for `Account`, `Session`, `User`, and `VerificationToken`. The existing `User` model must be extended to be compatible.

**Source:** Auth.js v5 official docs + `@auth/prisma-adapter` documentation

### Pattern 2: Server-Side Privacy Guard (DASH-05)

Every API route and Server Component that accesses user data must validate that the authenticated user's ID matches the requested resource's owner. Return 404 (not 403) on mismatch per D-12.

```typescript
// apps/web/app/api/users/[userId]/balance/route.ts
import { auth } from '@/lib/auth';
import { notFound } from 'next/navigation';

export async function GET(
  request: Request,
  { params }: { params: { userId: string } }
) {
  const session = await auth();
  if (!session?.user?.id) return notFound();

  // Privacy guard: authenticated user can only access their own data
  if (session.user.id !== params.userId) {
    return notFound(); // D-12: 404 not 403 — don't confirm resource exists
  }

  // ... proceed with data access
}
```

For Server Components, the same pattern applies using `auth()` from the auth module.

### Pattern 3: Server Actions for Mutations

Use Next.js Server Actions for wizard mutations and settings saves. Avoids separate API routes for form submissions, keeps mutation logic in the server, and integrates naturally with React Hook Form via `action` prop.

```typescript
// apps/web/app/admin/wizard/actions.ts
'use server';
import { auth } from '@/lib/auth';
import { prisma } from '@briqs/db';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';

const CreateGroupSchema = z.object({
  name: z.string().min(1).max(100),
  timezone: z.string(),
  dailyAllocation: z.number().int().min(1).max(100),
});

export async function createGroup(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Unauthenticated');

  const validated = CreateGroupSchema.parse({
    name: formData.get('name'),
    timezone: formData.get('timezone'),
    dailyAllocation: Number(formData.get('dailyAllocation')),
  });

  const group = await prisma.group.create({
    data: {
      ...validated,
      active: false, // Not active until Go Live
      org: { connect: { tenantId: session.user.tenantId! } },
    },
  });

  // Creator becomes the admin
  await prisma.groupMembership.create({
    data: {
      userId: session.user.id,
      groupId: group.id,
      role: 'admin',
    },
  });

  revalidatePath('/admin/wizard');
  return { groupId: group.id };
}
```

### Pattern 4: Importing @briqs/services from Web App

The web app imports balance functions directly from the existing `@briqs/services` workspace package. No API round-trip needed for Server Components.

```typescript
// apps/web/app/dashboard/page.tsx
import { getBalance } from '@briqs/services';
import { auth } from '@/lib/auth';
import { prisma } from '@briqs/db';

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  const memberships = await prisma.groupMembership.findMany({
    where: { userId: session.user.id },
    include: { group: true },
  });

  const balances = await Promise.all(
    memberships.map(m => getBalance(session.user.id, m.groupId))
  );

  return <BalanceCards memberships={memberships} balances={balances} />;
}
```

### Pattern 5: Next.js App in Turborepo Monorepo

The `apps/web` package needs its own `package.json`, `tsconfig.json`, and `next.config.ts`. The turbo.json `tasks.build` already handles `"dependsOn": ["^build"]` which ensures `@briqs/db` and `@briqs/services` build before the web app.

Key monorepo considerations:
- Web app's `tsconfig.json` must reference the root `tsconfig.json` (or the packages' tsconfigs) via `paths` or `references`
- Prisma client is generated in `packages/db/src/generated/client` — web app imports via `@briqs/db` workspace package
- Do NOT generate a separate Prisma client in `apps/web`

### Anti-Patterns to Avoid

- **Calling `getServerSession()` (Auth.js v4 pattern):** In Auth.js v5, use `auth()` from your auth module, not `getServerSession`. The v4 pattern is incompatible with App Router.
- **Importing Prisma directly in web app:** Always import via `@briqs/db` workspace package. This ensures one shared Prisma client, consistent connection pooling, and type safety.
- **Using `useSession()` in Server Components:** `useSession` is Client Component only. Use `auth()` in Server Components.
- **Returning 403 for unauthorized data access:** Decision D-12 mandates 404 to avoid confirming resource existence.
- **Storing wizard state in URL only:** Multi-step wizard state (partially completed groups) should be stored in the database as a draft group (active=false) so the wizard can resume. URL query params for current step are fine for navigation.
- **Running `npx shadcn@latest init` without specifying the `apps/web` directory:** Must run from inside `apps/web/` or pass `--cwd apps/web` to avoid polluting root.
- **Using `next.config.js` (CommonJS):** Use `next.config.ts` (TypeScript) per CLAUDE.md patterns.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Authentication + session management | Custom JWT/cookie system | Auth.js v5 with `@auth/prisma-adapter` | Session security, CSRF protection, token refresh, provider integration — all handled |
| Microsoft Entra ID OAuth flow | Manual OAuth 2.0 with PKCE | Auth.js `MicrosoftEntraID` provider | Handles token exchange, tenant isolation, claims mapping |
| Form validation with error display | Custom validation logic | React Hook Form + Zod + `zodResolver` | Field-level errors, dirty state, submit handling |
| Graph API user search | Raw `fetch` to Graph endpoints | `@microsoft/teams.api` (already in repo) | Already configured for the correct scopes; handles auth token injection |
| Infinite scroll | Manual IntersectionObserver setup | React `useIntersectionObserver` + cursor pagination | Standard pattern; builds on existing Prisma cursor pagination |
| Toast notifications | Custom toast state | Sonner (specified in UI-SPEC) | Pre-styled, accessible, integrates with App Router |
| Accessible modal dialogs | Custom modal with focus trap | shadcn/ui `AlertDialog` (Radix UI) | Radix handles focus trap, screen reader announcements, escape key |

**Key insight:** The most dangerous hand-roll in this phase is authentication. Any custom session management in Next.js App Router will have subtle security flaws (CSRF, timing attacks, improper invalidation). Auth.js handles all of this.

---

## Schema Migration Required

The CONTEXT.md notes: "GroupMembership model needs a `role` field (or equivalent) to distinguish admin from member — currently missing from schema."

This is the only schema change needed for Phase 4.

**Required migration:**

```prisma
// Add to GroupMembership model in packages/db/prisma/schema.prisma
model GroupMembership {
  // ... existing fields ...
  role  MemberRole  @default(member)
}

enum MemberRole {
  admin
  member
}
```

**Migration command:**
```bash
cd packages/db && npx prisma migrate dev --name add-group-membership-role
```

Auth.js v5 with `@auth/prisma-adapter` also requires `Account`, `Session`, and `VerificationToken` models. These are standard models defined in the Auth.js Prisma adapter docs. They must be added to `schema.prisma` in `packages/db`.

**Required Auth.js models to add:**
```prisma
model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
  @@map("accounts")
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("sessions")
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
  @@map("verification_tokens")
}
```

Plus add `accounts` and `sessions` relations on the `User` model.

**Source:** Auth.js Prisma adapter documentation (https://authjs.dev/getting-started/adapters/prisma)

---

## Common Pitfalls

### Pitfall 1: Auth.js v5 "stable" vs beta npm tag

**What goes wrong:** Developer runs `pnpm add next-auth` and gets v4.24.13 (the stable tag). The App Router-native v5 API (`auth()`, `handlers`, etc.) does not exist in v4. Build errors or wrong session patterns result.

**Why it happens:** Auth.js v5 is distributed under the `beta` npm tag, not `latest`.

**How to avoid:** Always install `next-auth@beta` explicitly. Confirm the installed version is 5.x before writing any auth code.

**Warning signs:** If `next-auth` exports a default `NextAuth` function that takes `(req, res)` parameters (v4 pattern), you have the wrong version.

### Pitfall 2: AAD Object ID vs Internal User ID Mismatch

**What goes wrong:** Auth.js v5 with Prisma adapter auto-generates a `User.id` (cuid) instead of using the AAD object ID. The bot stores `User.id = AAD object ID`. The web app creates a separate user record with a different ID. The same person has two User records.

**Why it happens:** The Prisma adapter's `createUser` method generates a new id by default. The AAD object ID comes in as `profile.sub` (or `profile.oid` for Entra ID).

**How to avoid:** Override the `createUser` in the Prisma adapter or configure the provider to expose `profile.oid`. The Auth.js `MicrosoftEntraID` provider maps `oid` to `id` in the user profile. Verify with a `profile()` callback that `profile.sub` equals the AAD object ID, then ensure the Prisma adapter uses this as the primary key.

Alternatively: the Prisma adapter accepts a `profile` override:
```typescript
MicrosoftEntraID({
  clientId: process.env.AZURE_AD_CLIENT_ID!,
  clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
  tenantId: process.env.AZURE_AD_TENANT_ID!,
  profile(profile) {
    return {
      id: profile.oid,  // AAD Object ID = User.id in our schema
      name: profile.name,
      email: profile.email,
    };
  },
}),
```

**Warning signs:** Two users in the database for the same email address, or balance queries returning empty results despite bot transactions existing.

### Pitfall 3: Next.js 15 App Router + Turborepo Build Order

**What goes wrong:** `turbo build` in the web app fails because `@briqs/db` or `@briqs/services` hasn't built yet. TypeScript path aliases don't resolve.

**Why it happens:** Turborepo correctly handles this via `"dependsOn": ["^build"]`, but only if the web app's `package.json` lists `@briqs/db` and `@briqs/services` as workspace dependencies.

**How to avoid:** Add workspace dependencies to `apps/web/package.json`:
```json
{
  "dependencies": {
    "@briqs/db": "workspace:*",
    "@briqs/services": "workspace:*"
  }
}
```

**Warning signs:** `Cannot find module '@briqs/db'` errors during `turbo build`.

### Pitfall 4: Prisma 7 Client Import Path

**What goes wrong:** Web app imports `import { PrismaClient } from '@prisma/client'` directly. In this repo, Prisma 7 generates the client at `packages/db/src/generated/client`. Direct imports of `@prisma/client` will fail or import an incompatible version.

**Why it happens:** Prisma 7 changed the client generation path. The repo pattern is to export everything through `@briqs/db`.

**How to avoid:** Always import from `@briqs/db`:
```typescript
import { prisma } from '@briqs/db';
```

Never import from `@prisma/client` directly in `apps/web`.

### Pitfall 5: Tailwind CSS 4 + shadcn/ui Configuration

**What goes wrong:** Running `npx shadcn@latest init` generates a `tailwind.config.ts` file. Tailwind CSS 4 removes the config file requirement and uses CSS-based configuration instead. The shadcn init may generate v3-style config that conflicts with v4.

**Why it happens:** shadcn/ui is updating to Tailwind v4 but tooling may still generate v3 patterns depending on installed version.

**How to avoid:** Run `npx shadcn@latest init` (not a pinned older version) — the latest shadcn CLI supports Tailwind v4. After init, verify the generated config matches the UI-SPEC design tokens. Apply the exact color tokens from `04-UI-SPEC.md` to the Tailwind CSS 4 `@theme` block in `globals.css`.

**Warning signs:** Config file references `tailwind.config.ts` which should not be required in Tailwind v4.

### Pitfall 6: Microsoft Graph API Permissions for User Search

**What goes wrong:** Wizard Step 2 (add users) calls Graph API to search users in the tenant. The app registration lacks `User.Read.All` permission (or requires admin consent). Search returns empty results or 403.

**Why it happens:** `User.ReadBasic.All` allows reading basic user info but may not support full-text search. `User.Read.All` requires admin consent in most enterprise tenants.

**How to avoid:** Use `User.ReadBasic.All` as the minimum permission (allows `displayName`, `mail`, `id`). Use the `$search` query parameter on `/v1.0/users?$search="displayName:{query}"` with `ConsistencyLevel: eventual` header. Document in setup instructions that the tenant admin must consent.

**Warning signs:** Empty search results or 403 errors in wizard step 2 despite correct client credentials.

### Pitfall 7: Infinite Scroll Server Component / Client Component Boundary

**What goes wrong:** History pages (`/dashboard/given`, `/dashboard/received`) are implemented as pure Server Components. Infinite scroll requires client-side state (current cursor, loading state). Attempting to mix Server Component data fetching with client-side pagination causes architecture confusion.

**Why it happens:** Infinite scroll inherently requires client interaction after the initial page load.

**How to avoid:** Use a hybrid pattern: initial render is a Server Component that passes the first page of results and an initial cursor to a Client Component. The Client Component handles subsequent fetches via a Route Handler or Server Action.

```
Server Component (page.tsx) → fetches page 1 → passes to HistoryList (Client Component)
HistoryList (Client Component) → manages cursor state → fetches subsequent pages via fetch('/api/history?cursor=...')
```

---

## Code Examples

### Auth.js v5 Route Handler
```typescript
// apps/web/app/api/auth/[...nextauth]/route.ts
import { handlers } from '@/lib/auth';
export const { GET, POST } = handlers;
```

### Protecting a Server Component
```typescript
// apps/web/app/dashboard/page.tsx
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect('/sign-in');
  // session.user.id is the AAD Object ID — matches User.id in database
}
```

### LedgerEntry Query for Given History (DASH-03)
```typescript
// Fetch briqs given by the authenticated user in a specific group
const givenHistory = await prisma.ledgerEntry.findMany({
  where: {
    actorId: session.user.id,
    groupId: selectedGroupId,
    type: 'give',
    amount: { lt: 0 }, // Debit entries only (actor perspective)
  },
  include: {
    recipient: { select: { id: true, displayName: true } },
  },
  orderBy: { createdAt: 'desc' },
  take: 50,
  cursor: cursor ? { id: cursor } : undefined,
  skip: cursor ? 1 : 0,
});
```

### LedgerEntry Query for Received History (DASH-04)
```typescript
// Fetch briqs received by the authenticated user in a specific group
const receivedHistory = await prisma.ledgerEntry.findMany({
  where: {
    recipientId: session.user.id,
    groupId: selectedGroupId,
    type: { in: ['give', 'praise'] },
    amount: { gt: 0 }, // Credit entries only (recipient perspective)
  },
  include: {
    actor: { select: { id: true, displayName: true } },
  },
  orderBy: { createdAt: 'desc' },
  take: 50,
  cursor: cursor ? { id: cursor } : undefined,
  skip: cursor ? 1 : 0,
});
```

### Role-Based Navigation (D-08)
```typescript
// apps/web/components/sidebar-nav.tsx
import { auth } from '@/lib/auth';
import { prisma } from '@briqs/db';

export async function SidebarNav({ groupId }: { groupId?: string }) {
  const session = await auth();
  const isAdmin = groupId ? await prisma.groupMembership.findFirst({
    where: { userId: session!.user.id, groupId, role: 'admin' },
  }) : false;

  return (
    <nav>
      {/* Dashboard items — always visible */}
      {/* Admin items — conditional */}
      {isAdmin && <AdminNavItems />}
    </nav>
  );
}
```

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js 22 | Next.js 15 runtime | ✓ | v25.7.0 | — |
| pnpm | Package management | ✓ | 10.30.3 | — |
| PostgreSQL | Database | Unknown | — | Must be running (already required by Phases 1-3) |
| `@briqs/db` | Prisma client | ✓ | workspace:* | — |
| `@briqs/services` | Balance functions | ✓ | workspace:* | — |
| Azure App Registration | Entra ID OAuth | Likely exists | — | Must be created before auth works |
| Microsoft Graph API access | User search (wizard step 2) | Likely exists | — | Fallback: manual email input if Graph unavailable |

**Missing dependencies with no fallback:**
- Azure App Registration with `User.ReadBasic.All` permission — must exist before the app can authenticate users. Planner should include env var setup task.
- `DATABASE_URL` environment variable in `apps/web/.env` — required for Prisma client connection.

**Missing dependencies with fallback:**
- Microsoft Graph user search — if `User.ReadBasic.All` consent is not granted, wizard step 2 can fall back to manual email entry (add user by email address only).

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 (already in repo devDependencies) |
| Config file | `apps/web/vitest.config.ts` — Wave 0 gap |
| Quick run command | `pnpm --filter @briqs/web test` |
| Full suite command | `turbo run test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ADMN-01 | createGroup server action creates group with admin membership | unit | `pnpm --filter @briqs/web test -- tests/actions/createGroup.test.ts` | ❌ Wave 0 |
| ADMN-02 | addMember server action adds user to group | unit | `pnpm --filter @briqs/web test -- tests/actions/addMember.test.ts` | ❌ Wave 0 |
| ADMN-09 | goLive server action sets group.active = true | unit | `pnpm --filter @briqs/web test -- tests/actions/goLive.test.ts` | ❌ Wave 0 |
| DASH-01/02 | getBalance returns correct numbers per group | unit | (covered by `@briqs/services` tests — already passing) | ✅ existing |
| DASH-03 | given history query returns only actor's debit entries | unit | `pnpm --filter @briqs/web test -- tests/queries/givenHistory.test.ts` | ❌ Wave 0 |
| DASH-04 | received history query returns only recipient's credit entries | unit | `pnpm --filter @briqs/web test -- tests/queries/receivedHistory.test.ts` | ❌ Wave 0 |
| DASH-05 | privacy guard returns 404 when session user ≠ requested user | unit | `pnpm --filter @briqs/web test -- tests/api/privacyGuard.test.ts` | ❌ Wave 0 |

**Notes:**
- ADMN-03 through ADMN-07 involve Graph API calls (channel listing, settings persistence) — test with mocked Graph API responses
- ADMN-08 (under 10 minutes) is a UX goal, not programmatically testable
- Auth integration tests (sign-in flow) are manual-only — require live Azure App Registration

### Sampling Rate
- **Per task commit:** `pnpm --filter @briqs/web test`
- **Per wave merge:** `turbo run test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/web/vitest.config.ts` — vitest configuration for Next.js app
- [ ] `apps/web/tests/` — test directory
- [ ] `apps/web/package.json` — needs `"test": "vitest run"` script and `@briqs/web` name
- [ ] Next.js scaffold — `apps/web` is currently empty

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `getServerSession()` (Auth.js v4) | `auth()` from auth module (Auth.js v5) | Auth.js v5 (2024) | Different import pattern; v4 imports incompatible with App Router |
| `pages/api/auth/[...nextauth].ts` (v4 Pages Router) | `app/api/auth/[...nextauth]/route.ts` (v5 App Router) | Next.js App Router | File location and export pattern different |
| `tailwind.config.ts` (Tailwind v3) | CSS `@theme` block in `globals.css` (Tailwind v4) | Tailwind v4 (2025) | No JS config file needed; tokens declared in CSS |
| `next.config.js` | `next.config.ts` (TypeScript) | Next.js 15 | TypeScript config is now preferred |

**Deprecated/outdated:**
- `getServerSideProps` / `getStaticProps`: App Router uses Server Components directly — no data fetching functions
- `pages/` directory: This app uses App Router exclusively (`app/` directory)
- `next-auth@4` patterns (getServerSession, SessionProvider as top-level): Use Auth.js v5 API

---

## Open Questions

1. **Auth.js v5 Prisma adapter: `User.id` override mechanism**
   - What we know: The existing `User.id` = AAD Object ID; Auth.js Prisma adapter generates cuid by default
   - What's unclear: Exact mechanism to override the id generation in `@auth/prisma-adapter` v2.x with next-auth@beta — whether `profile()` callback is sufficient or requires adapter customization
   - Recommendation: Implement and test early in Wave 1; if profile override doesn't work, the adapter has a `createUser` override pattern; this is the highest-risk item in the phase

2. **Graph API permission scope for user search in wizard**
   - What we know: `User.ReadBasic.All` allows basic search; wizard step 2 needs to find users by name
   - What's unclear: Whether the existing Azure App Registration (used by bot) has this scope; whether the tenant admin has pre-consented
   - Recommendation: Implement a fallback to email-only input; document the Graph permission requirement; implement search optimistically and gracefully degrade

3. **`@auth/prisma-adapter` v2.x compatibility with Prisma 7**
   - What we know: `@auth/prisma-adapter@latest` = 2.11.1; Prisma 7 changed client generation path
   - What's unclear: Whether the adapter's Prisma calls use the new `@prisma/adapter-pg` pattern or still use the old direct client
   - Recommendation: Install and verify at start of Wave 1; check adapter source if import errors occur

---

## Sources

### Primary (HIGH confidence)
- CLAUDE.md §Technology Stack — Mandated stack, version recommendations, What NOT to Use
- `packages/db/prisma/schema.prisma` — Verified existing schema; confirmed fields available for DASH-03/04 queries
- `packages/services/src/economy.ts` — Confirmed `getGiveableBalance()`, `getReceivedBalance()`, `getBalance()` signatures
- npm registry (verified 2026-04-01) — next@16.2.2 (latest tag, use `^15` to pin v15), react@19.2.4, tailwindcss@4.2.2, next-auth@4.24.13 (stable), zod@3.25.76, react-hook-form@7.72.0
- `04-UI-SPEC.md` — Component inventory, design tokens, page inventory, accessibility requirements
- `04-CONTEXT.md` — All locked decisions D-01 through D-14

### Secondary (MEDIUM confidence)
- Auth.js v5 docs (https://authjs.dev/getting-started/adapters/prisma) — Prisma adapter model shapes; `profile()` override for id mapping
- Next.js 15 App Router docs — Server Actions, Server Components, `auth()` in App Router

### Tertiary (LOW confidence)
- `@auth/prisma-adapter` v2 + Prisma 7 compatibility — not directly verified; based on package version numbers and CLAUDE.md claim of compatibility; flag for validation at install time

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified from npm registry; CLAUDE.md provides authoritative lock
- Architecture: HIGH — patterns derived from existing codebase conventions + official Next.js/Auth.js docs
- Schema migration: HIGH — gap identified in CONTEXT.md and confirmed by reading `schema.prisma` directly
- Auth.js v5 id mapping: MEDIUM — mechanism clear in principle; exact implementation in `@auth/prisma-adapter` v2 needs verification at implementation time
- Graph API permissions: MEDIUM — standard scope known; tenant configuration unknown

**Research date:** 2026-04-01
**Valid until:** 2026-05-01 (stable stack; Auth.js beta may update sooner)
