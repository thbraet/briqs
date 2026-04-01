---
phase: 3
slug: public-appreciation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-01
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `bot/vitest.config.ts` (or "none — Wave 0 installs") |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | PRSE-01 | unit | `npx vitest run praise-command` | ❌ W0 | ⬜ pending |
| 03-01-02 | 01 | 1 | PRSE-02 | unit | `npx vitest run praise-card` | ❌ W0 | ⬜ pending |
| 03-01-03 | 01 | 1 | PRSE-03 | unit | `npx vitest run praise-dm-reject` | ❌ W0 | ⬜ pending |
| 03-02-01 | 02 | 1 | PRSE-04, PRSE-05 | unit | `npx vitest run reaction-handler` | ❌ W0 | ⬜ pending |
| 03-02-02 | 02 | 1 | PRSE-06 | unit | `npx vitest run reaction-dedup` | ❌ W0 | ⬜ pending |
| 03-02-03 | 02 | 1 | PRSE-07, PRSE-08 | unit | `npx vitest run reaction-allocation` | ❌ W0 | ⬜ pending |
| 03-03-01 | 03 | 2 | COMM-01, COMM-02 | unit | `npx vitest run settlement` | ❌ W0 | ⬜ pending |
| 03-03-02 | 03 | 2 | COMM-03 | unit | `npx vitest run praise-dm-summary` | ❌ W0 | ⬜ pending |
| 03-04-01 | 04 | 2 | COMM-04, COMM-05 | unit | `npx vitest run community-summary` | ❌ W0 | ⬜ pending |
| 03-05-01 | 05 | 1 | EMJI-01, EMJI-02, EMJI-03 | unit | `npx vitest run custom-emoji` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `bot/vitest.config.ts` — vitest configuration if not present
- [ ] `bot/tests/praise-command.test.ts` — stubs for PRSE-01, PRSE-02, PRSE-03
- [ ] `bot/tests/reaction-handler.test.ts` — stubs for PRSE-04 through PRSE-08
- [ ] `bot/tests/settlement.test.ts` — stubs for COMM-01, COMM-02, COMM-03
- [ ] `bot/tests/community-summary.test.ts` — stubs for COMM-04, COMM-05
- [ ] `bot/tests/custom-emoji.test.ts` — stubs for EMJI-01, EMJI-02, EMJI-03
- [ ] `bot/tests/helpers/` — shared test fixtures (mock Teams activities, mock Prisma client)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Praise card renders correctly in Teams | PRSE-02 | Adaptive Card visual rendering is Teams-client specific | Deploy to dev tenant, post `/praise @user for testing`, verify card layout in Teams desktop & mobile |
| Emoji reaction captured in Teams | PRSE-04 | Requires real Teams message reaction event | React with briq emoji on praise card in dev tenant, verify reaction recorded |
| DM notification arrives privately | PRSE-07, COMM-03 | Proactive messaging delivery requires Teams Bot Service | Check recipient's DM chat for summary after reaction window closes |
| Daily summary posts to channel | COMM-04 | Scheduled job + proactive channel posting | Wait for scheduled summary time, verify message appears in configured channel |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
