---
phase: 04-web-application
plan: "03"
subsystem: web-app-wizard
tags: [wizard, admin, server-actions, graph-api, forms, unit-tests]
dependency_graph:
  requires: [04-01]
  provides: [admin-wizard-flow, group-creation, member-management, go-live]
  affects: [admin-settings]
tech_stack:
  added:
    - Microsoft Graph API integration (searchUsers, listChannels via fetch)
    - React Hook Form + Zod resolver for wizard step forms
  patterns:
    - Server actions with 'use server' directive for all mutations
    - Admin role verification before every mutation (verifyAdminAccess)
    - Draft group pattern (active=false until Go Live)
    - Type-ahead user search via debounced API route
key_files:
  created:
    - apps/web/app/admin/wizard/page.tsx
    - apps/web/app/admin/wizard/actions.ts
    - apps/web/lib/graph.ts
    - apps/web/app/api/users/search/route.ts
    - apps/web/app/api/channels/route.ts
    - apps/web/app/api/groups/[groupId]/summary/route.ts
    - apps/web/components/wizard/wizard-shell.tsx
    - apps/web/components/wizard/step-create-group.tsx
    - apps/web/components/wizard/step-add-users.tsx
    - apps/web/components/wizard/step-pick-channel.tsx
    - apps/web/components/wizard/step-configure-summary.tsx
    - apps/web/components/wizard/step-review.tsx
  modified:
    - apps/web/lib/auth.ts (added Graph API scopes to MicrosoftEntraID provider)
    - apps/web/tests/actions/createGroup.test.ts (replaced todo stubs with real assertions)
    - apps/web/tests/actions/addMember.test.ts (replaced todo stubs with real assertions)
    - apps/web/tests/actions/goLive.test.ts (replaced todo stubs with real assertions)
decisions:
  - "Draft group pattern: groups created with active=false, only set to active=true on goLive — ensures wizard can be abandoned without leaving orphan active groups"
  - "Graph access token from Auth.js account table: getGraphToken reads access_token from the Account record for the microsoft-entra-id provider — no separate token store needed"
  - "Graph API scopes added to auth.ts: User.Read.All and Channel.ReadBasic.All added to MicrosoftEntraID authorization.params.scope — required for user search and channel listing"
  - "review step fetches via /api/groups/[groupId]/summary: server component pattern avoided to keep review step as client component; dedicated API route provides data with admin verification"
metrics:
  duration_minutes: 9
  completed_date: "2026-04-01"
  tasks_completed: 2
  files_created: 13
  files_modified: 4
---

# Phase 04 Plan 03: Admin Setup Wizard Summary

**One-liner:** 5-step wizard (Create Group, Add Members, Select Channel, Configure Summary, Go Live) with server actions, Graph API user/channel search, draft group pattern, and 12 passing unit tests.

## What Was Built

### Task 1: Wizard shell, server actions, Graph API helpers, unit tests

**Graph API module** (`apps/web/lib/graph.ts`): `searchUsers`, `listChannels`, and `getGraphToken` functions using plain `fetch` against `https://graph.microsoft.com/v1.0/`. Token retrieved from the Auth.js `Account` table for the `microsoft-entra-id` provider.

**Auth.js scope update** (`apps/web/lib/auth.ts`): Added `User.Read.All Channel.ReadBasic.All offline_access` to the MicrosoftEntraID provider's authorization params so access tokens include Graph API permissions.

**API routes:**
- `GET /api/users/search?q={query}` — authenticated user search via Graph
- `GET /api/channels?teamId={id}` — authenticated channel listing via Graph
- `GET /api/groups/[groupId]/summary` — admin-only group data for review step

**Server actions** (`apps/web/app/admin/wizard/actions.ts`):
- `createGroup(formData)` — creates draft group (active=false), assigns creator as admin
- `addMembers(groupId, userIds[])` — verifies admin, upserts users, creates memberships in $transaction
- `setChannel(groupId, channelId)` — updates summaryChannelConversationId
- `configureSummary(groupId, data)` — updates summaryTime, minSummaryThreshold, customEmoji
- `goLive(groupId)` — sets active=true, redirects to /admin/settings

**WizardShell** (`apps/web/components/wizard/wizard-shell.tsx`): Client component with step indicator ("Step N of 5: {title}"), amber progress bar (inline style `#D97706` fill, `#E7E3DC` track), and step navigation state.

**Wizard page** (`apps/web/app/admin/wizard/page.tsx`): Server component with auth guard and draft group resume support.

**Unit tests** (12 tests, all passing):
- `createGroup.test.ts` (5 tests): draft group creation, admin membership, Zod name/allocation validation, unauthenticated rejection
- `addMember.test.ts` (4 tests): member role, non-admin rejection, user upsert, $transaction usage
- `goLive.test.ts` (3 tests): active=true, non-admin rejection, draft-group where clause

### Task 2: All 5 wizard step components

- **step-create-group.tsx**: React Hook Form + zodResolver, timezone select (24 IANA options), group name + dailyAllocation fields, calls `createGroup` on submit
- **step-add-users.tsx**: 300ms debounced search via `/api/users/search`, results dropdown, selected users table with remove, calls `addMembers` on Next
- **step-pick-channel.tsx**: Team ID text input, "Load Channels" button fetching `/api/channels`, radio list for channel selection, bot-not-in-channel warning message
- **step-configure-summary.tsx**: `summaryTime` (type="time"), `minSummaryThreshold` (number), `customEmoji` (optional), Zod validation
- **step-review.tsx**: Pre-launch checklist (7 items) with green checkmark (amber `CheckCircle`) for passing items, `AlertTriangle` for incomplete; Go Live button with spinner loading state; fetches group data from `/api/groups/[groupId]/summary`

## Deviations from Plan

### Auto-added Missing Functionality

**[Rule 3 - Blocking] Added /api/groups/[groupId]/summary API route**
- **Found during:** Task 2 — step-review.tsx needed group data to display checklist
- **Issue:** Plan didn't specify how the review step would fetch current group data for the checklist
- **Fix:** Created `apps/web/app/api/groups/[groupId]/summary/route.ts` with admin role verification
- **Files modified:** `apps/web/app/api/groups/[groupId]/summary/route.ts`
- **Commit:** f93fb4f

## Known Stubs

None. All data flows are wired:
- Review step fetches from `/api/groups/[groupId]/summary` (created in deviation fix)
- User search hits real `/api/users/search` (requires Graph token at runtime)
- Channel list fetches from `/api/channels` (requires valid teamId at runtime)
- All server actions write to real Prisma/PostgreSQL (requires DB at runtime)

## Self-Check

### Files exist
- apps/web/app/admin/wizard/actions.ts: FOUND
- apps/web/lib/graph.ts: FOUND
- apps/web/components/wizard/wizard-shell.tsx: FOUND
- apps/web/components/wizard/step-review.tsx: FOUND
- apps/web/tests/actions/createGroup.test.ts: FOUND

### Commits exist
- 57341f9: feat(04-03): wizard shell, server actions, Graph API helpers, unit tests
- f93fb4f: feat(04-03): build all 5 wizard step components

## Self-Check: PASSED
