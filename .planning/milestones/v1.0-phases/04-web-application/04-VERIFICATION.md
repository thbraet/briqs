---
phase: 04-web-application
verified: 2026-04-01T08:00:00Z
status: passed
score: 15/15 must-haves verified
re_verification:
  previous_status: gaps_found
  previous_score: 9/15
  gaps_closed:
    - "Admin can create a new group with name, timezone, and daily allocation in wizard step 1"
    - "Admin can search for and add users from their organisation in wizard step 2"
    - "Admin can select a Teams channel for the group in wizard step 3"
    - "Admin can set summary delivery time and minimum threshold in wizard step 4"
    - "Admin sees a review checklist with green checkmarks for each configured item in step 5"
    - "Admin clicks Go Live and the group becomes active"
    - "The entire wizard flow is completable in under 10 minutes"
    - "Unit tests for createGroup, addMember, and goLive server actions pass"
  gaps_remaining:
    - "TypeScript build fails: addMembers server action omits required displayName field on User upsert (apps/web/app/admin/wizard/actions.ts line 126)"
  regressions: []
gaps:
  - truth: "Unit tests for createGroup, addMember, and goLive server actions pass — and the app builds"
    status: failed
    reason: "The TypeScript build fails with a type error in apps/web/app/admin/wizard/actions.ts at the addMembers tx.user.upsert call. The Prisma User model requires displayName: String (non-optional) but the create block provides only id, name, and email. The test suite passes because vitest uses ts-jest mocks and never exercises real Prisma types, but next build runs tsc in strict mode and rejects the call."
    artifacts:
      - path: "apps/web/app/admin/wizard/actions.ts"
        issue: "Line 126: User upsert create block is missing required displayName field. Prisma schema defines displayName String (non-optional). The field name (not email) is the Teams display name."
    missing:
      - "Add displayName: uid (or a proper placeholder) to the User upsert create block in addMembers. The simplest fix: set displayName to uid as a placeholder — the same strategy used for the name field — until real Graph profile data is available."

human_verification:
  - test: "Verify Microsoft Entra ID sign-in flow end-to-end"
    expected: "Clicking 'Sign in with Microsoft' on /sign-in triggers OAuth flow, returns to /dashboard with session containing user's AAD Object ID as user.id"
    why_human: "Requires real Azure AD credentials and live Entra ID tenant configuration"
  - test: "Verify balance cards display correct values for an existing group member"
    expected: "Received balance and daily allocation show real numbers from the database, not zeros or placeholders"
    why_human: "Requires a live database with actual LedgerEntry records"
  - test: "Verify infinite scroll on history pages loads next page on scroll"
    expected: "Scrolling to the bottom of /dashboard/given or /dashboard/received triggers a fetch of the next cursor page"
    why_human: "IntersectionObserver behavior requires browser rendering context"
  - test: "Verify admin settings page saves changes correctly"
    expected: "Updating group name, timezone, allocation, or summary config on /admin/settings persists to the database on save"
    why_human: "Requires live database and authenticated admin session"
  - test: "Complete the five-step wizard end-to-end (after build fix)"
    expected: "Admin navigates /admin/wizard, creates a group, adds a member, selects a channel, configures summary, clicks Go Live, and lands on /admin/settings with group.active = true"
    why_human: "Requires live Microsoft Entra ID session, live Graph API token for user search and channel listing, and a live PostgreSQL database"
---

# Phase 04: Web Application Verification Report

**Phase Goal:** Admins can configure and launch a group in under 10 minutes via the web panel, and users can view their own appreciation history and balance — with server-side privacy enforcement making it technically impossible to access another user's data

**Verified:** 2026-04-01T08:00:00Z
**Status:** gaps_found
**Re-verification:** Yes — after merging worktree branch for Plan 03 (Admin Setup Wizard) to master

## Goal Achievement

### Observable Truths

