# Pitfalls Research

**Domain:** Teams bot + peer appreciation platform with virtual currency
**Researched:** 2026-03-31
**Confidence:** HIGH (Teams pitfalls from official docs + verified sources; recognition platform pitfalls from multiple industry sources)

---

## Critical Pitfalls

### Pitfall 1: Building on Bot Framework SDK Instead of M365 Agents SDK

**What goes wrong:**
Starting the project on the Azure Bot Framework SDK (or TeamsFx) results in building on an archived, unsupported foundation. The Bot Framework SDK GitHub repository was archived in late 2024. Support tickets stopped being serviced after December 31, 2025. TeamsFx was officially deprecated September 2025 (support through September 2026). A rewrite becomes necessary before the platform reaches scale.

**Why it happens:**
Most Teams bot tutorials, Stack Overflow answers, and blog posts still reference the old SDK. The Microsoft documentation simultaneously covers both old and new SDKs without a clear "start here" directive. Developers trust search results without checking publication dates.

**How to avoid:**
Start on the Microsoft 365 Agents SDK from day one. It is the explicit successor to Bot Framework SDK and is designed for exactly this use case: multi-channel agents (Teams first, Slack/WhatsApp later in the Briq roadmap). The M365 Agents SDK supports C#, JavaScript, and Python. Verify: the official migration guide is at `learn.microsoft.com/en-us/microsoft-365/agents-sdk/bf-migration-guidance`.

**Warning signs:**
- Tutorial references `TeamsActivityHandler` from `botbuilder-teams` package (old SDK)
- Package.json contains `botbuilder` or `botframework-connector` as primary dependencies
- Code imports from `@microsoft/teamsfx`

**Phase to address:**
Phase 1 (foundation / bot scaffolding). The SDK choice must be locked before any bot logic is written.

---

### Pitfall 2: Teams Response Timeout Causing Duplicate Briq Awards

**What goes wrong:**
The Teams platform requires a bot HTTP response within 15 seconds (ideally 5). If the `/give` command handler performs database writes, sends a notification to the recipient, posts a response, and logs analytics synchronously in one request, it will occasionally time out. Teams then retries the request. The bot processes it again and awards briqs twice — a critical correctness failure for a currency system.

**Why it happens:**
The synchronous "do everything in the handler" pattern works perfectly in local testing where the database is fast. It fails intermittently in production under load or cold start conditions (serverless). The retry arrives with the same payload but no retry indicator, making it indistinguishable from a new request.

**How to avoid:**
Two defences are required together:
1. **Idempotency keys**: Every incoming activity has an `id` field. Store processed activity IDs in a deduplication table with a short TTL (e.g. 10 minutes). Before processing any state-mutating command, check this table. If already processed, return 200 immediately with a cached response.
2. **Respond first, act second**: Acknowledge the activity immediately with a `202 Accepted` or an instant provisional response ("Sending your briq..."), then perform database writes and recipient notification asynchronously via a background job/queue. Send the final confirmation via proactive messaging.

**Warning signs:**
- Command handler performs database writes before sending the HTTP 200 response
- No deduplication table or idempotency check in the codebase
- Tests only run against a fast local database (never simulate slow writes)

**Phase to address:**
Phase 1 (bot foundation). The idempotency pattern must be established before any currency-mutating commands are implemented.

---

### Pitfall 3: Proactive Messaging Failing Silently at the Critical "First Briq Received" Moment

**What goes wrong:**
The "first briq received" notification — identified as the single most critical UX moment in the project — relies on proactive messaging (the bot sending a message without a user initiating it). Proactive messaging requires a stored `conversationReference` for each user. If the bot has not yet had a conversation with a specific user in their personal scope, it cannot send them a direct message without additional Graph API permissions and pre-installation. The notification silently fails to deliver. The user never experiences the warm "aha moment". They become a passive non-participant.

**Why it happens:**
Developers test proactive messaging with accounts that already have the bot installed. In production, many users receive their first briq before ever having directly messaged the bot. The conversationReference does not yet exist for them.

**How to avoid:**
Either: (a) require org-wide installation by the Teams admin (so the bot is pre-installed for all users in personal scope — this is the most reliable path), or (b) use the Microsoft Graph API to proactively install the bot for a user before sending the first notification, which requires `TeamsAppInstallation.ReadWriteForUser.All` permission (requires admin consent). Design the admin onboarding flow around whichever approach is chosen. Never assume a conversationReference will exist.

