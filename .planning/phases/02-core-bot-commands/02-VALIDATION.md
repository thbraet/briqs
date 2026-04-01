---
phase: 2
slug: core-bot-commands
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-03-31
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.2 |
| **Config file** | `apps/bot/vitest.config.ts` |
| **Quick run command** | `cd apps/bot && pnpm test` |
| **Full suite command** | `pnpm --filter @briqs/bot test && pnpm --filter @briqs/services test` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @briqs/bot test`
- **After every plan wave:** Run `pnpm --filter @briqs/bot test && pnpm --filter @briqs/services test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

All tasks use `tdd="true"` — tests are created inline as part of the TDD red-green-refactor cycle within each task. No separate Wave 0 plan is needed.

| Task ID | Plan | Wave | Description | Requirement | Test Type | Automated Command | Test Strategy | Status |
|---------|------|------|-------------|-------------|-----------|-------------------|---------------|--------|
| 02-01-T1 | 01 | 1 | DB schema migration | GIVE-07 | migration | `npx prisma validate && npx prisma migrate status` | Prisma validate | pending |
| 02-01-T2 | 01 | 1 | Parser, DM, pending-selection | GIVE-04, GIVE-05 | unit | `pnpm --filter @briqs/bot test -- --run` | inline TDD | pending |
| 02-02-T1 | 02 | 2 | /give handler + notifications | GIVE-01 through GIVE-06, ONBD-02 through ONBD-06, INFO-04 | unit | `pnpm --filter @briqs/bot test -- --run give` | inline TDD | pending |
| 02-02-T2 | 02 | 2 | Wire /give into index.ts | GIVE-01 | compilation | `pnpm --filter @briqs/bot exec tsc --noEmit` | type check | pending |
| 02-03-T1 | 03 | 2 | /status handler | INFO-01, INFO-02 | unit | `pnpm --filter @briqs/bot test -- --run status` | inline TDD | pending |
| 02-03-T2 | 03 | 2 | /convert + /help handlers | ECON-05, INFO-03 | unit | `pnpm --filter @briqs/bot test -- --run "convert\|help"` | inline TDD | pending |
| 02-04-T1 | 04 | 3 | Install handler + welcome DM | ONBD-01 | unit | `pnpm --filter @briqs/bot test -- --run "install\|onboarding"` | inline TDD | pending |
| 02-04-T2 | 04 | 3 | Wire all handlers into index.ts | ONBD-02, ONBD-03 | compilation + integration | `pnpm --filter @briqs/bot exec tsc --noEmit && pnpm --filter @briqs/bot test -- --run` | type check + full suite | pending |

*Status: pending . green . red . flaky*

---

## Wave 0 Requirements

Not applicable — all plans use inline TDD (`tdd="true"` on tasks). Tests are created as part of each task's red-green-refactor cycle. No pre-existing test stubs are required.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| `install.add` fires for org-wide personal scope | ONBD-01 | Requires live Teams tenant with org-wide install | Deploy to dev tunnel -> install bot org-wide -> verify `install.add` with `conversationType === 'personal'` fires per user |
| DM delivery to real Teams user | GIVE-06 | Requires live Teams environment | Deploy to dev tunnel -> run `/give` -> verify recipient sees DM in Teams |
| 30-second nudge timing feels natural | ONBD-05 | Subjective UX timing | Deploy -> trigger first briq -> verify nudge arrives ~30s later, feels natural not jarring |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify (inline TDD creates tests within each task)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 not needed — inline TDD covers all test creation
- [x] No watch-mode flags
- [x] Feedback latency < 10s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
