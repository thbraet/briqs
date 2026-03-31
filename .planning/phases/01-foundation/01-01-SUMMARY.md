---
phase: 01-foundation
plan: 01
subsystem: database
tags: [pnpm, turborepo, prisma, postgresql, typescript, monorepo]

requires: []

provides:
  - pnpm workspace monorepo with apps/bot, apps/web, packages/db, packages/services, packages/api
  - Prisma 7.6.0 schema with Organisation, Group, User, GroupMembership, LedgerEntry models
  - Append-only ledger design with idempotencyKey unique constraint
  - Initial database migration applied to local PostgreSQL
  - PrismaClient singleton export via @briqs/db
  - Test helpers (cleanDatabase, getTestPrisma) for Plan 02 integration tests
  - Teams SDK v2 (@microsoft/teams.apps 2.0.6) declared as bot dependency

affects:
  - 01-02 (economy service layer uses @briqs/db and test-helpers)
  - 01-03 (bot entry point builds on apps/bot scaffold)
  - all phases (monorepo structure and package names used throughout)

tech-stack:
  added:
    - pnpm workspaces 10.30.3
    - turbo 2.9.1
    - typescript 6.0.2
    - prisma 7.6.0
    - "@prisma/client 7.6.0"
    - "@prisma/adapter-pg 7.6.0"
    - pg 8.20.0
    - vitest 4.1.2
    - "@microsoft/teams.apps 2.0.6"
    - "@microsoft/teams.api 2.0.6"
    - "@microsoft/teams.cards 2.0.6"
    - node-cron 4.2.1
    - dotenv 16.x
  patterns:
    - Turborepo internal packages pattern (exports point to src/index.ts, no build step for internal consumption)
    - Prisma 7 config pattern (prisma.config.ts with datasource.url, not url in schema datasource block)
    - PrismaClient singleton with @prisma/adapter-pg Pool adapter
    - Append-only ledger (no UPDATE/DELETE paths, corrections as compensating entries)

key-files:
  created:
    - pnpm-workspace.yaml
    - turbo.json
    - package.json
    - tsconfig.base.json
    - .nvmrc
    - .env.example
    - .gitignore
    - packages/db/package.json
    - packages/db/tsconfig.json
    - packages/db/prisma/schema.prisma
    - packages/db/prisma.config.ts
    - packages/db/prisma/migrations/20260331163450_init/migration.sql
    - packages/db/src/index.ts
    - packages/db/src/test-helpers.ts
    - packages/services/package.json
    - packages/services/src/index.ts
    - packages/api/package.json
    - packages/api/src/index.ts
    - apps/bot/package.json
    - apps/bot/src/index.ts
    - vitest.config.ts
  modified:
    - .gitignore (added packages/db/prisma/.env)

key-decisions:
  - "Prisma 7.6.0 datasource url moved from schema.prisma to prisma.config.ts — breaking change in Prisma 7 requires separate config file"
  - "pnpm onlyBuiltDependencies added to pnpm-workspace.yaml for prisma/esbuild build scripts — required for prisma generate to work"
  - "DATABASE_URL uses 127.0.0.1 not localhost — IPv6 resolution issue on local dev PostgreSQL (no password trust auth)"
  - "LedgerEntry has no recipientId constraint to User when actorId is 'system' — system is a virtual actor for allocation/expiry entries"

patterns-established:
  - "Pattern: All @briqs/* packages export via src/index.ts with exports field — no build step needed for internal workspace consumption"
  - "Pattern: prisma.config.ts at package root for Prisma 7 CLI config (generate, migrate) with datasource.url"
  - "Pattern: PrismaClient instantiated with Pool + PrismaPg adapter — required by Prisma 7 adapter API"

requirements-completed:
  - FOUND-01
  - FOUND-02
  - FOUND-03
  - MGRP-01
  - MGRP-02
  - MGRP-03

duration: 35min
completed: 2026-03-31
---

# Phase 01 Plan 01: Foundation Monorepo Summary

**pnpm workspace monorepo with Turborepo, Prisma 7 ledger schema (5 models, 7 EntryTypes, idempotency constraint), and applied PostgreSQL migration**

## Performance

- **Duration:** 35 min
- **Started:** 2026-03-31T16:01:01Z
- **Completed:** 2026-03-31T16:36:11Z
- **Tasks:** 2
- **Files created:** 22

## Accomplishments

- Monorepo with 5 workspace packages resolving correctly (@briqs/db, @briqs/services, @briqs/api, @briqs/bot, root)
- Prisma 7 schema with all Phase 1 models — Organisation, Group, User, GroupMembership, LedgerEntry — and full append-only ledger design
- Initial migration `20260331163450_init` applied to local PostgreSQL; database schema in sync
- @microsoft/teams.apps 2.0.6 declared as bot dependency — no botbuilder or teamsfx anywhere
- Test helpers (cleanDatabase, getTestPrisma) ready for Plan 02 integration tests

## Task Commits

1. **Task 1: Scaffold monorepo with pnpm workspaces, Turborepo, and package skeletons** - `dd21f73` (chore)
2. **Task 2: Create Prisma schema with full ledger data model and run initial migration** - `81f6551` (feat)

## Files Created/Modified