**Warning signs:**
- Bot notification logic assumes `conversationReference` always exists in the database
- No admin pre-installation step in the onboarding documentation
- No error handling for "could not deliver notification" that triggers a fallback (e.g. in-channel mention)

**Phase to address:**
Phase 2 (notification architecture / onboarding flow). Must be solved before the first pilot user receives a briq.

---

### Pitfall 4: Privacy Violation Through Shared Group Context

**What goes wrong:**
The platform's strictest constraint is that no user can ever see another user's balance or history. In a multi-group scenario, a poorly designed query or API endpoint leaks this data. Common failure modes: an admin endpoint that returns all group member balances for display (intended for the admin UI) is inadvertently accessible to non-admins; a "group summary" query returns per-user breakdowns rather than aggregates; or a frontend component renders data from an API response that includes more fields than it displays (the unused fields are still in the DOM/network tab).

**Why it happens:**
Developers conflate "admin can see this" with "this data structure can exist on the wire." Data is often shaped server-side for convenience and filtered client-side — a pattern that is never safe for privacy-critical fields.

**How to avoid:**
Apply the principle of server-side data minimisation unconditionally: every API response must contain only the fields the requesting user is authorised to see for their own identity. No "extra fields that the frontend will ignore." Row-level security in the database should enforce this as a second layer. Write a test suite that logs in as User A and asserts that User B's balance, history, or stats never appear in any response.

**Warning signs:**
- API returns a full user object and the frontend picks out only the fields it needs
- Admin and user views share the same data-fetching service with filtering done in the UI layer
- No automated privacy tests (test as User A, assert no User B data anywhere in response)

**Phase to address:**
Phase 1 (data model and API design). Privacy constraints must be baked into the schema and access control from the first commit, not retrofitted.

---

### Pitfall 5: "Gamification Creep" Undermining the Anti-Competition Philosophy

**What goes wrong:**
Features that individually seem harmless accumulate into a competitive dynamic that contradicts Briq's core values. Examples: a daily summary that names who gave the most briqs; a streak counter ("You've given briqs 5 days in a row!"); a notification that says "You're in the top 10% of givers this week"; or even the store threshold notification phrased as "You're almost at the next reward tier!" Each of these is well-intentioned and present in competitor platforms, but together they recreate the comparison and competition mechanics Briq explicitly rejects.

**Why it happens:**
Engagement metrics (daily active users, streak retention, conversion rates) are standard product success measures. Product instincts trained on consumer apps reach for gamification patterns automatically. The constraint against competition is abstract until someone sees a specific example.

**How to avoid:**
Before implementing any notification, summary, or display feature, apply an explicit test: "Does this feature tell any user anything about how they compare to another user?" If yes, do not build it. Document this test as a written acceptance criterion for every feature that involves communication back to users. The daily community summary must be structured around collective totals and anonymised reasons — never individual attribution or rankings.

**Warning signs:**
- Feature spec includes words like "top," "streak," "rank," "most," "least," "compared to," or "average"
- Notification copy that references relative standing rather than absolute personal state
- Analytics dashboard that shows per-user breakdown visible to anyone other than that user

**Phase to address:**
Applies to every phase. Should be a standing item in every feature review. Establish the explicit test in Phase 1 documentation.

---

### Pitfall 6: Briq Supply Inflation from the Conversion Mechanic

**What goes wrong:**
The design states that converting received briqs to giveable briqs is at 1:1 with "no supply inflation." However, if the implementation does not atomically deduct from the received balance when adding to the giveable balance, race conditions or bugs create briqs from nothing. Separately: if the daily allocation system has any gap (e.g. cron job fails for a day, then double-allocates on catch-up), total supply becomes uncontrolled. In a small pilot these bugs are invisible; they become visible and trust-destroying when the store launches in v2.

**Why it happens:**
Currency mechanics seem simple in isolation. The invariant ("total briqs in circulation = sum of all allocations - sum of all expirations") is never written down as a testable assertion, so it is never verified.

**How to avoid:**
Model the briq economy as a ledger, not as balance fields. Every briq movement is a ledger entry (allocation, gift, conversion, expiry). The current balance is always computed from the ledger. This makes the invariant automatically testable: `sum(allocations) - sum(expirations) == sum(received_balances) + sum(giveable_balances)`. Write this as an automated assertion that runs on every test suite execution.

