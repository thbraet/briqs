# Phase 4: Web Application - Context

**Gathered:** 2026-04-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Admin panel and personal stats dashboard with Entra ID SSO. Admins can configure and launch a group in under 10 minutes via a guided wizard, then manage ongoing settings. Users can view their own appreciation history and balance per group. Server-side privacy enforcement makes it technically impossible to access another user's data. The same Microsoft identity used in Teams is the same identity on the dashboard.

</domain>

<decisions>
## Implementation Decisions

### Admin Setup Flow
- **D-01:** Guided step-by-step wizard for first-time group setup: create group -> add users -> pick Teams channel -> configure summary timing -> set emoji -> review checklist. Progress bar shows current step.
- **D-02:** After wizard completes, admin lands on traditional settings pages for ongoing management. Wizard is first-time setup only.
- **D-03:** Pre-launch checklist is the final wizard step: review page showing all configured settings with green checkmarks. "Go Live" button activates the group (ADMN-09).

### Dashboard Content & Style
- **D-04:** Clean cards at top showing received balance and daily allocation per group. Below, a chronological history list. Minimal charts — warm and concise, not analytics-heavy.
- **D-05:** History shows all time with infinite scroll. No date range filter for v1.
- **D-06:** Two separate tabs for history: "Given" (who you gave to, when, reason) and "Received" (who gave to you, when, reason). Maps to DASH-03 and DASH-04.
- **D-07:** Group switcher at top (dropdown or tab bar) for users in multiple groups. Balance cards and history filter to selected group.

### Navigation & Role Separation
- **D-08:** Single app with role-based navigation. Admins see extra nav items (Group Settings, Members, Channel, Summary) alongside their personal dashboard. Non-admins see only dashboard items.
- **D-09:** Left sidebar navigation, collapsible on mobile. Standard admin dashboard pattern using shadcn/ui sidebar components.
- **D-10:** Root URL goes straight to Microsoft sign-in. No landing/marketing page — users come from Teams and already know what Briq is.

### Identity & Access Model
- **D-11:** Group creator is the group's admin. Can transfer admin role later. No org-level admin hierarchy for v1.
- **D-12:** Unauthorized access attempts return 404 — don't confirm the resource exists. Prevents information leakage (DASH-05).
- **D-13:** Identity linking via Azure AD Object ID. Auth.js returns the AAD object ID on sign-in; bot already stores this as User.id. Automatic match, no manual linking required.
- **D-14:** Non-members (people not in any briq group) can sign in but see a friendly empty state: "You're not in any briq groups yet." This also allows new admins to create their first group.

### Claude's Discretion
- User-adding approach for the wizard (search by name, bulk import from Teams channel, or both — pick the most practical option given Graph API capabilities)
- Exact wizard step UI and progress bar design
- Sidebar nav item labels and icons
- Empty state illustrations and copy
- Settings page layout and field grouping
- Mobile responsive breakpoints
- Loading states and error handling UX
- Exact card design for balance display

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` — Admin Panel requirements (ADMN-01 through ADMN-09), Personal Dashboard requirements (DASH-01 through DASH-05)

### Project Context
- `.planning/PROJECT.md` — Core values, constraints (privacy, no competition mechanics, no unsolicited nudges), key decisions
- `.planning/ROADMAP.md` §Phase 4 — Success criteria, dependency on Phase 3

### Prior Phase Decisions
- `.planning/phases/01-foundation/01-CONTEXT.md` — Bot identity (D-11: named "Briq"), tone (D-12: warm and concise), economy decisions (per-group timezone, configurable daily allocation)
- `.planning/phases/02-core-bot-commands/02-CONTEXT.md` — Response format decisions, multi-group selection UX (D-06: stacked list with per-group balance)
- `.planning/phases/03-public-appreciation/03-CONTEXT.md` — Praise card format, community summary decisions (D-15: configurable delivery time, D-18: any emoji reaction counts)

### Technology Stack
- `CLAUDE.md` §Technology Stack — Next.js 15, React 19, Auth.js v5 with MicrosoftEntraID provider, `@auth/prisma-adapter`, shadcn/ui, Tailwind CSS 4, Prisma 7, PostgreSQL, Recharts (if charts needed later), Zod, React Hook Form

### Existing Data Model
- `packages/db/prisma/schema.prisma` — Full schema: Organisation, Group (with customEmoji, summaryTime, minSummaryThreshold, praiseWindowMinutes, dailyAllocation), User, GroupMembership, LedgerEntry, PraiseMessage, PraiseReaction, SummaryLog, UserConversation
- `packages/services/src/economy.ts` — `getGiveableBalance()`, `getReceivedBalance()`, `getBalance()` — reusable for dashboard balance cards
- `packages/services/src/ledger.ts` — `recordGive()`, `recordConversion()` — ledger operations (read-only access from web app)
- `packages/services/src/types.ts` — Shared TypeScript types

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `getGiveableBalance()` / `getReceivedBalance()` / `getBalance()` in `packages/services/src/economy.ts` — Direct reuse for dashboard balance cards (DASH-01, DASH-02)
- `packages/db/prisma/schema.prisma` — Complete data model already supports all Phase 4 queries. Group model has all admin-configurable fields (customEmoji, summaryTime, minSummaryThreshold, summaryChannelConversationId, praiseWindowMinutes, dailyAllocation, timezone).
- `packages/services/src/types.ts` — Shared types for balance results, give data, etc.

### Established Patterns
- Monorepo with pnpm workspaces: `apps/web` (empty, ready for Next.js scaffold), `packages/services`, `packages/db`
- Prisma 7 with `@prisma/adapter-pg` — web app shares the same Prisma client via `@briqs/db` workspace package
- User.id is the Azure AD Object ID (not auto-generated) — direct match with Auth.js Entra ID provider output
- LedgerEntry has `actorId`, `recipientId`, `reason`, `createdAt`, `sourceCommand`, `type` — all fields needed for history views
- GroupMembership tracks user-group relationships — basis for group switcher and admin role detection

### Integration Points
- `apps/web/` — Empty directory with `.gitkeep`. Next.js 15 app to be scaffolded here.
- `@briqs/db` package — Web app imports Prisma client from this workspace package (same database as bot)
- `@briqs/services` package — Web app can import balance query functions directly
- Auth.js v5 with `@auth/prisma-adapter` — Stores sessions in PostgreSQL via Prisma. MicrosoftEntraID provider maps to existing User model.
- GroupMembership model needs a `role` field (or equivalent) to distinguish admin from member — currently missing from schema.

</code_context>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-web-application*
*Context gathered: 2026-04-01*