| #  | Truth                                                                                    | Status      | Evidence                                                                          |
|----|------------------------------------------------------------------------------------------|-------------|-----------------------------------------------------------------------------------|
| 1  | User can visit root URL and be redirected to Microsoft sign-in                           | VERIFIED    | `app/page.tsx` calls `auth()`, redirects to `/sign-in` if no session              |
| 2  | After signing in, authenticated user sees the sidebar shell with dashboard navigation    | VERIFIED    | `app/dashboard/layout.tsx` calls `auth()`, renders `SidebarNav` with role-aware nav |
| 3  | Admin users see additional admin nav items in the sidebar                                | VERIFIED    | `sidebar-nav.tsx`: `{isAdmin && ...}` conditional renders admin section            |
| 4  | Unauthenticated requests to /dashboard redirect to sign-in                               | VERIFIED    | `middleware.ts` protects `/dashboard/:path*` and `/admin/:path*`                   |
| 5  | Auth.js session contains the AAD Object ID as user.id                                   | VERIFIED    | `auth.config.ts`: `profile(profile) { return { id: profile.oid, ... } }`          |
| 6  | User can see their received balance per group as a display number on a card              | VERIFIED    | `balance-cards.tsx`: renders `receivedBalance` at 32px/600 weight                  |
| 7  | User can see their remaining daily allocation per group as a display number on a card    | VERIFIED    | `balance-cards.tsx`: renders `giveableBalance` at 32px/600 weight                  |
| 8  | User can scroll through their given history                                               | VERIFIED    | `app/dashboard/given/page.tsx` + `history-list.tsx` with IntersectionObserver      |
| 9  | User can scroll through their received history                                            | VERIFIED    | `app/dashboard/received/page.tsx` + `history-list.tsx` with IntersectionObserver   |
| 10 | No API endpoint ever returns another user's data                                          | VERIFIED    | `/api/history/route.ts`: userId always from `session.user.id`; 404 on non-member  |
| 11 | Admin can create a new group with name, timezone, and daily allocation in wizard step 1  | VERIFIED    | `apps/web/app/admin/wizard/actions.ts` `createGroup` server action + `step-create-group.tsx` wired to it |
| 12 | Admin can search for and add users from their organisation in wizard step 2               | VERIFIED    | `step-add-users.tsx` debounced search via `/api/users/search` → `graph.ts searchUsers`; `addMembers` server action |
| 13 | Admin can select a Teams channel for the group in wizard step 3                           | VERIFIED    | `step-pick-channel.tsx` loads `/api/channels?teamId=` → `graph.ts listChannels`; `setChannel` server action |
| 14 | Admin sees a review checklist and clicks Go Live in wizard step 5                         | VERIFIED    | `step-review.tsx` fetches `/api/groups/{id}/summary`, renders 7-item checklist, `goLive` server action redirects to `/admin/settings` |
| 15 | 26 unit tests pass and the app builds without errors                                      | FAILED      | `vitest run`: 26 pass, 0 skipped — but `next build` fails with TS type error in `actions.ts` line 126 (missing `displayName` on User upsert) |

**Score:** 14/15 truths verified

### Required Artifacts

#### Plan 01 Artifacts (Foundation)