**Warning signs:**
- Balance tracked as a single integer field that is incremented/decremented in-place
- Conversion implemented as two separate UPDATE queries (not a transaction)
- No economy-invariant test in the test suite
- Daily allocation run by a cron job with no missed-run detection or idempotency guard

**Phase to address:**
Phase 1 (data model). Ledger architecture must be decided before any balance-mutating logic is written.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Balance as integer field (not ledger) | Simple schema, fast queries | Cannot audit transactions, invariant unverifiable, v2 store launch becomes rewrite | Never — ledger is not significantly more complex at start |
| Synchronous command handler (no queue) | Simpler code, easier to debug locally | Timeout-induced duplicate awards in production | Never for state-mutating commands; acceptable for read-only commands like `/status` |
| Skip idempotency checks in MVP | Faster initial build | First duplicate award in production destroys user trust in the currency | Never — idempotency is a one-time investment |
| Single-tenant bot registration only | Easier setup, no admin consent complexity | Cannot serve multiple pilot organisations without re-architecture | Acceptable only if confirmed single-org during entire v1 pilot |
| Hardcoding serviceUrl in bot config | One less config variable | Bot breaks for any organisation whose Teams instance uses a different service URL | Never — Teams documentation explicitly warns against this |
| Client-side privacy filtering | Less complex API layer | Any network interception reveals other users' data; client bugs leak data | Never — privacy constraints require server-side enforcement |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Teams message reactions (`messageReaction`) | Assuming reactions only arrive as `messageReaction` activity type | Also handle cases where they arrive as `message` type with `reactionsAdded`/`reactionsRemoved` fields; check both paths |
| Teams message reactions | Processing a reaction change as two separate events without deduplication | A reaction change fires remove + add in quick succession; deduplicate by user + message ID within a short window to avoid double-counting |
| Teams message reactions | Bot entering "typing..." state on every reaction | Treat `messageReaction` as an out-of-band event; return immediately without typing indicator |
| Teams proactive messaging | Using a hardcoded `serviceUrl` | Always use the `serviceUrl` from the incoming activity; it varies by tenant |
| Teams app installation | Assuming users have the bot in personal scope | Require org-wide admin installation, or use Graph API pre-installation before sending any proactive message |
| Teams multi-tenant | Creating new multi-tenant bot registrations post-July 2025 | Multi-tenant bot creation is deprecated; use single-tenant registration + M365 Agents SDK multi-channel approach |
| Teams admin consent | Building without testing the enterprise consent flow | Corporate IT departments often have "Do not allow user consent" set; test the full admin-consent path before any pilot |
| Daily cron (briq allocation) | Missing-run detection | Every allocation job run must be idempotent and record its execution; detect and alert on missed runs before users notice |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Loading full transaction history per balance display | `/status` becomes slow; admin panel times out | Store running balance as a materialised view updated by triggers, computed from ledger | ~500 active users with 30 days of history |
| Per-user database query on daily community summary generation | Summary job takes minutes on large groups | Aggregate in a single GROUP BY query; consider pre-computing daily totals in a summary table | Groups of ~100+ users |
| Emoji reaction fan-out in active channels | Every reaction in a busy channel triggers bot processing | Rate-limit reaction processing per message; ignore reactions on messages older than N hours | Channels with >50 active users during a busy day |
| Teams bot cold starts on serverless (Azure Functions Consumption plan) | First command of the day takes 8-12 seconds, hits Teams timeout | Use a dedicated compute plan (at minimum Basic App Service) or keep-warm pings | Any serverless deployment without warm-up strategy |
| Fetching user display names from Graph API on every notification | Notification latency grows; Graph API rate limits hit | Cache user display names with a reasonable TTL (e.g. 24 hours); batch lookups | Groups of ~50+ users generating concurrent notifications |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Not verifying Teams bot activity JWT | Any external actor can POST fake activities claiming to be Teams (fake `/give` commands, fake balances) | Validate the JWT on every incoming activity using the Bot Framework authentication middleware — this is non-optional |
| Admin web app without Teams identity binding | Admin creates groups and manages users without verifying they are the actual Teams tenant admin | Bind admin accounts to the Teams/Azure AD identity used to install the bot; do not allow standalone username/password admin accounts |
| Exposing briq ledger via unauthenticated endpoint | Attacker reads all transaction history for all users | Every API endpoint requires authentication; balance/history endpoints additionally verify the requesting user owns the data being returned |
| Self-giving (user sends briqs to themselves) | User inflates their own received balance for free | Server-side check: sender ID must not equal recipient ID; daily allocation deducted regardless of recipient to prevent workaround |
| Logging personal appreciation messages | Appreciation reasons are personal communications; logging them creates a data retention risk | Do not persist raw reason text in application logs; store only in the transaction record with appropriate data retention policy |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Generic appreciation reasons ("Great job!") not guided against | Recognition loses meaning; recipients feel acknowledged but not seen; engagement decays after 3-6 months | Prompt users with a reason field that encourages specificity; show example reasons during onboarding ("e.g. 'You stayed late to unblock our deploy'") |
| "First briq received" notification arrives in a generic bot message | The platform's highest-value moment feels like a system alert, not warmth | Design the notification as a distinct, warm, personal-feeling message; consider Adaptive Card with the sender's reason prominently displayed |
| Public `/praise` posting too frequently to the main group channel | Channel noise causes users to mute the bot; bot gets removed | `/praise` posts go to a dedicated appreciation channel (configured by admin), not the general channel |
| `/status` output revealing too much context (e.g. "0 given today") | Creates implicit pressure to give even when not warranted; contradicts no-nudge constraint | Show remaining daily allocation neutrally; avoid framing that implies an expected usage rate |
| Multi-group balance selection is a blocking prompt | Users with 2+ groups abandon mid-give because they have to choose a group first | Default to the group shared with the recipient (unambiguous case); only prompt when multiple shared groups exist |
| Onboarding that pushes the welcome message on first bot install but before any peers are in the group | User receives onboarding, has no one to give to, disengages | Trigger onboarding flow only after the group has at least 2 members; or frame the welcome around "when your group is ready" |

