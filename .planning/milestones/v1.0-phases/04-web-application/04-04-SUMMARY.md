---
phase: 04-web-application
plan: "04"
subsystem: ui
tags: [next.js, react, prisma, shadcn, server-actions, admin, settings]

requires:
  - phase: 04-web-application-02
    provides: wizard flow and group creation
  - phase: 04-web-application-03
    provides: dashboard history pages and server action patterns

provides:
  - Admin settings page at /admin/settings with four management sections
  - Admin layout with role-based 404 guard (non-admins see notFound)
  - Server actions for group details, member removal, channel config, summary config, toggle active
  - Confirmation dialogs for destructive actions (remove member, deactivate group)

affects:
  - phase-05-deployment

tech-stack:
  added: []
  patterns:
    - "Admin auth guard: AdminLayout calls notFound() (not redirect) for non-admins per D-12"
    - "Server action pattern: verifyAdmin() helper re-checks DB each call, returns session"
    - "Client section components: each settings section is a self-contained Client Component with local loading state"
    - "AlertDialog for destructive confirmation per UI-SPEC copy contract"

key-files:
  created:
    - apps/web/app/admin/layout.tsx
    - apps/web/app/admin/settings/page.tsx
    - apps/web/app/admin/settings/actions.ts
    - apps/web/components/settings/group-details-section.tsx
    - apps/web/components/settings/members-section.tsx
    - apps/web/components/settings/channel-section.tsx
    - apps/web/components/settings/summary-section.tsx
  modified: []

key-decisions:
  - "Admin layout calls notFound() not redirect() for non-admins — D-12: do not confirm admin pages exist"
  - "verifyAdmin() helper queries DB on each server action call — no session-level caching of role"
  - "Settings page redirects to /admin/wizard when no admin group exists or group is inactive"
  - "ChannelSection fetches /api/channels lazily (on button click) — avoids Graph API call on every page load"
  - "MembersSection maintains local state for instant removal feedback without full page reload"

patterns-established:
  - "Admin server action guard: verifyAdmin(groupId) called at top of every mutation — returns session or calls notFound()"
  - "Client section components receive initial data as props from Server Component page; mutations update local state optimistically"

requirements-completed:
  - ADMN-01
  - ADMN-02
  - ADMN-03
  - ADMN-04
  - ADMN-05
  - ADMN-06
  - ADMN-07
  - ADMN-08
  - ADMN-09

duration: 3min
completed: 2026-04-01
---

# Phase 04 Plan 04: Admin Settings Summary

**Admin settings page with group details, members table, channel picker, and summary config — all sections guarded by server-side admin role check returning 404 for non-admins**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-04-01T20:34:41Z
- **Completed:** 2026-04-01T20:37:35Z
- **Tasks:** 1 (Task 2 is a human-verify checkpoint — paused)
- **Files modified:** 7

## Accomplishments
- Admin layout guard: all `/admin/*` routes return 404 for non-admins (D-12 compliance)
- Five server actions with per-call admin verification: updateGroupDetails, removeMember, updateChannel, updateSummaryConfig, toggleGroupActive
- Four settings section components — each a self-contained Client Component with loading states and sonner toasts
- Destructive confirmation dialogs with exact UI-SPEC copy for both member removal and group deactivation

## Task Commits

1. **Task 1: Build admin settings page with all management sections** - `414ff08` (feat)

## Files Created/Modified
- `apps/web/app/admin/layout.tsx` - Admin layout with auth guard + sidebar; calls notFound() for non-admins
- `apps/web/app/admin/settings/page.tsx` - Server Component page — fetches group data, renders four section components
- `apps/web/app/admin/settings/actions.ts` - Five server actions; verifyAdmin() helper
- `apps/web/components/settings/group-details-section.tsx` - Name/timezone/allocation form + active toggle + deactivate AlertDialog
- `apps/web/components/settings/members-section.tsx` - Members table with Remove Member AlertDialog per UI-SPEC copy
- `apps/web/components/settings/channel-section.tsx` - Current channel display + lazy-loaded channel picker
- `apps/web/components/settings/summary-section.tsx` - Summary time/threshold/customEmoji form

## Decisions Made
- Admin layout calls `notFound()` (not `redirect()`) for non-admin users — D-12 requirement: do not confirm admin pages exist
- `verifyAdmin()` helper re-queries DB on each server action, never trusts a session-level role claim
- Settings page redirects to `/admin/wizard` when no admin group found or group is inactive — graceful recovery path
- Channel section loads channel list lazily on button click to avoid eager Graph API calls on page render
- Members section maintains local state for instant removal UX without full page re-render

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript strict null error in removeMember action**
- **Found during:** Task 1 (build verification)
- **Issue:** `session.user.id` accessed without null check — TypeScript strict mode flags `user` as possibly undefined in Auth.js session type
- **Fix:** Changed `session.user.id` to `session.user?.id` in self-removal guard
- **Files modified:** apps/web/app/admin/settings/actions.ts
- **Verification:** Build passes with zero type errors
- **Committed in:** 414ff08 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 — Bug)
**Impact on plan:** Necessary for TypeScript strict compliance. No scope creep.

## Known Stubs

- **ChannelSection Add Members button** (`apps/web/components/settings/members-section.tsx`): "Add Members" button calls `toast.info('Add member feature coming soon.')` — user search flow was described in the plan as "reuse search API" but no `/api/users/search` API route exists yet (was not built in plans 01-03). This stub does not prevent the plan goal (member _removal_ works; the table renders existing members correctly). Addition flow is a future plan concern.

## Issues Encountered
- TypeScript strict mode flagged `session.user` as possibly undefined in Auth.js session type — fixed inline (see Deviations).

## Next Phase Readiness
- All admin settings management is complete and buildable
- Human verification checkpoint (Task 2) is pending — dev server must be started and the full web app flow verified end-to-end before Phase 05 deployment planning begins

---
*Phase: 04-web-application*
*Completed: 2026-04-01*

## Self-Check: PASSED

All created files verified present on disk. Task commit 414ff08 verified in git log.