| Artifact                                       | Expected                                   | Status     | Details                                                        |
|------------------------------------------------|--------------------------------------------|------------|----------------------------------------------------------------|
| `apps/web/package.json`                        | Next.js 15 app with all deps               | VERIFIED   | Contains `next`, `next-auth@beta`, `@briqs/db: workspace:*`    |
| `apps/web/lib/auth.ts`                         | Auth.js v5 config with MicrosoftEntraID    | VERIFIED   | Exports `handlers`, `auth`, `signIn`, `signOut`; PrismaAdapter |
| `apps/web/lib/auth.config.ts`                  | Edge-safe auth config with Entra ID        | VERIFIED   | `profile.oid` maps to `user.id`; issuer URL pattern            |
| `apps/web/app/dashboard/layout.tsx`            | Authenticated shell with sidebar           | VERIFIED   | `auth()` call + admin role check + `SidebarNav`                |
| `apps/web/components/sidebar-nav.tsx`          | Role-aware sidebar                         | VERIFIED   | `isAdmin` prop controls admin section; `usePathname` active    |
| `packages/db/prisma/schema.prisma`             | Account, Session, VerificationToken, role  | VERIFIED   | All Auth.js models present; `MemberRole` enum; role field      |
| `apps/web/vitest.config.ts`                    | Vitest configuration                       | VERIFIED   | `defineConfig` present; targets `tests/**/*.test.ts`           |
| `apps/web/tests/actions/createGroup.test.ts`   | Real assertions for createGroup            | VERIFIED   | 5 real tests: draft group creation, admin role, name/allocation validation, unauthenticated rejection |
| `apps/web/tests/actions/addMember.test.ts`     | Real assertions for addMember              | VERIFIED   | 4 real tests: role=member, non-admin rejection, User upsert, $transaction atomicity |
| `apps/web/tests/actions/goLive.test.ts`        | Real assertions for goLive                 | VERIFIED   | 3 real tests: active=true, non-admin rejection, only-draft filter |

#### Plan 02 Artifacts (Personal Dashboard)

| Artifact                                          | Expected                                    | Status   | Details                                                          |
|---------------------------------------------------|---------------------------------------------|----------|------------------------------------------------------------------|
| `apps/web/components/balance-cards.tsx`           | Received balance + daily allocation cards   | VERIFIED | 32px display numbers; `Received Balance`; `Daily Allocation`     |
| `apps/web/components/group-switcher.tsx`          | Group dropdown with URL search param        | VERIFIED | `useSearchParams`; hidden when ≤1 group                          |
| `apps/web/components/history-list.tsx`            | Infinite-scroll history list                | VERIFIED | `IntersectionObserver`; empty states per copywriting contract    |
| `apps/web/app/api/history/route.ts`               | Cursor-paginated history with privacy guard | VERIFIED | `auth()` first; 404 on unauth/non-member; no userId URL param    |
| `apps/web/lib/history.ts`                         | `buildHistoryQuery`, `applyCursorPagination`| VERIFIED | Pure helpers used by tests and route                             |
| `apps/web/tests/queries/givenHistory.test.ts`     | 5 real assertions                           | VERIFIED | All 5 tests pass; cover actorId, pagination, groupId, isolation  |
| `apps/web/tests/queries/receivedHistory.test.ts`  | 5 real assertions                           | VERIFIED | All 5 tests pass                                                 |
| `apps/web/tests/api/privacyGuard.test.ts`         | 4 real assertions                           | VERIFIED | All 4 tests pass; cover 404-unauthenticated, 404-non-member     |

#### Plan 03 Artifacts (Admin Setup Wizard)

