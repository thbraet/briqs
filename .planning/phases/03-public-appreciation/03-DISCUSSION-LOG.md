# Phase 3: Public Appreciation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-01
**Phase:** 03-public-appreciation
**Areas discussed:** Praise card format, Reaction settlement, Community summary, Custom emoji setup

---

## Praise Card Format

| Option | Description | Selected |
|--------|-------------|----------|
| Adaptive Card (Recommended) | Richer visual — structured praise with initiator, recipient, reason, and live reaction count. Stands out in chat. | ✓ |
| Plain text | Consistent with all Phase 2 responses. Simple but may get lost in channel noise. | |

**User's choice:** Adaptive Card
**Notes:** The one place where visual emphasis is warranted.

| Option | Description | Selected |
|--------|-------------|----------|
| Static card (Recommended) | Card shows initiator, recipient, and reason. Reaction count only appears in settlement DM. | ✓ |
| Live updating count | Card refreshes to show count as reactions come in. More engaging but creates visible counter. | |

**User's choice:** Static card
**Notes:** Consistent with no-competition philosophy.

| Option | Description | Selected |
|--------|-------------|----------|
| Initiator + recipient + reason (Recommended) | Clean, focused on the appreciation moment. | ✓ |
| Add a personal note field | More expressive but adds complexity. | |
| Minimal — recipient + reason only | Loses social modeling effect. | |

**User's choice:** Initiator + recipient + reason

| Option | Description | Selected |
|--------|-------------|----------|
| Friendly redirect (Recommended) | Warm explanation of why praise is for group channels. | ✓ |
| Suggest /give instead | Redirects to existing private option. | |
| You decide | Claude picks copy during implementation. | |

**User's choice:** Friendly redirect

---

## Reaction Settlement

| Option | Description | Selected |
|--------|-------------|----------|
| Time-based cutoff (Recommended) | Configurable duration after praise posted. Clean, predictable. | ✓ |
| End-of-day cutoff | Reactions count until group's daily reset time. | |
| No explicit window | Reactions always count. No final summary. | |

**User's choice:** Time-based cutoff

| Option | Description | Selected |
|--------|-------------|----------|
| 4 hours (Recommended) | Long enough for async teams, short enough to feel timely. | ✓ |
| 1 hour | Quick settlement. May miss async team members. | |
| 24 hours | Full day. Delayed gratification. | |

**User's choice:** 4 hours default, admin-configurable per group.

| Option | Description | Selected |
|--------|-------------|----------|
| Silently ignored (Recommended) | Late reaction gives no briq, no notification. Simplest. | ✓ |
| Private DM to late reactor | Informative but could feel naggy. | |
| You decide | Claude picks during implementation. | |

**User's choice:** Silently ignored

| Option | Description | Selected |
|--------|-------------|----------|
| Initiator gives 1 briq automatically (Recommended) | Praising = giving. Costs 1 briq from initiator's daily allocation. | ✓ |
| Initiator gives nothing | /praise just starts the card. Initiator can react separately. | |
| You decide | Claude picks based on feel. | |

**User's choice:** Initiator gives 1 briq automatically

---

## Community Summary

| Option | Description | Selected |
|--------|-------------|----------|
| Narrative style (Recommended) | Celebratory, ambient, reads like a warm newsletter. | ✓ |
| Stats card | Adaptive Card with structured stats. | |
| Minimal one-liner | Ultra-simple, loses storytelling. | |

**User's choice:** Narrative style

| Option | Description | Selected |
|--------|-------------|----------|
| Show reason text only (Recommended) | Include reason strings, strip all names. | ✓ |
| Paraphrase reasons | Rephrase to remove identifying context. | |
| No reasons shown | Just the total count. | |

**User's choice:** Show reason text only, strip names.

| Option | Description | Selected |
|--------|-------------|----------|
| No summary posted (Recommended) | Skip entirely below threshold. Silence is fine. | ✓ |
| Post a shorter message | Still posts something on quiet days. | |

**User's choice:** No summary posted

| Option | Description | Selected |
|--------|-------------|----------|
| All briqs combined (Recommended) | Total includes private /give and public /praise. | ✓ |
| Only /praise briqs | Summary only reflects public praise activity. | |

**User's choice:** All briqs combined

---

## Custom Emoji Setup

| Option | Description | Selected |
|--------|-------------|----------|
| Custom emoji on card, any reaction counts (Recommended) | Card shows custom emoji, but any reaction counts as 1 briq. Avoids UX friction. | ✓ |
| Only custom emoji counts | Only the exact custom emoji reaction counts. Cleaner intent but more friction. | |
| You decide | Claude picks based on Teams SDK capabilities. | |

**User's choice:** Any reaction counts

| Option | Description | Selected |
|--------|-------------|----------|
| Store in Group model, admin sets via web panel in Phase 4 (Recommended) | Add customEmoji field now, admin writes it in Phase 4. | ✓ |
| Bot command for now | Temporary /set-emoji command, replaced in Phase 4. | |
| You decide | Claude picks storage approach. | |

**User's choice:** Store in Group model, Phase 4 web panel writes it.

---

## Claude's Discretion

- Exact Adaptive Card layout and styling
- Exact copy for all DM messages (settlement, exhausted allocation, DM rejection)
- Settlement scheduling mechanism
- Name-stripping approach for reason anonymisation
- Praise message tracking data model
- Community summary copy and formatting

## Deferred Ideas

None — discussion stayed within phase scope
