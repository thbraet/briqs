---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Slack Integration
status: defining-requirements
stopped_at: null
last_updated: "2026-04-02T07:11:15.520Z"
last_activity: 2026-04-02
progress:
  total_phases: 5
  completed_phases: 5
  total_plans: 19
  completed_plans: 19
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-02)

**Core value:** Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.
**Current focus:** Planning next milestone (v2.0 — Slack integration)

## Current Position

Phase: Not started (defining requirements)
Plan: —
Status: Defining requirements
Last activity: 2026-04-02 — Milestone v2.0 started

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: —
- Trend: —

*Updated after each plan completion*
| Phase 01-foundation P01 | 35 | 2 tasks | 22 files |
| Phase 01-foundation P02 | 12 | 2 tasks | 13 files |
| Phase 01-foundation P03 | 9 | 3 tasks | 17 files |
| Phase 02-core-bot-commands P01 | 4 | 2 tasks | 9 files |
| Phase 02-core-bot-commands P02 | 3 | 2 tasks | 3 files |
| Phase 02-core-bot-commands P03 | 13 | 2 tasks | 6 files |
| Phase 02-core-bot-commands P04 | 2 | 2 tasks | 4 files |
| Phase 03-public-appreciation P01 | 4 | 2 tasks | 10 files |
| Phase 03-public-appreciation P03 | 3 | 2 tasks | 4 files |
| Phase 03-public-appreciation P02 | 2 | 1 tasks | 2 files |
| Phase 03-public-appreciation P04 | 6 | 2 tasks | 4 files |
| Phase 04-web-application P01 | 12 | 2 tasks | 49 files |
| Phase 04-web-application P02 | 4 | 2 tasks | 11 files |
| Phase 04-web-application P04 | 3 | 1 tasks | 7 files |
| Phase 05-pilot-hardening P01 | 3 | 1 tasks | 5 files |
| Phase 05-pilot-hardening P02 | 2 | 2 tasks | 7 files |
| Phase 05-pilot-hardening P03 | 6 | 2 tasks | 8 files |
| Phase 05-pilot-hardening P04 | 3 | 1 tasks | 5 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Pre-Phase 1]: Use `@microsoft/teams.apps` v2 — only non-deprecated SDK; `botbuilder` archived Dec 2025, TeamsFx deprecated Sep 2025
- [Pre-Phase 1]: Ledger model (not mutable balance fields) — prevents supply inflation; economy invariant is testable
- [Pre-Phase 1]: Idempotency keys on all state-mutating commands — Teams retries are indistinguishable from new requests
- [Pre-Phase 1]: Bot on persistent compute (Azure App Service or Railway), NOT Vercel serverless — Teams requires <5s response; cold starts on consumption plans exceed this
- [Pre-Phase 1]: Monorepo (pnpm workspaces + Turborepo) with apps/bot, apps/web, packages/services, packages/db, packages/api
- [Phase 01-foundation]: Prisma 7 datasource url moved to prisma.config.ts — breaking change in Prisma 7.6.0; url no longer supported in schema.prisma datasource block
- [Phase 01-foundation]: pnpm onlyBuiltDependencies required for prisma/esbuild build scripts — pnpm 10.x blocks install scripts by default; allowlist added to pnpm-workspace.yaml
- [Phase 01-foundation]: Economy invariant includes convert_in on left side: totalAllocated + totalConvertIn = totalGiven + totalExpired + remaining
- [Phase 01-foundation]: Give entries store recipientId on both debit and credit halves; balance queries must filter amount<0 or amount>0 to distinguish sides
- [Phase 01-foundation]: Economy invariant test moved to @briqs/services to avoid circular workspace dependency (db→services→db)
- [Phase 01-foundation]: node-cron v4 API: named import for ScheduledTask type, no 'scheduled' option in TaskOptions (tasks start immediately)
- [Phase 01-foundation]: tsconfig.json must exclude test files + vitest.config.ts must set include/exclude to prevent dist/ compiled test files from polluting vitest runs
- [Phase 01-foundation]: Turborepo 2.x: turbo.json 'pipeline' field renamed to 'tasks'
- [Phase 02-core-bot-commands]: DATABASE_URL for Prisma CLI resolved from packages/db/prisma/.env for local development
- [Phase 02-core-bot-commands]: sendDm takes app as parameter (not imported from index.ts) enabling clean unit test injection
- [Phase 02-core-bot-commands]: PendingCommand.recipientId/recipientName are optional — convert command handlers don't need to provide recipient fields
- [Phase 02-core-bot-commands]: SendFn typed as Promise<any> to be compatible with Teams SDK send() returning Promise<SentActivity>
- [Phase 02-core-bot-commands]: executeGive extracted as private function shared by handleGive and handleGroupSelection
- [Phase 02-core-bot-commands]: Nudge race-condition guard: re-query nudgeSentAt inside setTimeout before sending to prevent double-fire
- [Phase 02-core-bot-commands]: executeConvert exported separately from handleConvert to enable Plan 04 group-selection reply handler to complete multi-group conversions without re-parsing
- [Phase 02-core-bot-commands]: activity: any in handleInstall — Teams SDK conversationType branded type incompatible with plain string; consistent with give.ts pattern
- [Phase 02-core-bot-commands]: SendFn cast in index.ts — SDK send() returns Promise<SentActivity>; cast at call-site avoids changing all command signatures
- [Phase 02-core-bot-commands]: Welcome DM sent via app.send(conversationId,...) directly in handleInstall — install event already carries conversationId
- [Phase 03-public-appreciation]: computeGiveableBalance exported from ledger.ts (not duplicated) — DRY; praise.ts imports it directly
- [Phase 03-public-appreciation]: Praise parser requires 'for' + non-empty reason per UI-SPEC; returns null if missing — guard is in parser
- [Phase 03-public-appreciation]: recordReactionBriq creates PraiseReaction optimistically then checks balance — reaction always recorded even when no briq credited
- [Phase 03-public-appreciation]: settleExpiredPraises returns count (not void) to enable cron handler logging; internally consumed
- [Phase 03-public-appreciation]: summaryTime HH:mm parsed with parseInt to strip leading zeros for valid cron expressions
- [Phase 03-public-appreciation]: postCommunitySummary uses 23-hour window for double-post guard to handle clock drift without missing a day
- [Phase 03-public-appreciation]: addCard type key is 'adaptive' not 'adaptiveCard' — matches CardAttachmentTypes in @microsoft/teams.api
- [Phase 03-public-appreciation]: vitest mocks for new-able SDK classes require constructor functions inside mockImplementation, not arrow functions
- [Phase 03-public-appreciation]: TextColor in @microsoft/teams.cards is a closed union without 'Subtle' — use 'Light' for muted text styling
- [Phase 03-public-appreciation]: Teams SDK v2 catch-all activity handler pattern: app.on('activity') with activity.type guard for messageReaction events — no named route exists
- [Phase 03-public-appreciation]: initScheduler accepts App instance to pass bot context to all Phase 3 schedulers (settlement poller and community summary)
- [Phase 04-web-application]: MicrosoftEntraID uses issuer URL not tenantId prop — OIDCUserConfig does not accept tenantId; use issuer: https://login.microsoftonline.com/TENANT_ID/v2.0
- [Phase 04-web-application]: shadcn/ui v4 (shadcn@4.1.2) uses @base-ui/react instead of @radix-ui — asChild prop does not exist on SheetTrigger or other components
- [Phase 04-web-application]: Custom SidebarNav Client Component used instead of shadcn sidebar — simpler for fixed 240px UI-SPEC layout; uses next-auth/react signOut() for client-side sign out
- [Phase 04-web-application]: @base-ui/react Select onValueChange type is (string | null) — handler must guard against null; differs from standard Radix UI Select
- [Phase 04-web-application]: buildHistoryQuery extracted to lib/history.ts for unit testability — pure function, no Prisma dependency; route builds typed where clauses independently to avoid complex Prisma type casting
- [Phase 04-web-application]: Admin layout calls notFound() not redirect() for non-admins — D-12: do not confirm admin pages exist
- [Phase 04-web-application]: verifyAdmin() helper queries DB on each server action call — no session-level caching of role
- [Phase 05-pilot-hardening]: flushPendingMessages stops on first failure to preserve message ordering
- [Phase 05-pilot-hardening]: Health endpoint uses node:http createServer on HEALTH_PORT (default PORT+1) to avoid Teams SDK port conflicts
- [Phase 05-pilot-hardening]: sendDm queues immediately on missing conversation reference — no conv ref means no delivery attempt possible
- [Phase 05-pilot-hardening]: Smoke tests use separate SMOKE_DATABASE_URL not DATABASE_URL — prevents accidental production writes through app layer
- [Phase 05-pilot-hardening]: Load test targets /health not /api/messages — avoids HMAC signature requirement; health is accurate proxy for bot HTTP capacity
- [Phase 05-pilot-hardening]: fileParallelism: false in smoke vitest config — tests share DB; concurrent runs cause race conditions in idempotency test cleanup
- [Phase 05-pilot-hardening]: anchor + buttonVariants() for styled links in base-ui (no asChild) — matches Phase 4 decision
- [Phase 05-pilot-hardening]: Consent callback does not persist consentGrantedAt — schema lacks field; ?consent=success redirect suffices for pilot
- [Phase 05-pilot-hardening]: railway.toml omits healthcheckPath — Teams SDK owns PORT and does not expose custom route registration; Railway falls back to TCP health check
- [Phase 05-pilot-hardening]: vercel.json uses repo root as Vercel project root with Turborepo filter — simpler than apps/web root with relative path hacks

### Research Flags (action required before phase planning)

- Phase 2: Graph API proactive bot installation — verify `TeamsAppInstallation.ReadWriteForUser.All` admin consent flow and org-wide pre-install pattern before design begins
- Phase 3: Emoji reaction events in Teams SDK v2 — verify `messageReaction` vs embedded `message` activity structure before implementation
- Phase 5: Enterprise tenant admin consent flow — validate against a restrictive dev tenant before scheduling pilot

### Open Design Questions

- Daily allocation amount (X briqs/day) — left open for pilot calibration; schema must support per-group configurable value
- Praise reaction window duration — must be configurable per group; decision needed before Phase 3
- Org-wide install vs Graph API pre-install for proactive DMs — product/policy decision needed before Phase 2 design

### Pending Todos

None yet.

### Blockers/Concerns

None yet.

## Session Continuity

Last session: 2026-04-02T05:12:34.059Z
Stopped at: Completed 05-04-PLAN.md
Resume file: None
