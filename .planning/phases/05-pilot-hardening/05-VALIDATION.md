---
phase: 5
slug: pilot-hardening
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-02
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `vitest.smoke.config.ts` (Wave 0 creates) |
| **Quick run command** | `npx vitest run --config vitest.smoke.config.ts` |
| **Full suite command** | `npx vitest run && npx vitest run --config vitest.smoke.config.ts` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --config vitest.smoke.config.ts`
- **After every plan wave:** Run `npx vitest run && npx vitest run --config vitest.smoke.config.ts`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | SC-1 Admin consent | smoke | `npx vitest run --config vitest.smoke.config.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | SC-2 Response latency | load | `npx autocannon ...` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | SC-3 DM fallback | smoke | `npx vitest run --config vitest.smoke.config.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | SC-4 Production tests | smoke | `npx vitest run --config vitest.smoke.config.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.smoke.config.ts` — smoke test configuration targeting production-like env
- [ ] `tests/smoke/admin-consent.smoke.test.ts` — admin consent flow stubs
- [ ] `tests/smoke/dm-fallback.smoke.test.ts` — DM queue fallback stubs
- [ ] `tests/smoke/economy-invariant.smoke.test.ts` — economy invariant + privacy stubs
- [ ] `autocannon` load test script for SC-2

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Admin consent in restrictive tenant | SC-1 | Requires real Azure tenant with "Do not allow user consent" policy | 1. Configure test tenant 2. Navigate to admin consent URL 3. Complete consent as Cloud App Admin 4. Verify bot appears in Enterprise Applications |
| Cold-start latency under real Teams | SC-2 | Requires deployed bot with real Teams message routing | 1. Deploy to Railway 2. Let instance idle 3. Send command from Teams 4. Measure response time |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
