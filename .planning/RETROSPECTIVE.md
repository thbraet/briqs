# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.0 — MVP

**Shipped:** 2026-04-02
**Phases:** 5 | **Plans:** 19 | **Tasks:** 35

### What Was Built
- Immutable briq ledger with SUM-based balances, idempotency, and economy invariant
- Full Teams bot: /give, /status, /convert, /help, /praise with emoji reactions, settlement, community summaries
- Warm onboarding: first-briq moment, 30-second nudge, group-personalised welcome DMs
- Admin web panel: Auth.js SSO, 5-step wizard, settings pages, structural privacy enforcement
- Personal dashboard: balance cards, group switcher, infinite-scroll history
- Pilot hardening: DM queue fallback, smoke/load tests, admin consent flow, Railway + Vercel deployment config

### What Worked
- **Wave-based parallel execution** — Phase 5 Wave 2 ran two plans simultaneously, halving wall-clock time
- **TDD-driven plans** — Tests written before implementation caught integration issues early (especially economy invariant)
- **Worktree isolation** — Parallel executor agents never conflicted on files
- **Summary spot-checks** — Catching classifyHandoffIfNeeded false failures via SUMMARY existence checks prevented unnecessary reruns
- **Immutable ledger decision** — Made economy correctness provable rather than testable; invariant test is the single most valuable test in the codebase

### What Was Inefficient
- **Phase 3 worktree merge gap** — Plan 04 commits were created on a worktree branch but not merged to master, requiring manual cherry-pick during verification. Worktree agents need clearer merge-back instructions.
- **ROADMAP tracking drift** — Phase 3 showed 3/4 plans and "In Progress" even after all 4 summaries existed. The `phase complete` CLI didn't run for Phase 3 because verification found gaps first. Tracking artifacts should update independently of verification status.
- **Phase 4 displayName type error** — addMembers server action passes vitest (mocked Prisma) but fails `next build` (real tsc). Tests should include a build step for typed ORM code.
- **System user seed oversight** — Every test file creates the 'system' user in beforeEach, masking that no production path creates it. Integration checker caught this, but it should have been caught during Phase 1 verification.

### Patterns Established
- Economy invariant test as a mandatory regression gate across all phases
- Structural privacy enforcement (session.user.id only, never URL params) rather than authorization checks
- Pending-selection state machine pattern for multi-step bot interactions
- Server actions with `verifyAdmin()` guard on every call (not just layout-level checks)

### Key Lessons
1. **Worktree agents must merge back to the working branch** — spot-check for SUMMARY existence is necessary but not sufficient; verify commits are on the expected branch
2. **Include `tsc --noEmit` or `next build` in verification** for any phase touching typed ORM code — vitest with mocks doesn't catch type mismatches
3. **Integration checker should run between phases, not just at milestone end** — the system user seed and scheduler notification gaps could have been caught after Phase 1 and Phase 4 respectively
4. **Bot-web IPC is a fundamental architecture gap** — the bot and web app share a database but have no event channel. Any feature requiring the web app to notify the bot (scheduler, cache invalidation) will hit this wall. Consider adding a lightweight event bus for v2.

### Cost Observations
- Model mix: ~20% opus (planning, verification), ~80% sonnet (execution, research)
- Sessions: ~6 sessions across 3 days
- Notable: 1M context window (Opus 4.6) eliminated the need for /clear between phases — orchestrator context stayed under 15% throughout

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Key Change |
|-----------|--------|-------|------------|
| v1.0 | 5 | 19 | Initial project — established all GSD patterns |

### Cumulative Quality

| Milestone | Tests | LOC | Key Quality Gate |
|-----------|-------|-----|-----------------|
| v1.0 | 181 | 21,600 | Economy invariant + structural privacy |

### Top Lessons (Verified Across Milestones)

1. Immutable data models make correctness provable — invest in invariant tests early
2. Parallel agent execution with worktree isolation is reliable but merge-back needs explicit protocol
3. Integration checks between phases catch architectural gaps that unit tests miss
