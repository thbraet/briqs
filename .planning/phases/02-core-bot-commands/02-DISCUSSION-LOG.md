# Phase 2: Core Bot Commands - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-31
**Phase:** 02-core-bot-commands
**Areas discussed:** Notification delivery, Response format, Multi-group selection, First-briq experience

---

## Notification Delivery

| Option | Description | Selected |
|--------|-------------|----------|
| Org-wide install | Admin pre-installs bot for all org members. Bot has conversation references for everyone from day one. | ✓ |
| On-demand install via Graph API | Bot installs itself for users via Graph API when needed. More complex, requires TeamsAppInstallation.ReadWriteForUser.All permission. | |
| Fallback chain | Try DM first; if no conversation reference, mention user in the group channel instead. | |

**User's choice:** Org-wide install
**Notes:** None

### DM Failure Handling

| Option | Description | Selected |
|--------|-------------|----------|
| Silent retry + log | Retry once after a short delay, log the failure for admin visibility. No public fallback. | ✓ |
| In-channel mention fallback | If DM fails, mention the recipient in the group channel with a generic message. | |
| Queue and retry later | Queue failed DMs and retry on a schedule. | |

**User's choice:** Silent retry + log
**Notes:** None

### Install Event

| Option | Description | Selected |
|--------|-------------|----------|
| Store on install event | Capture and persist conversation reference when Teams fires the install event. | ✓ |
| Store on first interaction | Only store when user first messages the bot. | |

**User's choice:** Store on install event
**Notes:** None

---

## Response Format

| Option | Description | Selected |
|--------|-------------|----------|
| Plain text everywhere | Simple text replies for all commands. Fits warm and concise tone. | ✓ |
| Adaptive Cards for rich responses | Structured cards for /status and /give. Plain text for /help and errors. | |
| Adaptive Cards only for multi-group | Plain text for single group, card table for multi-group /status. | |

**User's choice:** Plain text everywhere
**Notes:** None

### Multi-Group Status Format

| Option | Description | Selected |
|--------|-------------|----------|
| Stacked list | One block per group, stacked vertically. | ✓ |
| Inline compact | All groups on fewer lines, comma-separated. | |

**User's choice:** Stacked list
**Notes:** None

### Give Confirmation Format

| Option | Description | Selected |
|--------|-------------|----------|
| One-liner | "Done! Alice got 3 briqs" with reason on next line. | ✓ |
| Two-liner with remaining | Confirmation plus remaining balance. | |

**User's choice:** One-liner
**Notes:** None

---

## Multi-Group Selection

| Option | Description | Selected |
|--------|-------------|----------|
| Follow-up text prompt | Bot replies with numbered list showing group and remaining balance. User replies with number. | ✓ |
| Adaptive Card buttons | Bot sends Adaptive Card with group buttons. | |
| Inline syntax | User specifies group in command syntax. | |

**User's choice:** Follow-up text prompt
**Notes:** None

### Group Memory

| Option | Description | Selected |
|--------|-------------|----------|
| Always ask | Always show the group picker when multiple groups match. Predictable, no hidden state. | ✓ |
| Remember last group | Default to last-used group with switch hint. | |
| You decide | Leave to Claude's discretion. | |

**User's choice:** Always ask
**Notes:** None

---

## First-Briq Experience

| Option | Description | Selected |
|--------|-------------|----------|
| Warm multi-line message | Distinct multi-line message with celebratory header, sender info, and welcome note. | ✓ |
| Adaptive Card celebration | Rich Adaptive Card with celebratory header and "Give your first briq" button. | |
| Same format, warmer words | Same text format as regular notifications but with warmer copy. | |

**User's choice:** Warm multi-line message
**Notes:** None

### 30-Second Nudge Content

| Option | Description | Selected |
|--------|-------------|----------|
| Giving focus only | Focus on encouraging giving. No store mention (deferred to v2). | ✓ |
| Giving + store tease | Mention giving AND hint at future store per requirements. | |
| Minimal one-liner | Ultra-brief one-liner. | |

**User's choice:** Giving focus only
**Notes:** None

### Welcome DM

| Option | Description | Selected |
|--------|-------------|----------|
| Brief warm intro | Short message: what briqs are, daily allocation, /give suggestion, /help pointer. No tutorial. | ✓ |
| Guided first action | Prompts them to try /give right now with a suggested recipient. | |
| You decide | Leave to Claude's discretion. | |

**User's choice:** Brief warm intro
**Notes:** None

---

## Claude's Discretion

- Exact copy/wording for all messages
- /help command content and ordering
- Command parsing strategy
- Error message specifics
- First-briq detection state mechanism
- Conversation reference storage schema
- 30-second delay implementation
