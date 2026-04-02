---
phase: 04-web-application
plan: 01
subsystem: auth, ui
tags: [nextjs, next-auth, authjs, microsoft-entra-id, prisma, shadcn, tailwind, vitest]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: Prisma schema, @briqs/db package with PostgreSQL adapter
  - phase: 01-foundation
    provides: pnpm workspace monorepo with Turborepo

provides:
  - Next.js 15 app scaffold at apps/web/ within Turborepo monorepo
  - Auth.js v5 with MicrosoftEntraID SSO (AAD Object ID as user.id)
  - Prisma schema migration: Account, Session, VerificationToken tables + MemberRole enum + GroupMembership.role field
  - shadcn/ui component library initialized with Tailwind v4 and all UI-SPEC components
  - Authenticated dashboard shell with role-aware sidebar navigation
  - Next.js middleware protecting /dashboard/* and /admin/* routes
  - Vitest 3.x test infrastructure with 6 stub test files for VALIDATION.md tasks

affects: [04-02, 04-03, 04-04, all subsequent phase-04 plans]

# Tech tracking
tech-stack:
  added:
    - next@^15
    - react@^19
    - next-auth@beta (Auth.js v5)
    - "@auth/prisma-adapter@latest"
    - shadcn/ui (component registry — not an npm package)
    - tailwindcss@^4 with @tailwindcss/postcss
    - vitest@^3
    - lucide-react@^0.511.0
    - "@base-ui/react" (shadcn/ui v4 uses this instead of @radix-ui)
    - sonner@^2
    - zod@^3
    - react-hook-form@^7
  patterns:
    - Auth.js v5 Prisma adapter pattern with MicrosoftEntraID provider
    - profile(profile) callback to map profile.oid to user.id (AAD Object ID)
    - issuer URL pattern for tenant-scoped Azure AD (not tenantId prop)
    - Server Component layout with auth() call for session check
    - Client Component sidebar using usePathname() for active state
    - next-auth/react signOut() in Client Components

key-files:
  created:
    - apps/web/package.json
    - apps/web/tsconfig.json
    - apps/web/next.config.ts
    - apps/web/postcss.config.mjs
    - apps/web/app/layout.tsx
    - apps/web/app/globals.css
    - apps/web/app/page.tsx
    - apps/web/app/sign-in/page.tsx
    - "apps/web/app/api/auth/[...nextauth]/route.ts"
    - apps/web/lib/auth.ts
    - apps/web/lib/prisma.ts
    - apps/web/lib/utils.ts
    - apps/web/middleware.ts
    - apps/web/components/sidebar-nav.tsx
    - apps/web/app/dashboard/layout.tsx
    - apps/web/app/dashboard/page.tsx
    - apps/web/vitest.config.ts
    - apps/web/tests/actions/createGroup.test.ts
    - apps/web/tests/actions/addMember.test.ts
    - apps/web/tests/actions/goLive.test.ts
    - apps/web/tests/queries/givenHistory.test.ts
    - apps/web/tests/queries/receivedHistory.test.ts
    - apps/web/tests/api/privacyGuard.test.ts
    - apps/web/components/ui/ (all shadcn components)
    - packages/db/prisma/migrations/20260401201045_add_auth_tables_and_membership_role/
  modified:
    - packages/db/prisma/schema.prisma
    - packages/db/src/index.ts
    - pnpm-lock.yaml

key-decisions:
  - "MicrosoftEntraID uses issuer URL not tenantId prop — OIDCUserConfig does not accept tenantId directly; correct pattern is issuer: `https://login.microsoftonline.com/${AZURE_AD_TENANT_ID}/v2.0`"
  - "shadcn/ui v4 (shadcn@4.1.2) uses @base-ui/react instead of @radix-ui — asChild prop does not exist on SheetTrigger; use className directly on the trigger component"
  - "SidebarNav is a custom Client Component — shadcn sidebar is too complex for this use case; custom component follows UI-SPEC exactly with 240px width, amber active indicator, admin-conditional section"
  - "form.tsx created manually — shadcn@latest form component was not added by the CLI (returned without creating files); manually created compatible version using react-hook-form without @radix-ui/react-slot dependency"

patterns-established:
  - "Web app auth guard: await auth() in Server Component layout, redirect('/sign-in') if !session?.user?.id"
  - "Admin check: prisma.groupMembership.findFirst({ where: { userId, role: 'admin' } }) in layout, pass isAdmin boolean to Client Components"
  - "Test stubs: describe + it.todo() for each planned test case — vitest counts them as skipped (not failures)"

requirements-completed:
  - ADMN-07
  - DASH-05

# Metrics
duration: 12min
completed: 2026-04-01
---

# Phase 04 Plan 01: Web App Scaffold + Auth Shell Summary

**Next.js 15 app scaffolded in Turborepo monorepo with Auth.js v5 Microsoft Entra ID SSO, Prisma migration adding Auth.js tables + MemberRole, shadcn/ui initialized, and role-aware sidebar dashboard shell with Vitest test infrastructure**

## Performance

- **Duration:** 12 min
- **Started:** 2026-04-01T20:07:07Z
- **Completed:** 2026-04-01T20:18:43Z
- **Tasks:** 2
- **Files modified:** 49

## Accomplishments

- Next.js 15 app with Auth.js v5 MicrosoftEntraID SSO — profile.oid maps AAD Object ID to User.id for consistent identity across bot and web app
- Prisma schema migration runs cleanly — Account, Session, VerificationToken tables created; MemberRole enum (admin/member) added; GroupMembership.role field defaulting to member
- Authenticated dashboard shell with role-aware sidebar — admin nav items hidden for non-admin users; active state with amber left border; mobile Sheet drawer for responsive layout
- Vitest 3.x configured with 6 test stub files covering all VALIDATION.md task IDs — `pnpm --filter @briqs/web test` exits 0 in under 2 seconds
- All 27 acceptance criteria pass

## Task Commits

Each task was committed atomically:

1. **Task 1: Scaffold Next.js 15 app, Auth.js v5, schema migration, Vitest stubs** - `3a90c3d` (feat)
2. **Task 2: Build authenticated dashboard shell with role-aware sidebar navigation** - `5e45eeb` (feat)

## Files Created/Modified

- `apps/web/package.json` - @briqs/web app manifest with all deps including next-auth@beta and vitest@^3
- `apps/web/lib/auth.ts` - Auth.js v5 MicrosoftEntraID config with issuer URL and profile.oid mapping
- `apps/web/lib/prisma.ts` - Re-exports prisma from @briqs/db
- `apps/web/app/page.tsx` - Root redirect: authenticated → /dashboard, unauthenticated → /sign-in
- `apps/web/app/sign-in/page.tsx` - Centred card with "Sign in with Microsoft" amber CTA button
- `apps/web/middleware.ts` - Auth middleware protecting /dashboard/* and /admin/* routes
- `apps/web/components/sidebar-nav.tsx` - Client Component sidebar with role-conditional admin section
- `apps/web/app/dashboard/layout.tsx` - Server Component layout with auth() check and admin role query
- `apps/web/app/dashboard/page.tsx` - Placeholder dashboard page showing user welcome
- `apps/web/vitest.config.ts` - Vitest config targeting tests/**/*.test.ts
- `apps/web/tests/` - 6 stub test files for plans 02-04 test tasks
- `packages/db/prisma/schema.prisma` - Added Account, Session, VerificationToken, MemberRole enum, GroupMembership.role
- `packages/db/src/index.ts` - Added Account, Session, VerificationToken, MemberRole to type exports