- `pnpm-workspace.yaml` - Workspace definition with onlyBuiltDependencies for prisma/esbuild
- `turbo.json` - Pipeline for build/test/lint/dev
- `package.json` - Root workspace with turbo/typescript/vitest devDeps
- `tsconfig.base.json` - Shared TypeScript config (ES2022, Node16 module)
- `.nvmrc` - Pins Node 22 LTS
- `.env.example` - Template with DATABASE_URL, MICROSOFT_APP_ID, PORT
- `.gitignore` - Ignores node_modules, dist, .env, generated/, .turbo
- `packages/db/prisma/schema.prisma` - Full data model, 5 models, 7 EntryType enum values
- `packages/db/prisma.config.ts` - Prisma 7 config with datasource.url (Prisma 7 breaking change)
- `packages/db/prisma/migrations/20260331163450_init/migration.sql` - Initial schema migration
- `packages/db/src/index.ts` - PrismaClient singleton with Pool + PrismaPg adapter
- `packages/db/src/test-helpers.ts` - cleanDatabase, getTestPrisma, disconnectTestPrisma
- `apps/bot/package.json` - Teams SDK v2 deps declared, no botbuilder/teamsfx

## Decisions Made

- Used `prisma.config.ts` for Prisma 7 datasource URL instead of `url = env(...)` in schema — Prisma 7.6.0 removed `url` from datasource block in schema files; this is a breaking change from the plan's schema template
- Added `onlyBuiltDependencies` in `pnpm-workspace.yaml` for `@prisma/engines`, `esbuild`, `prisma` — required for Prisma generate/migrate to function in pnpm
- DATABASE_URL set to `postgresql://postgres@127.0.0.1:5432/briqs` — local PostgreSQL uses trust auth without password; `localhost` resolves to IPv6 causing connection failures

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Prisma 7 removed `url` from datasource block in schema.prisma**
- **Found during:** Task 2 (Prisma schema creation)
- **Issue:** Plan template included `url = env("DATABASE_URL")` in the datasource block, but Prisma 7.6.0 throws `P1012` error: "The datasource property `url` is no longer supported in schema files. Move connection URLs for Migrate to `prisma.config.ts`"
- **Fix:** Removed `url` from `schema.prisma` datasource block; created `prisma.config.ts` with `defineConfig({ datasource: { url: process.env.DATABASE_URL } })`; loaded via `import 'dotenv/config'`
- **Files modified:** `packages/db/prisma/schema.prisma`, `packages/db/prisma.config.ts` (new)
- **Verification:** `npx prisma generate` and `npx prisma migrate dev --name init` both succeed
- **Committed in:** `81f6551` (Task 2 commit)

**2. [Rule 1 - Bug] pnpm blocked Prisma/esbuild build scripts**
- **Found during:** Task 1 (pnpm install)
- **Issue:** pnpm 10.x requires explicit allowlist for packages that run install scripts; `@prisma/engines`, `esbuild`, `prisma` were blocked, preventing `prisma generate`
- **Fix:** Added `onlyBuiltDependencies` section to `pnpm-workspace.yaml` listing the three packages
- **Files modified:** `pnpm-workspace.yaml`
- **Verification:** `pnpm install` runs all three postinstall scripts without prompts
- **Committed in:** `dd21f73` (Task 1 commit)

**3. [Rule 1 - Bug] PostgreSQL localhost IPv6 connection failure**
- **Found during:** Task 2 (migration run)
- **Issue:** `packages/db/prisma/.env` template used `localhost` which resolved to `::1` (IPv6) causing GSSAPI auth failure; local PostgreSQL only accepts connections on `127.0.0.1`
- **Fix:** Updated `packages/db/prisma/.env` to `postgresql://postgres@127.0.0.1:5432/briqs` (no password — trust auth)
- **Files modified:** `packages/db/prisma/.env`
- **Verification:** `prisma migrate status` shows "Database schema is up to date!"
- **Committed in:** `81f6551` (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (Rule 1 - Bug x3)
**Impact on plan:** All three bugs were discovered-at-runtime breaking changes or environment-specific issues. Fixed inline. No scope creep. All acceptance criteria met.

## Issues Encountered

- Node 25.7.0 is installed (not in Prisma 7's officially supported list of 20.19+, 22.12+, 24.0+). Prisma still functions — the warning is non-fatal. .nvmrc pins 22 LTS for production use. Plan 02 onwards should be run with `nvm use` to ensure Node 22.

## Known Stubs

- `packages/services/src/index.ts` — comment-only stub: "Economy service layer — implemented in Plan 02". Plan 02 (economy service) will wire this.
- `packages/api/src/index.ts` — comment-only stub: "Shared types and Zod schemas". Will be populated as types are needed.
- `apps/bot/src/index.ts` — comment-only stub: "Bot entry point — implemented in Plan 03". Plan 03 (bot scaffold) will wire this.

These stubs are intentional scaffolding. Each has a specific future plan that will resolve them.

## Next Phase Readiness

- Plan 02 (economy service) can begin immediately — `@briqs/db` package is importable with full type safety, test helpers are ready, migration is applied
- All workspace packages resolve via `workspace:*` links
- No blockers

---
*Phase: 01-foundation*
*Completed: 2026-03-31*

## Self-Check: PASSED

- All 14 key files exist on disk
- Both task commits found: dd21f73 (Task 1), 81f6551 (Task 2)
- Migrations directory exists with 20260331163450_init
- Generated client directory exists at packages/db/src/generated/client
