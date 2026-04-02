---
phase: 5
slug: pilot-hardening
status: draft
nyquist_compliant: true
wave_0_complete: n/a
created: 2026-04-02
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `vitest.smoke.config.ts` (created in Plan 02, Task 1) |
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

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | Status |
|---------|------|------|-------------|-----------|-------------------|--------|
| 01-T1 | 01 | 1 | SC-3 DM fallback | unit | `pnpm --filter @briqs/bot test` | pending |
| 02-T1 | 02 | 2 | SC-4a, SC-4b, SC-4c | smoke | `pnpm test:smoke` | pending |
| 02-T2 | 02 | 2 | SC-2 (partial) | load | `pnpm --filter @briqs/bot load-test` | pending |
| 03-T1 | 03 | 2 | SC-1 | file check | `ls apps/web/lib/consent.ts apps/web/app/api/consent/callback/route.ts` | pending |
| 03-T2 | 03 | 2 | SC-1 | build | `pnpm --filter @briqs/web build` | pending |
| 04-T1 | 04 | 2 | SC-1, SC-2 | file check | `ls apps/bot/railway.toml apps/bot/Dockerfile` | pending |
| 04-T2 | 04 | 2 | all | human-verify | Human reviews deployment configs | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

Wave 0 is not applicable for this phase. The smoke test infrastructure (vitest.smoke.config.ts, test files) is created as Plan 02 deliverables, not prerequisites. All wave-1 and wave-2 tasks have their own `<automated>` verify commands that do not depend on pre-existing test scaffolds.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Admin consent in restrictive tenant | SC-1 | Requires real Azure tenant with "Do not allow user consent" policy | 1. Configure test tenant 2. Navigate to admin consent URL 3. Complete consent as Cloud App Admin 4. Verify bot appears in Enterprise Applications |
| Full Teams command latency under load | SC-2 | Load test targets /health endpoint (proxy metric); real Teams latency includes HMAC validation, SDK parsing, DB queries | 1. Deploy to Railway 2. Send multiple commands from Teams concurrently 3. Measure response time in Teams UI 4. Confirm responses arrive within 5 seconds |
| Authenticated cross-user privacy test | SC-4b (partial) | Requires SMOKE_SESSION_TOKEN env var with valid Auth.js session cookie; test skips with warning when not set | 1. Set SMOKE_SESSION_TOKEN 2. Run `pnpm test:smoke` 3. Verify privacy.test.ts authenticated test runs (not skipped) |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify commands
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No watch-mode flags
- [x] Feedback latency < 15s
- [x] `nyquist_compliant: true` set in frontmatter
- [x] Wave 0 marked as n/a (smoke tests are deliverables, not prerequisites)

**Approval:** pending
