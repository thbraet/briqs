---
phase: 04-web-application
plan: 02
subsystem: dashboard, history, privacy
tags: [nextjs, react, shadcn, tailwind, prisma, vitest, privacy, infinite-scroll]

# Dependency graph
requires:
  - phase: 04-web-application
    plan: 01
    provides: Next.js 15 app, Auth.js v5, Prisma, shadcn/ui, Vitest stubs
  - phase: 01-foundation
    provides: "@briqs/services getReceivedBalance, getGiveableBalance"

provides:
  - BalanceCards component showing received balance and daily allocation in 32px display typography
  - GroupSwitcher component with URL search param persistence (hidden for single-group users)
  - Dashboard overview page wired to @briqs/services with session-scoped balance queries
  - History API endpoint with cursor pagination and structural privacy enforcement
  - HistoryList component with IntersectionObserver infinite scroll and skeleton loading
  - Given and Received dashboard pages
  - buildHistoryQuery and applyCursorPagination helpers for unit testability
  - 14 unit tests covering given/received history queries and privacy guard (all passing)

affects: [04-03, 04-04]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "buildHistoryQuery helper: extract query logic for unit testability, route calls it to bind session.user.id"
    - "cursor pagination: take N+1 items, slice to N, set nextCursor to last item's id if hasMore"
    - "IntersectionObserver for infinite scroll: sentinel div at bottom, disconnect on cleanup"
    - "searchParams: Promise<{...}> pattern in Next.js 15 App Router server components"
    - "Suspense boundary wrapping Client Components that use useSearchParams"
    - "@base-ui/react Select onValueChange receives string | null — guard with if (!groupId) return"

key-files:
  created:
    - apps/web/components/balance-cards.tsx
    - apps/web/components/group-switcher.tsx
    - apps/web/components/history-list.tsx
    - apps/web/app/api/history/route.ts
    - apps/web/app/dashboard/given/page.tsx
    - apps/web/app/dashboard/received/page.tsx
    - apps/web/lib/history.ts
  modified:
    - apps/web/app/dashboard/page.tsx
    - apps/web/tests/queries/givenHistory.test.ts
    - apps/web/tests/queries/receivedHistory.test.ts
    - apps/web/tests/api/privacyGuard.test.ts

key-decisions:
  - "@base-ui/react Select onValueChange type is (value: string | null) — must guard against null to avoid type error"
  - "buildHistoryQuery extracted to lib/history.ts — enables unit testing query logic without Prisma mocks; route builds Prisma-typed where clauses directly to avoid complex type casting"
  - "Prisma EntryType array must be mutable (not readonly) — use Array<'give' | 'praise'> annotation, not 'as const'"
  - "searchParams in Next.js 15 is a Promise — must await before reading; Suspense wraps Client Components using useSearchParams"

# Metrics
duration: 4min
completed: 2026-04-01
---

# Phase 04 Plan 02: Personal Dashboard — Balance Cards and History Summary

**Personal dashboard with balance cards (32px display numbers), group switcher with URL persistence, cursor-paginated history API with structural privacy enforcement, and infinite-scroll given/received pages — all 14 unit tests passing**

## Performance

- **Duration:** 4 min
- **Started:** 2026-04-01T20:22:02Z
- **Completed:** 2026-04-01T20:26:30Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- BalanceCards: two shadcn Card components side by side, received balance + daily allocation in 32px/600 display typography with group name Badge
- GroupSwitcher: URL search param group selection via `?group=groupId`, hidden for single-group users, uses @base-ui/react Select
- Dashboard overview page: fetches balances via `getReceivedBalance`/`getGiveableBalance` from @briqs/services using session.user.id exclusively; empty state with exact UI-SPEC copywriting
- History API route (`/api/history`): cursor-paginated, session-scoped, 404 on unauthenticated or non-member access (D-12), no userId URL param (DASH-05 structural enforcement)
- HistoryList Client Component: IntersectionObserver infinite scroll, skeleton loading, empty states per copywriting contract
- Given/Received pages: server auth + group from searchParams, delegate to HistoryList
- `lib/history.ts`: `buildHistoryQuery` and `applyCursorPagination` helpers — pure functions usable in tests without Prisma mocks
- 14 unit tests: 5 for given history, 5 for received history, 4 for privacy guard — all passing

## Task Commits

Each task was committed atomically:

1. **Task 1: Balance cards, group switcher, and dashboard overview page** - `ad9e7d8` (feat)
2. **Task 2: History API, infinite-scroll list, given/received pages, and unit tests** - `cccd46d` (feat)

## Files Created/Modified

- `apps/web/components/balance-cards.tsx` — Server Component: two cards with display-size balance numbers and group badge
- `apps/web/components/group-switcher.tsx` — Client Component: URL search param group dropdown, hidden when ≤1 group
- `apps/web/components/history-list.tsx` — Client Component: IntersectionObserver infinite scroll, skeleton loading, per-tab empty states
- `apps/web/app/dashboard/page.tsx` — Rewritten: getReceivedBalance + getGiveableBalance from @briqs/services; empty state for no-group users
- `apps/web/app/api/history/route.ts` — GET endpoint: cursor pagination, session-scoped, 404 for unauth/non-member
- `apps/web/app/dashboard/given/page.tsx` — Given history page: server auth + group selection → HistoryList tab="given"
- `apps/web/app/dashboard/received/page.tsx` — Received history page: server auth + group selection → HistoryList tab="received"
- `apps/web/lib/history.ts` — buildHistoryQuery + applyCursorPagination helpers
- `apps/web/tests/queries/givenHistory.test.ts` — 5 real assertions (was todos)
- `apps/web/tests/queries/receivedHistory.test.ts` — 5 real assertions (was todos)
- `apps/web/tests/api/privacyGuard.test.ts` — 4 real assertions (was todos)

## Decisions Made

- `@base-ui/react` Select's `onValueChange` passes `string | null` — needed null guard in GroupSwitcher handler
- Extracted `buildHistoryQuery` to `lib/history.ts` to enable unit testing without Prisma mocks; the route builds the same Prisma-typed where clauses directly to avoid complex type casting
- `searchParams` in Next.js 15 App Router is a `Promise<{...}>` — must `await` in server components
- Prisma's `EnumEntryTypeFilter` requires mutable arrays; `as const` produces `readonly` which is incompatible — fixed by using `Array<'give' | 'praise'>` type annotation

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed @base-ui/react Select onValueChange type mismatch**
- **Found during:** Task 1 (build verification)
- **Issue:** Plan specified `onGroupChange: (groupId: string) => void` but @base-ui/react Select's `onValueChange` signature is `(value: string | null, eventDetails: ...) => void`
- **Fix:** Changed handler param to `groupId: string | null` with early return guard
- **Files modified:** apps/web/components/group-switcher.tsx
- **Verification:** Build passed
- **Committed in:** ad9e7d8 (Task 1 commit)

**2. [Rule 1 - Bug] Fixed Prisma readonly array type error**
- **Found during:** Task 2 (build verification)
- **Issue:** `type: { in: ['give', 'praise'] as const }` produces `readonly ['give', 'praise']` which is incompatible with Prisma's `EntryType[] | FieldRef<...> | undefined`
- **Fix:** Used `Array<'give' | 'praise'>` type annotation instead of `as const`
- **Files modified:** apps/web/app/api/history/route.ts
- **Verification:** Build passed
- **Committed in:** cccd46d (Task 2 commit)

**3. [Rule 1 - Bug] Simplified route query approach to avoid complex type casting**
- **Found during:** Task 2 (build verification)
- **Issue:** `Parameters<typeof prisma.ledgerEntry.findMany>[0]['where']` type cast failed — Prisma's generated types are complex
- **Fix:** Build Prisma-typed where clauses directly in the route file; use `buildHistoryQuery` only as a pure unit-testable function (tests mock nothing)
- **Files modified:** apps/web/app/api/history/route.ts
- **Verification:** Build passed
- **Committed in:** cccd46d (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (all Rule 1 bugs — type errors from library version specifics)
**Impact on plan:** All fixes were TypeScript build-blocking errors. No scope change, no behavior change.

## Known Stubs

No stubs in this plan's output. All test files now have real assertions. All components render real data (wired to session-scoped Prisma queries and @briqs/services).

The following test stubs from Plan 01 remain (intentional — filled in by Plan 03):
- `tests/actions/createGroup.test.ts` — Plan 03 implements createGroup action
- `tests/actions/addMember.test.ts` — Plan 03 implements addMember action
- `tests/actions/goLive.test.ts` — Plan 03 implements goLive action

## Self-Check: PASSED

---
*Phase: 04-web-application*
*Completed: 2026-04-01*
