---
phase: 4
slug: web-application
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-01
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.2 (already in repo devDependencies) |
| **Config file** | `apps/web/vitest.config.ts` — Wave 0 installs |
| **Quick run command** | `pnpm --filter @briqs/web test` |
| **Full suite command** | `turbo run test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @briqs/web test`
- **After every plan wave:** Run `turbo run test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 04-01-01 | 01 | 1 | ADMN-01 | unit | `pnpm --filter @briqs/web test -- tests/actions/createGroup.test.ts` | ❌ W0 | ⬜ pending |
| 04-01-02 | 01 | 1 | ADMN-02 | unit | `pnpm --filter @briqs/web test -- tests/actions/addMember.test.ts` | ❌ W0 | ⬜ pending |
| 04-01-03 | 01 | 1 | ADMN-09 | unit | `pnpm --filter @briqs/web test -- tests/actions/goLive.test.ts` | ❌ W0 | ⬜ pending |
| 04-02-01 | 02 | 1 | DASH-01, DASH-02 | unit | (covered by `@briqs/services` tests — already passing) | ✅ existing | ⬜ pending |
| 04-02-02 | 02 | 1 | DASH-03 | unit | `pnpm --filter @briqs/web test -- tests/queries/givenHistory.test.ts` | ❌ W0 | ⬜ pending |
| 04-02-03 | 02 | 1 | DASH-04 | unit | `pnpm --filter @briqs/web test -- tests/queries/receivedHistory.test.ts` | ❌ W0 | ⬜ pending |
| 04-02-04 | 02 | 1 | DASH-05 | unit | `pnpm --filter @briqs/web test -- tests/api/privacyGuard.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/web/vitest.config.ts` — vitest configuration for Next.js app
- [ ] `apps/web/tests/` — test directory structure
- [ ] `apps/web/package.json` — needs `"test": "vitest run"` script and `@briqs/web` name
- [ ] Next.js scaffold — `apps/web` is currently empty (only `.gitkeep`)

*If none: "Existing infrastructure covers all phase requirements."*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Microsoft sign-in flow | ADMN-01 (auth) | Requires live Azure App Registration + Entra ID tenant | Sign in via Microsoft button; verify redirect to dashboard |
| Under 10 minutes setup | ADMN-08 | UX timing goal, not programmatically testable | Time wizard flow from sign-in to "Go Live" click |
| Auth.js v5 id mapping | DASH-05 (identity) | Requires live Microsoft OAuth to verify AAD Object ID flows through | Sign in; check that `session.user.id` matches Teams bot `User.id` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