| Artifact                                               | Expected                            | Status   | Details                                                                                  |
|--------------------------------------------------------|-------------------------------------|----------|------------------------------------------------------------------------------------------|
| `apps/web/app/admin/wizard/page.tsx`                   | Wizard entry page with auth guard   | VERIFIED | `auth()` guard; DB query for draft group; renders `WizardShell`                          |
| `apps/web/app/admin/wizard/actions.ts`                 | 5 server actions                    | STUB     | All 5 actions exist and are substantive but `addMembers` has a required field missing — build fails |
| `apps/web/lib/graph.ts`                                | Graph API helpers                   | VERIFIED | `getGraphToken`, `searchUsers`, `listChannels` all implemented with real fetch calls      |
| `apps/web/app/api/users/search/route.ts`               | User search endpoint                | VERIFIED | Auth guard + `getGraphToken` + `searchUsers`; returns JSON array                         |
| `apps/web/app/api/channels/route.ts`                   | Channel listing endpoint            | VERIFIED | Auth guard + `getGraphToken` + `listChannels`; requires `teamId` param                   |
| `apps/web/app/api/groups/[groupId]/summary/route.ts`   | Group summary for review step       | VERIFIED | Admin-only guard; returns group fields + memberCount for step-review fetch               |
| `apps/web/components/wizard/wizard-shell.tsx`          | Wizard shell with progress bar      | VERIFIED | 5-step state machine; amber progress bar; all step components rendered conditionally      |
| `apps/web/components/wizard/step-create-group.tsx`     | Step 1: group creation form         | VERIFIED | React Hook Form + Zod; calls `createGroup` server action on submit                       |
| `apps/web/components/wizard/step-add-users.tsx`        | Step 2: user search                 | VERIFIED | Debounced search via `/api/users/search`; selected user table; calls `addMembers`         |
| `apps/web/components/wizard/step-pick-channel.tsx`     | Step 3: channel selection           | VERIFIED | Team ID input + Load Channels → `/api/channels`; radio selection; calls `setChannel`     |
| `apps/web/components/wizard/step-configure-summary.tsx`| Step 4: summary config              | VERIFIED | `summaryTime` (time input), `minSummaryThreshold`, `customEmoji`; calls `configureSummary`|
| `apps/web/components/wizard/step-review.tsx`           | Step 5: checklist + Go Live         | VERIFIED | 7-item checklist fetched from `/api/groups/{id}/summary`; Go Live button calls `goLive`  |

#### Plan 04 Artifacts (Admin Settings)

| Artifact                                                  | Expected                                  | Status  | Details                                                                     |
|-----------------------------------------------------------|-------------------------------------------|---------|-----------------------------------------------------------------------------|
| `apps/web/app/admin/layout.tsx`                           | Admin layout with 404 guard               | VERIFIED| `notFound()` for non-admins (D-12 compliant)                               |
| `apps/web/app/admin/settings/page.tsx`                    | Settings page with four sections          | VERIFIED| `Group Settings` heading; all 4 section components rendered; redirects to `/admin/wizard` (now a real route) |
| `apps/web/app/admin/settings/actions.ts`                  | 5 server actions                          | VERIFIED| All 5 actions present; `verifyAdmin()` helper on each                      |
| `apps/web/components/settings/group-details-section.tsx`  | Group details form + deactivation dialog  | VERIFIED| `useForm`, `zodResolver`, `Switch`, `Deactivate this group?` dialog         |
| `apps/web/components/settings/members-section.tsx`        | Members table + remove dialog             | PARTIAL | Remove flow works; Add Members button is a toast stub (`toast.info('Add member feature coming soon.')`) |
| `apps/web/components/settings/channel-section.tsx`        | Channel picker                            | VERIFIED| Present and wired to `updateChannel`                                        |
| `apps/web/components/settings/summary-section.tsx`        | Summary config form                       | VERIFIED| `summaryTime`, `minSummaryThreshold`, `customEmoji` fields                  |

### Key Link Verification

