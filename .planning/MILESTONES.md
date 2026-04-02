# Milestones

## v1.0 MVP (Shipped: 2026-04-02)

**Phases completed:** 5 phases, 19 plans, 35 tasks

**Key accomplishments:**

- pnpm workspace monorepo with Turborepo, Prisma 7 ledger schema (5 models, 7 EntryTypes, idempotency constraint), and applied PostgreSQL migration
- SUM-based ledger service with TDD: recordGive/Allocation/Expiry/Conversion + balance queries + economy invariant (31 tests, all passing)
- Teams SDK v2 App entry point with stub command routing, per-group timezone cron scheduler using node-cron v4, and full Phase 1 test suite passing via turbo
- UserConversation DB model + give-parser + DM retry utility + pending-selection state machine with give/convert discriminator
- /give handler with multi-group selection, first-briq warm DM, and 30-second one-time nudge — wired into bot index.ts
- Three tested command handlers: /status with per-group balance display, /convert with multi-group PendingCommand reuse, /help with static command list
- install.add event handler storing UserConversation references and sending group-personalised welcome DMs, with all four Phase 2 commands wired into a complete bot message router
- PraiseMessage/PraiseReaction/SummaryLog schema migrated with Prisma, praise command parser, and atomic praise/reaction service functions using Serializable transactions and idempotency keys
- Static Adaptive Card praise command with emoji-reaction briq distribution — all 10 edge cases handled (DM rejection, syntax guard, balance check, window guard, self-reaction, duplicate, exhausted reactor), 22 tests passing
- 1. [Rule 1 - Bug] summaryTime cron expression leading zeros
- Phase 3 integration complete: /praise routes to handlePraise, messageReaction catch-all dispatches to handlePraiseReaction, and initScheduler now starts the settlement poller and community summary schedulers at bot startup
- Next.js 15 app scaffolded in Turborepo monorepo with Auth.js v5 Microsoft Entra ID SSO, Prisma migration adding Auth.js tables + MemberRole, shadcn/ui initialized, and role-aware sidebar dashboard shell with Vitest test infrastructure
- Personal dashboard with balance cards (32px display numbers), group switcher with URL persistence, cursor-paginated history API with structural privacy enforcement, and infinite-scroll given/received pages — all 14 unit tests passing
- One-liner:
- Admin settings page with group details, members table, channel picker, and summary config — all sections guarded by server-side admin role check returning 404 for non-admins
- PendingMessage queue for failed DMs with flush-on-interaction delivery and /health endpoint for Railway deployment
- Vitest smoke test suite (economy invariant, privacy boundary, idempotency) and autocannon load test against /health endpoint, covering SC-2, SC-4a, SC-4b, SC-4c
- Microsoft Entra admin consent URL helper, consent callback route with CSRF validation, deployment page with connectivity check and DM delivery health, and sidebar "Deploy to Teams" nav with pending count indicator
- Railway + Vercel deployment config with multi-stage Dockerfile, TCP health check strategy, and complete environment variable documentation for both services

---