## Decisions Made

- Used `issuer` URL for tenant scoping in MicrosoftEntraID (not `tenantId` — that prop doesn't exist in OIDCUserConfig type in this version of @auth/core)
- Custom SidebarNav component instead of shadcn's sidebar — the shadcn sidebar (using @base-ui/react) is designed for collapsible/expandable layouts; a fixed 240px sidebar is simpler and matches UI-SPEC exactly
- `shadcn@latest` in 2026 uses `@base-ui/react` primitives instead of `@radix-ui` — `asChild` prop does not exist on these new components; updated to use className directly on trigger elements

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed MicrosoftEntraID tenantId TypeScript error**
- **Found during:** Task 1 (build verification)
- **Issue:** Plan specified `tenantId: process.env.AZURE_AD_TENANT_ID` but `OIDCUserConfig` in @auth/core 0.41.x does not accept a `tenantId` property
- **Fix:** Changed to `issuer: \`https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID}/v2.0\`` which is the correct pattern per @auth/core source
- **Files modified:** apps/web/lib/auth.ts
- **Verification:** Build passed
- **Committed in:** 3a90c3d (Task 1 commit)

**2. [Rule 1 - Bug] Fixed SheetTrigger asChild prop error**
- **Found during:** Task 2 (build verification)
- **Issue:** Plan specified `<SheetTrigger asChild>` but shadcn/ui v4 uses @base-ui/react Dialog.Trigger which does not accept `asChild`
- **Fix:** Removed `asChild` prop; moved className/style props directly onto SheetTrigger element
- **Files modified:** apps/web/components/sidebar-nav.tsx
- **Verification:** Build passed
- **Committed in:** 5e45eeb (Task 2 commit)

**3. [Rule 2 - Missing] Created form.tsx manually**
- **Found during:** Task 1 (shadcn component installation)
- **Issue:** `npx shadcn@latest add form` returned without creating form.tsx; the CLI silently skipped it
- **Fix:** Manually created compatible form.tsx using react-hook-form Controller pattern, adapted for the new shadcn Label component (plain HTML label, not @radix-ui/react-label)
- **Files modified:** apps/web/components/ui/form.tsx
- **Verification:** Build passed
- **Committed in:** 3a90c3d (Task 1 commit)

---

**Total deviations:** 3 auto-fixed (2 Rule 1 bugs, 1 Rule 2 missing functionality)
**Impact on plan:** All fixes were build-blocking TypeScript errors or missing components. No scope creep.

## Issues Encountered

- shadcn/ui v4 (released late 2025) replaced @radix-ui primitives with @base-ui/react. This is a breaking change from all docs/plans that reference Radix patterns. The executor adapted all components to use the new @base-ui API.
- `pg-native` module warning during build is a non-issue — it's an optional native binding for the `pg` package that only loads if present.

## Known Stubs

The following stub test files exist with `it.todo()` placeholders (intentional — filled in by Plans 02-04):

| File | Line | Reason |
|------|------|--------|
| `tests/actions/createGroup.test.ts` | all | Plan 02 implements createGroup action |
| `tests/actions/addMember.test.ts` | all | Plan 02 implements addMember action |
| `tests/actions/goLive.test.ts` | all | Plan 02 implements goLive action |
| `tests/queries/givenHistory.test.ts` | all | Plan 03 implements given history query |
| `tests/queries/receivedHistory.test.ts` | all | Plan 03 implements received history query |
| `tests/api/privacyGuard.test.ts` | all | Plan 03 implements privacy guard |

These stubs are intentional Wave 0 infrastructure per VALIDATION.md. They are NOT blocking — the plan's goal (foundation scaffold) is fully achieved.

## Next Phase Readiness

- Plan 02 (admin wizard) can proceed immediately — Next.js app exists, auth works, schema has role field
- Plan 03 (personal dashboard) can proceed after Plan 02 completes
- Auth.js session includes `user.id` (AAD Object ID) and `user.name/email/image` — all required fields for Plans 02-04
- Test stubs in place for all VALIDATION.md tasks — Plans 02-04 fill in real assertions

---
*Phase: 04-web-application*
*Completed: 2026-04-01*

## Self-Check: PASSED

- apps/web/package.json: FOUND
- apps/web/lib/auth.ts: FOUND
- apps/web/app/dashboard/layout.tsx: FOUND
- apps/web/components/sidebar-nav.tsx: FOUND
- packages/db/prisma/schema.prisma: FOUND
- apps/web/vitest.config.ts: FOUND
- .planning/phases/04-web-application/04-01-SUMMARY.md: FOUND
- Commit 3a90c3d (Task 1): FOUND
- Commit 5e45eeb (Task 2): FOUND
