# Phase 1: Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-31
**Phase:** 01-foundation
**Areas discussed:** Economy reset timing, Group & org hierarchy, Ledger entry metadata, Bot identity & tone

---

## Economy Reset Timing

### When should the daily briq allocation reset?

| Option | Description | Selected |
|--------|-------------|----------|
| Per-group timezone | Each group's admin sets a timezone. Reset at midnight in that timezone. | :heavy_check_mark: |
| Fixed UTC midnight | Everyone resets at same moment globally. Simplest but confusing for some timezones. | |
| Configurable per-group time | Admin sets both timezone AND reset hour. Most flexible but adds config complexity. | |

**User's choice:** Per-group timezone
**Notes:** None

### Multi-group reset behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Independent resets | Each group allocation resets at that group's midnight. | :heavy_check_mark: |
| Earliest reset wins | All allocations reset when first group hits midnight. | |

**User's choice:** Independent resets
**Notes:** None

### Mid-day join allocation

| Option | Description | Selected |
|--------|-------------|----------|
| Full allocation | New member gets full X briqs immediately. | :heavy_check_mark: |
| Prorated allocation | Fractional briqs based on hours remaining. | |
| Starts next day | No allocation until next reset. | |

**User's choice:** Full allocation
**Notes:** None

---

## Group & Organisation Hierarchy

### How should organisations and groups relate?

| Option | Description | Selected |
|--------|-------------|----------|
| Flat: org -> groups | Organisation contains groups, no deeper nesting. | :heavy_check_mark: |
| Nested: org -> group -> subgroup | Groups can contain subgroups. | |
| Fully flexible tree | Unlimited depth nesting. | |

**User's choice:** Flat: org -> groups
**Notes:** None

### Group limit per organisation

| Option | Description | Selected |
|--------|-------------|----------|
| No hard limit | Orgs can create as many groups as they want. | :heavy_check_mark: |
| Soft limit with warning | Warn admins at e.g. 50 groups. | |

**User's choice:** No hard limit
**Notes:** None

### Cross-org membership

| Option | Description | Selected |
|--------|-------------|----------|
| Multiple orgs allowed | User can be in groups across different organisations. | :heavy_check_mark: |
| Single org only | User belongs to one organisation. | |

**User's choice:** Multiple orgs allowed
**Notes:** None

### Daily allocation scope

| Option | Description | Selected |
|--------|-------------|----------|
| Per-group configurable | Each group admin sets X independently. | :heavy_check_mark: |
| Per-org, inherited | X set at org level, all groups inherit. | |

**User's choice:** Per-group configurable
**Notes:** None

---

## Ledger Entry Metadata

### Metadata richness

| Option | Description | Selected |
|--------|-------------|----------|
| Rich metadata | Amount, sender, recipient, group, timestamp, reason, type, source command, idempotency key. | :heavy_check_mark: |
| Minimal + separate tables | Lean ledger, details in separate table. | |
| Minimal only | Just core fields, no reason text. | |

**User's choice:** Rich metadata
**Notes:** None

### Immutability model

| Option | Description | Selected |
|--------|-------------|----------|
| Strictly append-only | No updates or deletes. Corrections via compensating entries. | :heavy_check_mark: |
| Soft-delete flag | Entries can be marked as voided. | |

**User's choice:** Strictly append-only
**Notes:** None

### Balance computation

| Option | Description | Selected |
|--------|-------------|----------|
| Computed from ledger | Balance = SUM of entries. Single source of truth. | :heavy_check_mark: |
| Materialized view + ledger | Balance cache updated per transaction. | |

**User's choice:** Computed from ledger
**Notes:** None

---

## Bot Identity & Tone

### Communication tone

| Option | Description | Selected |
|--------|-------------|----------|
| Warm & concise | Friendly but brief. Respects time while feeling human. | :heavy_check_mark: |
| Playful & expressive | More personality, more emoji, more celebration. | |
| Professional & minimal | Strictly informational. | |

**User's choice:** Warm & concise
**Notes:** None

### Bot name

| Option | Description | Selected |
|--------|-------------|----------|
| Briq | Same as platform name. Simple, recognisable. | :heavy_check_mark: |
| Briq Bot | Explicitly identifies as a bot. | |
| Custom persona name | Character name like 'Brix' or 'Briqi'. | |

**User's choice:** Briq
**Notes:** None

### Error message tone

| Option | Description | Selected |
|--------|-------------|----------|
| Warm but clear | Friendly phrasing with actionable guidance. | :heavy_check_mark: |
| Direct and functional | Clear and helpful, skip the warmth. | |

**User's choice:** Warm but clear
**Notes:** None

---

## Claude's Discretion

- Database table naming conventions and index strategy
- Exact monorepo package boundaries beyond the established structure
- Prisma schema organisation (single file vs split)
- Test framework configuration and CI pipeline setup
- Idempotency key generation strategy

## Deferred Ideas

None — discussion stayed within phase scope
