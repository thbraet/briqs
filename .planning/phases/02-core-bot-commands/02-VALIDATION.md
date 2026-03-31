---
phase: 2
slug: core-bot-commands
status: draft
nyquist_compliant: false
wave_0_complete: false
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

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | GIVE-01 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-01-02 | 01 | 1 | GIVE-02 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-01-03 | 01 | 1 | GIVE-03 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-01-04 | 01 | 1 | GIVE-04 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-01-05 | 01 | 1 | GIVE-05 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-01-06 | 01 | 1 | GIVE-06 | unit (mock app.send) | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-01-07 | 01 | 1 | GIVE-07 | unit | `pnpm --filter @briqs/bot test -- give-parser` | ❌ W0 | ⬜ pending |
| 02-02-01 | 02 | 1 | ECON-05 | unit | `pnpm --filter @briqs/bot test -- convert` | ❌ W0 | ⬜ pending |
| 02-02-02 | 02 | 1 | INFO-01 | unit | `pnpm --filter @briqs/bot test -- status` | ❌ W0 | ⬜ pending |
| 02-02-03 | 02 | 1 | INFO-02 | unit | `pnpm --filter @briqs/bot test -- status` | ❌ W0 | ⬜ pending |
| 02-02-04 | 02 | 1 | INFO-03 | unit | `pnpm --filter @briqs/bot test -- help` | ❌ W0 | ⬜ pending |
| 02-02-05 | 02 | 1 | INFO-04 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-03-01 | 03 | 2 | ONBD-01 | unit (mock app.send + prisma) | `pnpm --filter @briqs/bot test -- install` | ❌ W0 | ⬜ pending |
| 02-03-02 | 03 | 2 | ONBD-02 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-03-03 | 03 | 2 | ONBD-03 | unit | `pnpm --filter @briqs/bot test -- give` | ❌ W0 | ⬜ pending |
| 02-03-04 | 03 | 2 | ONBD-04 | unit (mock) | `pnpm --filter @briqs/bot test -- onboarding` | ❌ W0 | ⬜ pending |
| 02-03-05 | 03 | 2 | ONBD-05 | unit (fake timers) | `pnpm --filter @briqs/bot test -- onboarding` | ❌ W0 | ⬜ pending |
| 02-03-06 | 03 | 2 | ONBD-06 | unit | `pnpm --filter @briqs/bot test -- onboarding` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/bot/src/commands/__tests__/give.test.ts` — stubs for GIVE-01 through GIVE-07, ONBD-02, ONBD-03, INFO-04
- [ ] `apps/bot/src/commands/__tests__/status.test.ts` — stubs for INFO-01, INFO-02
- [ ] `apps/bot/src/commands/__tests__/convert.test.ts` — stubs for ECON-05
- [ ] `apps/bot/src/commands/__tests__/help.test.ts` — stubs for INFO-03
- [ ] `apps/bot/src/commands/__tests__/install.test.ts` — stubs for ONBD-01
- [ ] `apps/bot/src/notifications/__tests__/onboarding.test.ts` — stubs for ONBD-04, ONBD-05, ONBD-06
- [ ] `apps/bot/src/parsing/__tests__/give-parser.test.ts` — stubs for GIVE-07 and parser edge cases
- [ ] DB migration: `packages/db/prisma/schema.prisma` additions for `UserConversation` and `GroupMembership.hasReceivedFirstBriq`
- [ ] Prisma migration: `npx prisma migrate dev --name add_conversation_refs`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| `install.add` fires for org-wide personal scope | ONBD-01 | Requires live Teams tenant with org-wide install | Deploy to dev tunnel → install bot org-wide → verify `install.add` with `conversationType === 'personal'` fires per user |
| DM delivery to real Teams user | GIVE-06 | Requires live Teams environment | Deploy to dev tunnel → run `/give` → verify recipient sees DM in Teams |
| 30-second nudge timing feels natural | ONBD-05 | Subjective UX timing | Deploy → trigger first briq → verify nudge arrives ~30s later, feels natural not jarring |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