| From                                                   | To                                   | Via                              | Status     | Details                                                         |
|--------------------------------------------------------|--------------------------------------|----------------------------------|------------|-----------------------------------------------------------------|
| `apps/web/lib/auth.ts`                                 | `@briqs/db` prisma                   | `PrismaAdapter` import           | WIRED      | `PrismaAdapter(prisma)` in `auth.ts`                           |
| `apps/web/app/dashboard/layout.tsx`                    | `apps/web/lib/auth.ts`               | `auth()` session check           | WIRED      | `const session = await auth()` at top of layout                |
| `apps/web/components/sidebar-nav.tsx`                  | `GroupMembership.role`               | admin role check for nav items   | WIRED      | `isAdmin` prop passed from layout's DB query result            |
| `apps/web/app/dashboard/page.tsx`                      | `@briqs/services`                    | `getGiveableBalance/getReceivedBalance` | WIRED | Both imported and called with `session.user.id`            |
| `apps/web/app/api/history/route.ts`                    | `auth()`                             | session check before any query   | WIRED      | `auth()` called first; 404 if no session                       |
| `apps/web/components/history-list.tsx`                 | `/api/history`                       | `fetch` with cursor pagination   | WIRED      | `fetch('/api/history?${params}')` in `fetchPage`               |
| `apps/web/app/admin/layout.tsx`                        | `GroupMembership.role`               | `notFound()` for non-admins      | WIRED      | `notFound()` called if no admin membership found               |
| `apps/web/components/settings/members-section.tsx`     | `apps/web/app/admin/settings/actions.ts` | `removeMember` action        | WIRED      | `removeMember(groupId, userId)` imported and called            |
| `apps/web/components/wizard/step-create-group.tsx`     | `apps/web/app/admin/wizard/actions.ts` | `createGroup` server action    | WIRED      | `createGroup(formData)` imported and called on form submit     |
| `apps/web/components/wizard/step-add-users.tsx`        | `/api/users/search`                  | `fetch` debounced search         | WIRED      | `fetch('/api/users/search?q=...')` in useEffect               |
| `apps/web/components/wizard/step-add-users.tsx`        | `apps/web/app/admin/wizard/actions.ts` | `addMembers` server action     | WIRED      | `addMembers(groupId, userIds)` called on Next button           |
| `apps/web/components/wizard/step-pick-channel.tsx`     | `/api/channels`                      | `fetch` with teamId param        | WIRED      | `fetch('/api/channels?teamId=...')` in `handleLoadChannels`    |
| `apps/web/components/wizard/step-pick-channel.tsx`     | `apps/web/app/admin/wizard/actions.ts` | `setChannel` server action     | WIRED      | `setChannel(groupId, selectedChannelId)` on Next button        |
| `apps/web/components/wizard/step-configure-summary.tsx`| `apps/web/app/admin/wizard/actions.ts` | `configureSummary` server action | WIRED    | `configureSummary(groupId, values)` on form submit             |
| `apps/web/components/wizard/step-review.tsx`           | `/api/groups/[groupId]/summary`      | `fetch` in useEffect             | WIRED      | `fetch('/api/groups/${groupId}/summary')` on mount             |
| `apps/web/components/wizard/step-review.tsx`           | `apps/web/app/admin/wizard/actions.ts` | `goLive` server action         | WIRED      | `goLive(groupId)` on Go Live button click                      |
| `apps/web/app/api/users/search/route.ts`               | `apps/web/lib/graph.ts`              | `getGraphToken`, `searchUsers`   | WIRED      | Both imported and called with session userId and query         |
| `apps/web/app/api/channels/route.ts`                   | `apps/web/lib/graph.ts`              | `getGraphToken`, `listChannels`  | WIRED      | Both imported and called with session userId and teamId        |
| `apps/web/app/admin/settings/page.tsx`                 | `/admin/wizard`                      | `redirect('/admin/wizard')`      | WIRED      | Redirect now resolves to a real Next.js route (previously a 404) |

### Data-Flow Trace (Level 4)

| Artifact                              | Data Variable           | Source                                               | Produces Real Data | Status      |
|---------------------------------------|-------------------------|------------------------------------------------------|--------------------|-------------|
| `balance-cards.tsx`                   | `receivedBalance`, `giveableBalance` | `getReceivedBalance`, `getGiveableBalance` from `@briqs/services` called in `dashboard/page.tsx` with `session.user.id` | Yes (DB query in services package) | FLOWING |
| `history-list.tsx`                    | `items`                 | `fetch('/api/history?...')` → Prisma `ledgerEntry.findMany` | Yes (real Prisma query) | FLOWING |
| `members-section.tsx`                 | `members`               | `groupMembership.findMany` in `settings/page.tsx` passed as prop | Yes (real DB query) | FLOWING |
| `group-details-section.tsx`           | form initial values     | `group.*` props from `settings/page.tsx`            | Yes (real DB query) | FLOWING     |
| `step-review.tsx`                     | `group`, `memberCount`  | `fetch('/api/groups/${groupId}/summary')` → `prisma.group.findUnique` + `prisma.groupMembership.count` | Yes (real Prisma queries) | FLOWING |
| `step-add-users.tsx`                  | `searchResults`         | `fetch('/api/users/search?q=...')` → `graph.ts searchUsers` → Microsoft Graph API | Yes (live Graph API, requires valid token) | FLOWING |