---

## "Looks Done But Isn't" Checklist

- [ ] **`/give` command:** Looks done when it sends a confirmation to the giver. Missing: recipient notification delivered; balance correctly deducted; idempotency guard in place; self-give blocked.
- [ ] **`/praise` command + reactions:** Looks done when reactions are counted. Missing: duplicate reaction events deduplicated; reaction removal handled; settlement summary posted after reaction window closes (not just accumulated forever).
- [ ] **Daily briq allocation:** Looks done when the cron job runs. Missing: idempotency (won't double-allocate if run twice); missed-run detection; allocation for newly added users who join mid-day.
- [ ] **Privacy:** Looks done when the UI only shows own data. Missing: API endpoints verified to not return other users' data; automated test suite asserting cross-user data isolation.
- [ ] **Multi-group support:** Looks done when a user can be in multiple groups. Missing: `/give` correctly identifies which group to deduct from; group disambiguation prompt only appears when ambiguous.
- [ ] **Daily community summary:** Looks done when it posts to a channel. Missing: anonymisation confirmed (no per-user attribution); minimum threshold respected (summary suppressed if activity is too low); posting time configured per group by admin.
- [ ] **Conversion mechanic:** Looks done when received briqs can become giveable briqs. Missing: atomic ledger transaction (not two separate updates); economy invariant test verifying no briqs were created or destroyed.
- [ ] **Proactive notification delivery:** Looks done when it works for the developer's own account. Missing: tested for a user who has never directly messaged the bot (conversationReference may not exist).
- [ ] **Teams app consent:** Looks done in a dev tenant with relaxed settings. Missing: tested against a tenant with enterprise IT consent policies ("Do not allow user consent").
- [ ] **Store threshold notification:** Looks done when it fires when balance crosses a threshold. Missing: rate-limiting to max once per day per user even if multiple thresholds crossed; suppressed if store is not yet live.

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Built on deprecated Bot Framework SDK | HIGH | Full rewrite of bot layer; M365 Agents SDK migration is not drop-in; business logic can be preserved but transport/handler layer must be rewritten |
| Discovered duplicate briq awards in production | MEDIUM | Audit ledger for duplicates using activity ID deduplication; issue corrective ledger entries with explanation to affected users; implement idempotency guard; restore trust with transparent communication |
| Privacy leak discovered (user A can see user B's data) | HIGH | Immediately revoke the leaking endpoint; notify all potentially affected users; audit all endpoints; may require regulatory notification depending on jurisdiction |
| Proactive messaging not working for users who haven't installed the bot | MEDIUM | Retroactively request admin to perform org-wide installation; backfill missed "first briq received" notifications; redesign future delivery to check conversationReference existence before attempting send |
| Economy inflation discovered (briqs created from bugs) | HIGH | Freeze conversions temporarily; audit full ledger; determine root cause; issue corrective entries; communicate transparently (this directly undermines the not-for-profit credibility of the platform) |
| SDK deprecation mid-project (M365 Agents SDK breaking changes) | MEDIUM | Build bot transport layer as an abstraction behind an interface from day one; this limits migration impact to the adapter layer rather than all business logic |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Wrong SDK (Bot Framework instead of M365 Agents) | Phase 1 — bot foundation | `package.json` contains `@microsoft/agents-sdk` or equivalent; no `botbuilder` dependency |
| Timeout + duplicate awards | Phase 1 — bot foundation | Load test `/give` with a slow database write (100ms delay injected); verify no duplicate ledger entries across 20 concurrent requests |
| Proactive messaging gap | Phase 2 — notification architecture | Test delivering notification to a fresh user account that has never messaged the bot in personal scope |
| Privacy violation | Phase 1 — data model and API | Automated test: log in as User A, call all endpoints, assert no User B data in any response body |
| Gamification creep | Every phase — feature review gate | Written checklist applied to every feature spec that involves communicating back to users |
| Economy inflation | Phase 1 — data model | Economy invariant test passes on every commit: `sum(allocations) - sum(expirations) == sum(all balances)` |
| Reaction event duplicates | Phase 2 — praise command | Integration test: fire `reactionsAdded` + `reactionsRemoved` for same user on same message in rapid succession; verify only net-1 briq awarded |
| Admin consent / enterprise deployment | Phase 3 — pilot onboarding | Tested against a tenant with "Do not allow user consent" policy before any pilot invitation is sent |
| Cold start timeouts | Phase 3 — infrastructure | Load test from cold state; p95 response time within 5 seconds |
| Generic appreciation reasons | Phase 2 — give command UX | User testing: can a first-time user understand what a good reason looks like without reading documentation? |

---

## Sources

- Microsoft Learn — Bot Framework SDK to M365 Agents SDK migration: https://learn.microsoft.com/en-us/microsoft-365/agents-sdk/bf-migration-guidance
- Andrew Connell (Voitanos) — Teams development own goals and SDK churn analysis: https://www.voitanos.io/blog/microsoft-teams-development-own-goals/
- Microsoft Learn — Proactive messaging in Teams: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/send-proactive-messages
- Microsoft Learn — Rate limiting for Teams bots: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/rate-limit
- Microsoft Learn — Manage long-running bot operations: https://learn.microsoft.com/en-us/azure/bot-service/bot-builder-howto-long-operations-guidance?view=azure-bot-service-4.0
- Microsoft Learn — Teams message reaction events: https://learn.microsoft.com/en-us/microsoftteams/platform/bots/how-to/conversations/subscribe-to-conversation-events
- Bonusly — Transparency and gaming the system in recognition programs: https://bonusly.com/post/transparency-gaming-the-system
- Guusto — Why recognition programs fail even with active users: https://blog.guusto.com/why-most-recognition-programs-fail-even-when-theyre-used
- NectarHR — 12 common employee recognition mistakes: https://nectarhr.com/blog/employee-recognition-mistakes
- All Digital Rewards — Pitfalls of peer recognition platforms: https://alldigitalrewards.com/blog/rethinking-peer-recognition-navigating-the-pitfalls-for-healthier-workplace-cultures/
- Bonusly — 5 peer-to-peer recognition ideas that fail: https://bonusly.com/post/5-peer-to-peer-recognition-ideas-prone-to-catastrophic-failure
- Microsoft Learn — Multi-tenant bot deprecation: https://learn.microsoft.com/en-us/answers/questions/2282177/what-impact-will-the-deprecation-of-multi-tenant-c
- Microsoft Learn — Teams apps permissions and consent: https://learn.microsoft.com/en-us/microsoftteams/app-permissions

---
*Pitfalls research for: Teams bot + peer appreciation platform with virtual currency (Briq)*
*Researched: 2026-03-31*
