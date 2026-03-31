<!-- GSD:project-start source:PROJECT.md -->
## Project

**Briq**

Briq is an appreciation platform that integrates into Microsoft Teams (v1) and allows people within a community to give each other small tokens of appreciation called briqs. A companion web application provides group administration and personal statistics. The platform redefines social status by making acts of kindness measurable and visible — without enabling comparison between individuals.

**Core Value:** Giving appreciation must be frictionless and spontaneous — if someone deserves a thank you, it should take one command and feel genuinely warm.

### Constraints

- **Platform:** Microsoft Teams Bot Framework for chat integration
- **Privacy:** No user can access another user's balance, history, or statistics under any circumstances
- **No competition mechanics:** No leaderboards, streaks, rankings, or comparative nudges — ever
- **No unsolicited nudges:** Platform never sends "you haven't given briqs today" or any reminder to give
- **Financial model:** At-cost billing, no margin, full financial transparency
- **Store threshold notifications:** Max once per day even if multiple thresholds crossed
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Critical Context: Bot Framework SDK is Retired
## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Node.js | 22 LTS | Bot server runtime | Microsoft's official recommended runtime for Teams SDK; LTS lifecycle aligns with project timeline |
| TypeScript | 5.x | Language | Official recommendation for all new Teams development; required for SDK type safety |
| `@microsoft/teams.apps` | 2.0.x (latest: 2.0.6) | Teams bot core | This is the new Teams SDK (released Nov 2025, formerly "Teams AI Library v2"). **The only non-deprecated SDK for new Teams bot development.** Replaces both Bot Framework SDK (archived) and TeamsFx (deprecated). Handles slash commands, message reactions, proactive messaging, Adaptive Cards, and SSO. |
| Next.js | 15.x | Web app framework | Industry standard for React-based admin dashboards; App Router provides clean server/client separation; excellent Prisma and NextAuth.js ecosystem fit |
| React | 19.x | Web app UI | Ships with Next.js 15; stable release with Server Components support |
| PostgreSQL | 16+ | Primary database | Relational model is correct for briq balances, transaction ledgers, group membership; ACID transactions prevent double-spend bugs; PostgreSQL 16 has excellent JSON support for Adaptive Card state |
| Prisma ORM | 7.x | Database access layer | Version 7 ships pure TypeScript (Rust engine removed), making it safe for Next.js serverless deployment; Prisma Migrate is the most reliable migration tooling in the TypeScript ecosystem |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@microsoft/teams.api` | 2.0.x | Microsoft Graph API client | Use when adding reactions to messages via Graph API; proactive bot installation; user profile lookups |
| `@microsoft/teams.cards` | 2.0.x | Adaptive Card builder | Use instead of raw JSON for building Adaptive Cards (DM notifications, praise summaries, status responses) |
| `@microsoft/teams.botbuilder` | 2.0.x | Bot Framework adapter compatibility shim | Only needed if integrating with existing Bot Framework infrastructure; not needed for greenfield |
| Auth.js (NextAuth.js) | 5.x (stable) | Web app authentication | v5 is the App Router-native version; has a first-class `MicrosoftEntraID` provider; replaces all previous NextAuth patterns |
| `@auth/prisma-adapter` | 1.x | Auth.js + Prisma session storage | Stores Auth.js sessions in PostgreSQL via Prisma; required for persistent admin sessions |
| shadcn/ui | latest (component registry) | UI component library | Not a traditional npm package — copy-paste components built on Radix UI primitives; gives accessible, themed components without vendor lock-in; standard choice for Next.js admin dashboards in 2025 |
| Tailwind CSS | 4.x | Styling | v4 removes tailwind.config.ts requirement; integrates natively with Next.js 15 and shadcn/ui |
| Zod | 3.x | Schema validation | Validate bot command inputs and web form data; integrates with React Hook Form and Prisma |
| React Hook Form | 7.x | Web form management | Pairs with Zod for admin configuration forms; minimal re-renders |
| Recharts | 2.x | Statistics charts | Lightweight, composable charts for the personal statistics dashboard; built for React |
| `dotenv` | 16.x | Environment configuration | Standard; required by Prisma 7 config pattern |
### Development Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| Microsoft 365 Agents Toolkit (VS Code extension) | Teams app scaffolding, local tunnel, app manifest management | The official toolkit for Teams development; handles ngrok tunnelling for local bot testing; manages app registration in Developer Portal |
| Dev Tunnels (built into toolkit) | Expose local bot server to Teams during development | Replaces manual ngrok setup; integrated into Agents Toolkit; required because Teams must reach your bot's HTTP endpoint |
| Developer Portal for Teams | App manifest management, bot registration | Web UI at https://dev.teams.microsoft.com; manages app packages, bot registrations, and permission scopes |
| Azure Bot Service (Azure Portal) | Bot channel registration | **Required** — Teams routes all bot messages through Azure Bot Service; you must register a bot resource in Azure even if hosting code elsewhere; use Single Tenant or User-Assigned Managed Identity type (multi-tenant registration was deprecated July 2025) |
| Prisma CLI | Database migrations | `npx prisma migrate dev` for local; `npx prisma migrate deploy` for production |
| tsx | TypeScript execution for scripts | Development-time script runner; faster than ts-node for one-off scripts |
| Vitest | Unit testing | Fast, native ESM support; works well with TypeScript; test bot command handlers in isolation |
## Installation
# Teams bot server
# Web app (Next.js)
# Web app dependencies
# shadcn/ui (interactive installer — run inside web app directory)
# Dev dependencies
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| `@microsoft/teams.apps` (Teams SDK v2) | Bot Framework SDK (`botbuilder`) | Never for new projects — Bot Framework SDK is archived and unsupported as of Dec 2025 |
| `@microsoft/teams.apps` (Teams SDK v2) | M365 Agents SDK | Only if you need multi-channel (Teams + Outlook + other M365 channels) in a single agent; overkill for Teams-only Briq |
| `@microsoft/teams.apps` (Teams SDK v2) | TeamsFx SDK | Never for new projects — TeamsFx is deprecated, community-only support until Sept 2026 |
| PostgreSQL + Prisma | MongoDB | PostgreSQL is correct for briq ledger (financial-ish data needs ACID transactions); MongoDB's document model would make balance integrity harder to guarantee |
| Prisma 7 | Drizzle ORM | Drizzle is faster and lighter for serverless; choose it if/when moving to edge deployment (Cloudflare Workers); Prisma 7's pure TypeScript engine makes the previous performance gap smaller |
| Next.js 15 | Remix / SvelteKit | Next.js has the most complete ecosystem for Auth.js + shadcn/ui + Prisma; no functional reason to switch for this scope |
| Auth.js v5 (NextAuth) | Clerk | Clerk is better DX for consumer apps; Auth.js is better for Microsoft Entra ID (enterprise SSO) integration with full control over session data — critical for tying Teams user IDs to web sessions |
| shadcn/ui + Tailwind | Chakra UI / MUI | shadcn/ui has zero runtime overhead (components are copied, not installed as a dependency); better for custom theming; MUI and Chakra add significant bundle weight |
| Azure App Service / Railway | Vercel (for bot) | Vercel serverless functions have cold start latency; Teams bot invocations must respond within 5 seconds or Teams shows an error; a long-running server is more reliable for bot hosting |
| Recharts | Chart.js / Victory | Recharts is built specifically for React component composition; others require imperative setup |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `botbuilder` npm package (Bot Framework SDK v4) | Archived December 2025, no security patches, no support tickets | `@microsoft/teams.apps` (Teams SDK v2) |
| `@microsoft/teamsfx` | Deprecated; community-only support until Sept 2026; new Microsoft tooling ignores it | `@microsoft/teams.apps` |
| Multi-tenant bot registration in Azure | Deprecated July 2025; new multi-tenant bot creation no longer supported | Single Tenant or User-Assigned Managed Identity bot type in Azure |
| Teams JS SDK (`@microsoft/teams-js`) for the bot server | This is the **client-side** SDK for tab/iframe apps running inside Teams; it is not for bot backends | `@microsoft/teams.apps` (server-side) |
| Storing briq balances in Redis only | Redis lacks ACID transactions; a network glitch during a `/give` command could result in debiting sender but not crediting recipient (lost briqs) | PostgreSQL with transactions for all balance mutations; Redis acceptable only as a read-through cache if needed for scale |
| TypeORM | Maintenance has slowed; known issues with complex relations and TypeScript strict mode; weaker migration tooling | Prisma 7 |
| Adaptive Cards JSON by hand | Error-prone; no type safety | `@microsoft/teams.cards` builder or a typed schema |
| Express session middleware with in-memory store | Doesn't survive server restarts; not viable for production | Auth.js v5 with `@auth/prisma-adapter` for persistent sessions |
## Stack Patterns by Component
- Use `@microsoft/teams.apps` with Express
- Register commands in the Teams app manifest under `commandLists`
- Handle slash commands via the SDK's command routing (pattern-matched activity handlers)
- Send proactive DMs by storing conversation references at install time, then calling `continueConversation()` from the bot adapter
- Add emoji reactions using `@microsoft/teams.api` (Graph API wrapper); reactions are in preview but functional
- Next.js 15 App Router with TypeScript
- Auth.js v5 with `MicrosoftEntraID` provider — users sign in with the same Microsoft account they use in Teams; this is how you link Teams user IDs to web sessions
- Prisma 7 + PostgreSQL for all data access
- shadcn/ui components throughout
- Server Components for data-fetching pages (statistics, admin list views)
- Client Components only where interactivity is needed (forms, live charts)
- Single PostgreSQL database shared by bot server and web app
- Bot server writes transactions; web app reads them
- Microsoft Entra App Registration is shared: one app registration drives both the Teams SSO (bot) and the web app OAuth sign-in (keeps user identity consistent)
## Version Compatibility
| Package | Compatible With | Notes |
|---------|-----------------|-------|
| `@microsoft/teams.apps` ^2.0.6 | Node.js 22 LTS | Teams SDK v2 requires Node 18+; Node 22 recommended |
| Next.js 15.x | React 19.x | React 19 ships with Next.js 15; do not mix React 18 |
| Prisma 7.x | `@prisma/adapter-pg` 7.x | Prisma 7 requires the new adapter pattern; `pg` driver must be installed separately |
| Auth.js v5 | Next.js 15 App Router | v5 was specifically rewritten for App Router; do not use v4 with Next.js 15 |
| Tailwind CSS 4.x | shadcn/ui latest | shadcn/ui updated to Tailwind v4 compatibility; confirm `npx shadcn@latest init` picks up v4 config |
| `@auth/prisma-adapter` 1.x | Prisma 7.x | Verify compatibility at install time — Prisma 7 changed the client generation path |
## Infrastructure Notes
## Sources
- [Microsoft Teams SDK Evolution - Fall 2025 (voitanos.io)](https://www.voitanos.io/blog/microsoft-teams-sdk-evolution-2025/) — SDK landscape, deprecation timeline, Teams SDK vs M365 Agents SDK guidance (MEDIUM confidence — community author, aligns with official docs)
- [Bots in Teams — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/build-a-bot) — Official confirmation: Teams AI Library renamed to Teams SDK; Bot Framework SDK deprecated; SDK selection guidance (HIGH confidence)
- [Teams SDK GitHub (microsoft/teams.ts)](https://github.com/microsoft/teams.ts) — Package names (`@microsoft/teams.apps`, `@microsoft/teams.api`, etc.), v2.0.6 release date March 2026 (HIGH confidence — official Microsoft repo)
- [Tools and SDKs to Build Teams App — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/build-and-test/tool-sdk-overview) — Official SDK overview including M365 Agents Toolkit (HIGH confidence)
- [Teams Message Reactions Bot Node.js Sample — Microsoft Learn](https://learn.microsoft.com/en-us/samples/officedev/microsoft-teams-samples/officedev-microsoft-teams-samples-bot-message-reaction-nodejs/) — Message reaction support confirmed in Teams bot samples (HIGH confidence)
- [Create a command menu for your bot — Microsoft Learn](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/create-a-bot-commands-menu) — Command menu via `commandLists` in app manifest (HIGH confidence)
- [Auth.js Microsoft Entra ID provider](https://authjs.dev/getting-started/providers/microsoft-entra-id) — Official Auth.js docs for Entra ID integration (HIGH confidence)
- [Node.js ORMs in 2025 — thedataguy.pro](https://thedataguy.pro/blog/2025/12/nodejs-orm-comparison-2025/) — Prisma 7 pure TypeScript engine change, ORM comparison (MEDIUM confidence — verified against Prisma official docs)
- [Drizzle vs Prisma 2026 — makerkit.dev](https://makerkit.dev/blog/tutorials/drizzle-vs-prisma) — ORM tradeoff analysis (MEDIUM confidence)
- [Bot Framework SDK archived — microsoft/botframework-sdk GitHub](https://github.com/microsoft/botframework-sdk) — Confirmed archive status (HIGH confidence)
- [Multi-tenant bot deprecation — Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5794421/authorization-denied-error-for-multi-tenant-bot-cl) — Multi-tenant bot creation deprecated after July 31, 2025 (HIGH confidence)
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