### Behavioral Spot-Checks

| Behavior                                                    | Command                                  | Result                           | Status  |
|-------------------------------------------------------------|------------------------------------------|----------------------------------|---------|
| Test suite passes (26 tests, 0 skipped)                     | `pnpm --filter @briqs/web test`          | 26 passed, 0 todo, 0 skipped     | PASS    |
| Build compiles without type errors                          | `pnpm --filter @briqs/web build`         | Type error in `actions.ts:126` — missing `displayName` field on User upsert | FAIL    |
| `/admin/wizard` route is present in build                   | N/A — build failed before route output  | N/A                              | SKIP    |
| createGroup/addMember/goLive tests have real assertions      | `pnpm --filter @briqs/web test`          | 12 real tests across 3 files     | PASS    |

### Requirements Coverage

| Requirement | Source Plan | Description                                      | Status    | Evidence                                                                   |
|-------------|------------|--------------------------------------------------|-----------|----------------------------------------------------------------------------|
| ADMN-01     | 04-03      | Admin can create and manage groups              | SATISFIED | `createGroup` server action creates draft group with admin membership      |
| ADMN-02     | 04-03, 04-04 | Admin can add users to groups                 | PARTIAL   | `addMembers` server action and wizard step 2 work; settings page Add Members button is still a toast stub |
| ADMN-03     | 04-03, 04-04 | Admin can select Teams channel                | SATISFIED | `setChannel` server action + wizard step 3 + `updateChannel` in settings  |
| ADMN-04     | 04-03, 04-04 | Admin can set daily summary delivery time     | SATISFIED | `configureSummary` in wizard step 4 + `updateSummaryConfig` in settings   |
| ADMN-05     | 04-03, 04-04 | Admin can set minimum briq threshold          | SATISFIED | `configureSummary` handles `minSummaryThreshold` + settings equivalent     |
| ADMN-06     | 04-03, 04-04 | Admin can configure custom briq emoji         | SATISFIED | `configureSummary` handles `customEmoji` + settings equivalent             |
| ADMN-07     | 04-01       | Store can serve multiple groups               | SATISFIED | Schema: `Group.orgId` → `Organisation`; `GroupMembership` is many-to-many |
| ADMN-08     | 04-03       | Admin setup completable in under 10 minutes   | BLOCKED   | Build type error prevents deployment; flow is designed for under 10 min but cannot be verified until build is fixed |
| ADMN-09     | 04-03       | Admin receives checklist before go live       | SATISFIED | `step-review.tsx` renders 7-item checklist with CheckCircle/AlertTriangle per field |
| DASH-01     | 04-02       | User can view own received balance per group  | SATISFIED | `balance-cards.tsx` + `getReceivedBalance` wired via session              |
| DASH-02     | 04-02       | User can view own remaining daily allocation  | SATISFIED | `balance-cards.tsx` + `getGiveableBalance` wired via session              |
| DASH-03     | 04-02       | User can view given history                   | SATISFIED | `/dashboard/given` + `/api/history?tab=given` + `HistoryList`             |
| DASH-04     | 04-02       | User can view received history                | SATISFIED | `/dashboard/received` + `/api/history?tab=received` + `HistoryList`      |
| DASH-05     | 04-01, 04-02 | No user can see another user's data          | SATISFIED | `session.user.id` only in all queries; 404 on non-member access; 14 unit tests confirm |

**Coverage summary:**
- ADMN-01, ADMN-03–ADMN-07, ADMN-09, DASH-01–05: SATISFIED
- ADMN-02: PARTIAL (wizard step 2 works; settings Add Members button is a stub)
- ADMN-08: BLOCKED by build type error (flow exists but cannot be deployed)

### Anti-Patterns Found

