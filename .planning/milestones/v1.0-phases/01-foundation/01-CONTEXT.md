# Phase 1: Foundation - Context

**Gathered:** 2026-03-31
**Status:** Ready for planning

<domain>
## Phase Boundary

SDK selection, ledger data model, economy infrastructure, and monorepo skeleton. The monorepo, correct Teams SDK, and briq ledger are operational — the economy is correctly modelled and protected against supply inflation and duplicate awards from day one.

</domain>

<decisions>
## Implementation Decisions

### Economy Reset Timing
- **D-01:** Daily allocation resets at midnight in the group's configured timezone (per-group timezone, not UTC)
- **D-02:** Each group's allocation resets independently — a user in multiple groups with different timezones sees each group reset at its own midnight
- **D-03:** A user joining a group mid-day receives the full daily allocation immediately (not prorated, not deferred to next day)

### Group & Organisation Hierarchy
- **D-04:** Flat hierarchy: organisation → groups (no nested subgroups). MGRP-03 ("unlimited subgroups") is interpreted as unlimited groups per org
- **D-05:** No hard limit on groups per organisation — practical limits come from admin effort, not the system
- **D-06:** A user can belong to groups across multiple organisations (e.g., consultant in Company X and Company Y). Each org's groups are fully isolated
- **D-07:** Daily allocation amount (X) is configurable per-group — each group admin sets X independently

### Ledger Entry Metadata
- **D-08:** Rich metadata per ledger entry: amount, sender, recipient, group, timestamp, reason text, transaction type (give/praise/convert/allocation/expiry), source command, and idempotency key
- **D-09:** Strictly append-only ledger — no updates, no deletes. Corrections are new compensating entries (e.g., 'reversal' type)
- **D-10:** Balance is computed from ledger entries (SUM), not maintained as a separate cached value. Single source of truth. Cache can be added later if needed

### Bot Identity & Tone
- **D-11:** Bot is named "Briq" in Teams — same as the platform name
- **D-12:** Warm and concise tone — friendly but brief. "Done! Alice got 3 briqs!" not "Great news! Your briqs have been successfully delivered!"
- **D-13:** Error messages maintain the warm tone with actionable guidance — "You've used all your briqs for today — they refresh at midnight!"

### Claude's Discretion
- Database table naming conventions and index strategy
- Exact monorepo package boundaries beyond the established structure
- Prisma schema organisation (single file vs split)
- Test framework configuration and CI pipeline setup
- Idempotency key generation strategy

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` — Foundation requirements (FOUND-01 through FOUND-04), Economy requirements (ECON-01 through ECON-04, ECON-06, ECON-07), Multi-group requirements (MGRP-01 through MGRP-03)

### Project Context
- `.planning/PROJECT.md` — Core values, constraints (privacy, no competition mechanics, no unsolicited nudges), key decisions
- `.planning/ROADMAP.md` §Phase 1 — Success criteria, dependency chain

### Technology Stack
- `CLAUDE.md` §Technology Stack — Teams SDK v2 packages, Prisma 7, PostgreSQL, Node 22 LTS, monorepo structure with pnpm workspaces + Turborepo

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- No existing code — greenfield project

### Established Patterns
- Monorepo structure decided: `apps/bot`, `apps/web`, `packages/services`, `packages/db`, `packages/api` (from STATE.md pre-phase decisions)
- TypeScript throughout (CLAUDE.md)
- Prisma 7 with `@prisma/adapter-pg` for database access

### Integration Points
- Teams SDK v2 (`@microsoft/teams.apps`) connects to Azure Bot Service
- Shared PostgreSQL database between bot and web app
- Single Microsoft Entra App Registration for both bot and web app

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

*Phase: 01-foundation*
*Context gathered: 2026-03-31*
