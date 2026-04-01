# Phase 4: Web Application - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-01
**Phase:** 04-web-application
**Areas discussed:** Admin setup flow, Dashboard content & style, Navigation & role separation, Identity & access model

---

## Admin Setup Flow

### Setup experience

| Option | Description | Selected |
|--------|-------------|----------|
| Guided wizard | Step-by-step flow: create group -> add users -> pick channel -> configure summary -> set emoji -> review checklist. Progress bar shows where you are. | ✓ |
| Dashboard with task cards | Landing page shows setup tasks as cards. Admin completes them in any order. | |
| Individual settings pages | Traditional settings layout with sidebar sections. Admin navigates freely. | |

**User's choice:** Guided wizard
**Notes:** Best approach for hitting the 10-minute setup target (ADMN-08).

### Day-to-day management

| Option | Description | Selected |
|--------|-------------|----------|
| Settings pages | After wizard completes, admin lands on traditional settings layout. Wizard is first-time only. | ✓ |
| Re-enter wizard | Admin re-runs wizard to change settings. No separate settings view. | |
| You decide | Claude picks the approach. | |

**User's choice:** Settings pages

### Adding users

| Option | Description | Selected |
|--------|-------------|----------|
| Search by name/email | Admin types a name or email, autocomplete searches org's Microsoft directory. | |
| Bulk import from Teams | Admin selects a Teams channel or team, all members imported at once. | |
| You decide | Claude picks the most practical approach. | ✓ |

**User's choice:** You decide (Claude's discretion)

### Pre-launch checklist (ADMN-09)

| Option | Description | Selected |
|--------|-------------|----------|
| Review page with toggle | Final wizard step shows summary of all settings with green checkmarks. 'Go Live' button activates the group. | ✓ |
| Modal confirmation | Pop-up dialog listing all configured items. | |
| You decide | Claude designs the checklist. | |

**User's choice:** Review page with toggle

---

## Dashboard Content & Style

### Visual richness

| Option | Description | Selected |
|--------|-------------|----------|
| Clean cards + history list | Balance cards at top, chronological history list below. Minimal charts. Warm and concise tone. | ✓ |
| Charts + analytics feel | Balance cards plus line charts for trends. Weekly/monthly views. Data dashboard feel. | |
| Minimal text-only | Just numbers and a transaction list. Ultra-simple. | |

**User's choice:** Clean cards + history list

### History time range

| Option | Description | Selected |
|--------|-------------|----------|
| All time with scroll | Full history with infinite scroll. No date filter for v1. | ✓ |
| Filterable by period | Date range picker: 7d, 30d, 90d, all time. | |
| You decide | Claude picks the balance. | |

**User's choice:** All time with scroll

### History layout

| Option | Description | Selected |
|--------|-------------|----------|
| Two tabs: Given / Received | Separate tabs keep it clear. Maps to DASH-03 and DASH-04. | ✓ |
| Combined timeline | Single chronological list with icons distinguishing given vs received. | |
| You decide | Claude picks. | |

**User's choice:** Two tabs: Given / Received

### Multi-group handling

| Option | Description | Selected |
|--------|-------------|----------|
| Group switcher at top | Dropdown or tab bar to switch between groups. Everything filters to selected group. | ✓ |
| All groups combined | Aggregate balance across all groups with expandable breakdown. | |
| You decide | Claude picks. | |

**User's choice:** Group switcher at top

---

## Navigation & Role Separation

### Admin vs user experience

| Option | Description | Selected |
|--------|-------------|----------|
| Single app, role-based nav | One app, one URL. Admins see extra nav items alongside dashboard. | ✓ |
| Separate admin section | Distinct /admin path with own layout. | |
| Separate apps entirely | Admin panel as different deployment/subdomain. | |

**User's choice:** Single app, role-based nav

### Navigation style

| Option | Description | Selected |
|--------|-------------|----------|
| Sidebar | Left sidebar with nav items. Collapsible on mobile. shadcn/ui sidebar components. | ✓ |
| Top nav with tabs | Horizontal nav bar. Simpler but less room for growth. | |
| You decide | Claude picks. | |

**User's choice:** Sidebar

### Entry experience

| Option | Description | Selected |
|--------|-------------|----------|
| Straight to sign-in | Root URL shows Microsoft sign-in. No marketing page. Users come from Teams. | ✓ |
| Simple landing first | Brief hero section with 'Sign in with Microsoft' button. | |
| You decide | Claude picks. | |

**User's choice:** Straight to sign-in

---

## Identity & Access Model

### Admin role model

| Option | Description | Selected |
|--------|-------------|----------|
| Group creator is admin | Person who creates group is its admin. Can transfer later. No org-level hierarchy for v1. | ✓ |
| Org-level admin | One or more org admins manage all groups. More enterprise-like. | |
| Both levels | Org admin + per-group admins. Most flexible, most complex. | |

**User's choice:** Group creator is admin

### Unauthorized access response

| Option | Description | Selected |
|--------|-------------|----------|
| 404 page | Return 404 — don't confirm resource exists. Prevents information leakage. | ✓ |
| 403 with message | Return permission denied. Confirms resource exists. | |
| Redirect to own dashboard | Silently redirect. No error shown. | |

**User's choice:** 404 page

### Identity linking strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Match on AAD Object ID | Auth.js returns AAD object ID. Bot stores this as User.id. Automatic match. | ✓ |
| Match on email | Match on email address. Less reliable — emails can change. | |
| You decide | Claude picks. | |

**User's choice:** Match on AAD Object ID

### Non-member sign-in

| Option | Description | Selected |
|--------|-------------|----------|
| Sign in but see empty state | Valid Microsoft account can sign in. No group = friendly empty state. Allows admins to create first group. | ✓ |
| Block sign-in for non-members | Only group members can sign in. | |
| You decide | Claude picks. | |

**User's choice:** Sign in but see empty state

---

## Claude's Discretion

- User-adding approach in admin wizard (search, bulk import, or both)
- Exact wizard step UI and progress bar design
- Sidebar nav item labels and icons
- Empty state illustrations and copy
- Settings page layout and field grouping
- Mobile responsive breakpoints
- Loading states and error handling UX
- Exact card design for balance display

## Deferred Ideas

None — discussion stayed within phase scope