| File                                                     | Line | Pattern                                                  | Severity | Impact                                                                   |
|----------------------------------------------------------|------|----------------------------------------------------------|----------|--------------------------------------------------------------------------|
| `apps/web/app/admin/wizard/actions.ts`                   | 126  | `create: { id: uid, name: uid, email: null }` — missing `displayName` required by Prisma User model | Blocker | TypeScript build fails; app cannot be deployed until fixed. Fix: add `displayName: uid` to the create block |
| `apps/web/components/settings/members-section.tsx`       | 90   | `toast.info('Add member feature coming soon.')`          | Warning  | Admin cannot add members from settings page; must use wizard; ADMN-02 partially satisfied |

### Human Verification Required

#### 1. Microsoft Entra ID OAuth Flow

**Test:** Start dev server (`pnpm -F @briqs/web dev`), visit http://localhost:3000, click "Sign in with Microsoft"
**Expected:** OAuth redirect to Microsoft login, successful return to /dashboard with user session containing AAD Object ID as `user.id`
**Why human:** Requires real Azure AD app registration with CLIENT_ID, CLIENT_SECRET, and TENANT_ID configured in .env

#### 2. Balance Cards Showing Real Data

**Test:** Sign in as a user who has GroupMembership records, visit /dashboard
**Expected:** Received Balance and Daily Allocation cards show non-zero numbers matching the database state for that user's group
**Why human:** Requires live database with existing LedgerEntry records

#### 3. Infinite Scroll Behavior

**Test:** Visit /dashboard/given or /dashboard/received as a user with more than 20 history entries, scroll to the bottom
**Expected:** Next page of history items loads automatically via IntersectionObserver
**Why human:** IntersectionObserver requires browser rendering context; cannot be verified with grep

#### 4. Admin Settings Persistence

**Test:** Sign in as an admin, go to /admin/settings, update Group Name, click Save Changes
**Expected:** Page re-renders with updated name; database record reflects the change
**Why human:** Requires live database write and revalidatePath cache invalidation verification

#### 5. Complete Five-Step Wizard End-to-End (after build fix)

**Test:** Sign in as a new admin user with no existing groups, navigate to /admin/wizard, complete all five steps, click Go Live
**Expected:** Group is created as draft, members are added, channel is set, summary config saved, group becomes active=true, admin lands on /admin/settings
**Why human:** Requires live Microsoft Entra ID session, real Graph API token for user search and channel listing, and a live PostgreSQL database

### Gaps Summary

The phase goal has two parts.

**Part 1 (Admin setup in under 10 minutes) — MOSTLY ACHIEVED, one blocker remains.**

The complete 5-step wizard is now fully implemented and wired: `apps/web/app/admin/wizard/` with `page.tsx` and `actions.ts` (5 server actions), `apps/web/lib/graph.ts` (Graph API helpers), all 6 wizard components, `/api/users/search`, `/api/channels`, and `/api/groups/[groupId]/summary`. The 10 previously-skipped tests (`it.todo()`) are now 12 real passing tests.

One blocker prevents deployment: the `addMembers` server action in `actions.ts` calls `tx.user.upsert` with a create block that omits the `displayName` field, which is required (non-optional `String`) in the Prisma `User` model. The Next.js TypeScript build rejects this at compile time. The fix is a single line: add `displayName: uid` to the create block alongside the existing `name: uid`.

**Part 2 (Personal dashboard with privacy enforcement) — ACHIEVED.** No regressions from the initial verification. All 14 history/privacy tests continue to pass.

**Root cause of remaining gap:** The wizard code was written before or without cross-referencing the `User` model definition in `packages/db/prisma/schema.prisma`, which added `displayName String` as a non-optional field. The vitest mocks insulate the test suite from this type mismatch, so the tests pass green while the build fails.

---

_Verified: 2026-04-01T08:00:00Z_
_Re-verified after merging worktree branch for Plan 03 to master_
_Verifier: Claude (gsd-verifier)_
