# Feature Research

**Domain:** Peer appreciation / social recognition platform (Teams-integrated)
**Researched:** 2026-03-31
**Confidence:** HIGH (core feature set), MEDIUM (nuanced anti-features), HIGH (differentiators based on deliberate platform philosophy)

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Give appreciation via chat command | Recognition must live where work lives; switching context kills adoption | LOW | `/give` command; immediate delivery is non-negotiable |
| Recipient notification | If giving feels like shouting into a void, givers stop | LOW | Private DM to recipient with sender name + reason + amount |
| Personal balance / allocation view | Users need to know how many briqs they have to give | LOW | `/status` command; daily allocation + lifetime received |
| Daily briq allocation (replenishing) | All major platforms (HeyTaco: 5 tacos/day, Bonusly: monthly allowance) establish a "give budget" pattern | LOW | Expires daily; no rollover prevents hoarding |
| Admin panel for group configuration | Organisations need someone to configure channels, users, and cadence | MEDIUM | Web app; group creation, user management, channel wiring |
| Personal history / statistics | Users want to see their own arc of giving and receiving | MEDIUM | Web app personal dashboard; own history only — never another user's |
| Help command | New users won't read docs; in-context help is mandatory | LOW | `/help` lists all commands with examples |
| Multi-group support | Teams users commonly belong to multiple departments or projects | MEDIUM | Balance scoped per group; prompt to select group when giving across shared membership |
| Graceful error handling | Wrong syntax, insufficient balance, unrecognised user — all need clear responses | LOW | Bot replies with friendly correction, not cryptic failure |
| Onboarding / welcome message | Cold-start problem: new installs die silently without activation | MEDIUM | Welcome DM on first install; guided first `/give` nudge |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required by convention, but core to Briq's identity.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| /praise command with emoji-reaction settlement | Public group appreciation with organic amplification; emoji reactions become micro-giving acts — unique to Briq | HIGH | Post in channel; reaction count × 1 briq gifted at settlement; summary posted after |
| Daily anonymous community summary | Creates warmth without embarrassing individuals; surfaces the culture temperature of a group without enabling comparison | MEDIUM | Anonymised reasons + total briqs; minimum threshold to avoid posting empty days; posted to a dedicated channel |
| Conversion mechanic (received → giveable) | Rewarding generosity with capacity to give more is philosophically coherent and supply-safe; no other platform examined does this | MEDIUM | `/convert` command; 1:1 conversion; no supply inflation because received briqs come from others' daily allocations |
| Privacy-first architecture | No user can ever see another's balance, history, or stats — genuinely rare; most platforms make everything visible for "social" effect | LOW (policy) / MEDIUM (implementation) | Privacy as a hard constraint, not a setting |
| First-briq-received moment | The single most critical activation event — if it feels warm and personal, passive users become active givers; most platforms treat this as a notification not an experience | MEDIUM | Delayed second nudge after first receive; copy crafted for warmth |
| No gamification, ever | Most platforms default to leaderboards, streaks, badges; research confirms these erode intrinsic motivation and create exclusion; Briq's absence of these is a principled differentiator | LOW (by omission) | Leaderboards, streaks, rankings, comparative nudges: permanently excluded |
| Custom briq emoji per group | Personalises the platform to each community's identity; low-effort delight | LOW | Teams supports custom emoji; surfaced as admin config option |
| Store threshold notification (infrastructure) | Communicates future value without building store complexity in v1; plants anticipation | LOW | Max once/day; fires when received balance crosses a configurable threshold |
| Values/reason tagging (future-ready) | Platforms like Kudos and HeyTaco Taco Tags show this is increasingly expected; Briq's reasons field is already text-free-form but can be extended to structured tagging later | LOW (defer tagging UI) | Free-form reason in v1; structured tags in v2 after pilot data on how people actually write reasons |
| Not-for-profit / at-cost transparency | No competitor operates on this model; appeals to mission-driven organisations who distrust commercial incentives in culture tools | N/A (business model, not feature) | Surfaces in onboarding copy and admin billing view |

### Anti-Features (Things to Deliberately NOT Build)

Features that are common in the category but actively harmful to Briq's mission.

| Feature | Why Requested | Why Problematic | What to Do Instead |
|---------|---------------|-----------------|-------------------|
| Leaderboards and rankings | Platforms like HeyTaco and Bonusly include them; managers assume they drive engagement | Research confirms they create exclusion, burnout, and gaming; always-winning top performers demotivate the rest; contradict core value | Never build. The absence of leaderboards IS the differentiator. Daily community summary provides warmth without comparison |
| Streaks ("you've given X days in a row") | Duolingo-style gamification feels motivating | Creates guilt and extrinsic pressure; users give briqs just to maintain streaks rather than because they genuinely feel appreciation; erodes authenticity | No streaks, no streak-breaking notifications |
| "You haven't given today" reminders | Admins want adoption; prompting feels like an obvious lever | Unsolicited nudges make giving feel like a chore or a KPI; destroys the spontaneity that makes appreciation meaningful | Let giving be driven by genuine impulse. Onboarding welcome + first-briq-received moment are the activation levers |
| Anonymous giving | Seems kind — removes social awkwardness | Anonymity removes accountability and warmth; recipient can't acknowledge the giver; research shows named appreciation is more meaningful | Sender always visible to recipient. Reason text is private to recipient; community summary is anonymised |
| Public individual point totals / rich profiles | Social proof; shows "top contributors" | Enables implicit comparison and status signalling; users without high balances feel excluded | Personal stats visible to self only. Community summary shows aggregate warmth, not individual ranking |
| Performance review integration | HR wants to connect recognition to performance data | Transforms authentic peer appreciation into a managed HR process; people start giving strategically for review cycles not genuine gratitude | Briq is not an HR tool. Keep it separate from performance systems entirely |
| Cash or cash-equivalent redemption | High perceived value; easy to understand | Turns appreciation into a wage supplement; undermines intrinsic motivation; creates tax/compliance complexity; contradicts mission | Store (v2) offers experiences and symbolic items, not cash equivalents |
| Bulk/automated giving (manager posts for whole team) | Saves manager time | Fabricates appreciation; recipients know it's automated; destroys trust in the system | All giving must be a deliberate act by a human for a specific person or group |
| Point expiry on received balance | Controls "point inflation" concerns | Punishes users who save thoughtfully; creates anxiety and deadline-driven redemption; feels like a company taking something back | Received balance never expires. Daily giveable allocation expires (unused giving capacity), not received briqs |
| External company advertising in store | Revenue opportunity | Corrupts the mission; platform becomes a marketing channel; erodes trust | At-cost model means advertising is unnecessary and incompatible |

---

## Feature Dependencies

```
[Teams Bot installed in channel]
    └──requires──> [Bot registered in Azure / Teams App manifest]
                       └──requires──> [Admin configures group in web app]

[/give command]
    └──requires──> [Daily allocation system]
                       └──requires──> [User identity / group membership]
    └──requires──> [Recipient notification]

[/praise command]
    └──requires──> [Channel posting capability]
    └──requires──> [Emoji reaction listener]
                       └──requires──> [Praise settlement job]
                                          └──requires──> [/give logic (reused)]

[Daily community summary]
    └──requires──> [Anonymisation layer on reason text]
    └──requires──> [Scheduler / cron job]
    └──requires──> [Admin: configured summary channel + time]

[/convert command]
    └──requires──> [Received balance tracking]
    └──requires──> [Giveable balance tracking]

[/status command]
    └──requires──> [Received balance tracking]
    └──requires──> [Daily allocation tracking]

[Personal stats dashboard (web)]
    └──requires──> [Give/receive event log per user]
    └──requires──> [Authentication (user identity)]

[Admin panel (web)]
    └──requires──> [Authentication (admin role)]
    └──requires──> [Group model]
    └──requires──> [User management]

[Store threshold notification]
    └──requires──> [Received balance tracking]
    └──requires──> [Configurable threshold value (admin)]
    └──requires──> [Once-per-day rate limit]

[Multi-group support]
    └──requires──> [Group-scoped balances]
    └──requires──> [Group selection prompt when ambiguous]

[First-briq-received moment]
    └──requires──> [Recipient notification]
    └──enhances──> [Onboarding flow]

[Custom briq emoji per group]
    └──requires──> [Admin panel: emoji configuration]
    └──enhances──> [/give command, /praise command, notifications]
```

### Dependency Notes

- **Admin panel requires group model first:** The web app admin panel is the configuration surface for everything else — channels, summaries, user roles, emoji. It must be built before any of the notification features can be fully configured.
- **/praise requires emoji reaction listener:** This is a non-trivial Teams Bot Framework integration (reacting to card reactions or using bot reply to simulate it). Higher-risk dependency than `/give`.
- **Daily summary requires anonymisation:** Reason text must be anonymised before posting to the community channel. This is a privacy constraint, not an option. Implementation must treat it as a hard requirement, not a filter.
- **Conversion mechanic is supply-safe by design:** The received → giveable conversion does not create new briqs — it shifts balance type. The daily allocation is the only source of new giveable briqs, preventing inflation.
- **Store threshold notification infrastructure must be decoupled from store:** The notification fires based on received balance crossing a threshold, but the store itself doesn't need to exist in v1. This is intentional forward-compatibility.

---

## MVP Definition

### Launch With (v1)

Minimum viable to validate the core appreciation loop: give → receive → community warmth.

- [ ] `/give` command — core action; without this there is no product
- [ ] Recipient notification (private DM) — without this, giving feels hollow
- [ ] Daily briq allocation (replenishing) — defines the economy and scarcity that makes giving meaningful
- [ ] Received balance tracking — users need to accumulate; feeds the conversion mechanic
- [ ] `/status` command — lets users know what they have
- [ ] `/convert` command — philosophically central; receiving generosity generates capacity to give
- [ ] `/help` command — adoption enabler
- [ ] `/praise` command with emoji settlement — public layer; the community warmth mechanism
- [ ] Daily anonymous community summary — surfaces culture warmth to the whole group
- [ ] Admin panel (web): group, user, channel configuration — required before any of the above can be deployed in a real org
- [ ] Personal stats dashboard (web) — own history; privacy-safe visibility
- [ ] Onboarding flow (welcome + guided first give + first-briq-received moment) — critical activation; without this cold-start kills adoption
- [ ] Multi-group support — needed because real org users belong to multiple teams
- [ ] Custom briq emoji per group — low effort, high identity value
- [ ] Store threshold notification infrastructure — forward-compatibility; fires even though store is deferred

### Add After Validation (v1.x)

Features to add once the core loop is proven with a pilot cohort.

- [ ] Values / reason tagging — add once pilot data shows how people actually write reasons; structured tags should emerge from real usage patterns, not be imposed upfront
- [ ] Slack integration — validated demand from orgs already using Slack; tech pattern is proven by Teams implementation
- [ ] Admin analytics (org-level aggregate trends) — after pilot, organisations will want to understand culture health data; privacy-safe aggregate only

### Future Consideration (v2+)

- [ ] Briq store and gift redemption — deferred to keep v1 focused; store adds fulfilment, budget, and curation complexity that is premature until giving behaviour is validated
- [ ] WhatsApp integration — requires API feasibility investigation; different bot model from Teams/Slack
- [ ] AI-powered recognition coaching (like Workhuman's Recognition Advisor) — only useful once there's enough volume of recognition messages to train meaningful suggestions

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| `/give` command | HIGH | LOW | P1 |
| Recipient notification | HIGH | LOW | P1 |
| Daily allocation system | HIGH | LOW | P1 |
| Received balance tracking | HIGH | LOW | P1 |
| `/status` command | HIGH | LOW | P1 |
| `/help` command | MEDIUM | LOW | P1 |
| `/convert` command | HIGH | LOW | P1 |
| `/praise` + emoji settlement | HIGH | HIGH | P1 |
| Daily community summary | HIGH | MEDIUM | P1 |
| Admin panel (web) | HIGH | HIGH | P1 |
| Personal stats dashboard (web) | MEDIUM | MEDIUM | P1 |
| Onboarding / activation flow | HIGH | MEDIUM | P1 |
| Multi-group support | MEDIUM | MEDIUM | P1 |
| Custom briq emoji | MEDIUM | LOW | P1 |
| Store threshold notification (infra only) | LOW | LOW | P1 |
| Values / reason tagging | MEDIUM | MEDIUM | P2 |
| Slack integration | HIGH | MEDIUM | P2 |
| Admin aggregate analytics | MEDIUM | MEDIUM | P2 |
| Briq store + redemption | MEDIUM | HIGH | P3 |
| WhatsApp integration | MEDIUM | HIGH | P3 |
| AI recognition coaching | LOW | HIGH | P3 |
| Leaderboards | ANTI-FEATURE | — | Never |
| Streaks | ANTI-FEATURE | — | Never |
| Public individual balances | ANTI-FEATURE | — | Never |
| Anonymous giving | ANTI-FEATURE | — | Never |

**Priority key:**
- P1: Must have for v1 launch
- P2: Add after pilot validation
- P3: Future milestone (v2+)

---

## Competitor Feature Analysis

| Feature | Bonusly | HeyTaco | Kudos | Workhuman | Briq Approach |
|---------|---------|---------|-------|-----------|---------------|
| Core giving mechanism | Points in chat or app | Taco emoji mentions in chat | Recognition posts with points | Social recognition posts | Slash command (`/give`) in Teams; deliberate act, not emoji mention |
| Public social feed | Yes — all recognitions visible to org | Yes — channel-based visibility | Yes — central feed | Yes — LinkedIn-style social feed | No individual feed; community summary is anonymised aggregate only |
| Leaderboards | Yes | Yes (weekly/monthly/all-time) | Yes | No (enterprise positioning avoids this) | Never |
| Gamification / badges | Yes | Yes (Taco Tags, milestones) | Yes | Minimal | None |
| Values tagging | Yes (hashtag-based) | Yes (Taco Tags — custom) | Yes (required, core UX) | Yes (tied to company values) | Free-form reason in v1; structured in v2 |
| Daily give limit | Monthly allowance (100 pts) | 5 tacos/day | Monthly points | Nominated, no fixed limit | X briqs/day (calibrated in pilot); expires daily |
| Received → giveable conversion | No | No | No | No | Yes — unique mechanic; giving generates giving capacity |
| Private giving | No (always public feed) | No (channel-visible) | Optional | Optional | `/give` is private (recipient DM); `/praise` is public |
| Community digest | No | No | No | AI-powered culture highlights | Daily anonymous summary — Briq's warmth signal |
| Admin web app | Yes | Yes | Yes (complex) | Yes (enterprise) | Yes — scoped to what a small-to-mid team admin actually needs |
| Personal stats (private) | Yes, but points are semi-public | Partial | Yes | Yes | Yes — strictly private; no other user can access |
| Store / redemption | Yes (central feature) | Yes (Taco Shop) | Yes (rewards catalog) | Yes (award catalog) | Deferred to v2 |
| Emoji reaction giving (/praise-style) | No | No | No | No | Yes — unique to Briq |
| Teams integration | Yes | Yes (Deluxe, March 2025) | Yes | Yes | Primary platform (v1 only) |
| Slack integration | Yes | Yes (primary) | Yes | Yes | Deferred to v2 |
| Not-for-profit model | No | No | No | No | Yes — at-cost, full financial transparency |

---

## Sources

- [Bonusly — Peer-to-Peer Recognition](https://bonusly.com/solutions/peer-to-peer-recognition)
- [Bonusly Review (PeopleManagingPeople)](https://peoplemanagingpeople.com/tools/bonusly-review/)
- [HeyTaco — Employee Recognition for Slack & Teams](https://heytaco.com)
- [HeyTaco Deluxe for Microsoft Teams (March 2025)](https://blog.heytaco.com/heytaco-deluxe-for-microsoft-teams)
- [HeyTaco vs Kudos comparison](https://heytaco.com/alternatives/kudos)
- [Workhuman Social Recognition](https://www.workhuman.com/platform/social-recognition/)
- [Workhuman Human Intelligence 2025 Release](https://www.businesswire.com/news/home/20250225709152/en/Workhuman%E2%80%99s-Human-Intelligence-2025-Release-Unveils-the-Future-of-Workplace-Culture-Insights-and-Strategy)
- [Kudos — Recognition Built on Values, Powered by Analytics (Brandon Hall Group)](https://brandonhall.com/kudos-recognition-built-on-values-powered-by-analytics/)
- [Why We Are Against Company Leaderboards (PraisePal)](https://www.praisepal.com/blog/why-we-are-against-company-leaderboards)
- [Leaderboard Fatigue Is Real (Spinify)](https://spinify.com/blog/leaderboard-fatigue-is-real-heres-how-to-fix-it/)
- [Beyond Gamification (SHRM)](https://www.shrm.org/enterprise-solutions/insights/beyond-gamification-unlock-true-engagement-through)
- [Peer-to-Peer Recognition Best Practices (Awardco)](https://www.awardco.com/blog/peer-to-peer-recognition)
- [15 Best Employee Recognition Platforms 2026 (Achievers)](https://www.achievers.com/blog/employee-recognition-platforms/)
- [Private vs Public Recognition (Sociabble)](https://www.sociabble.com/blog/employee-engagement/peer-to-peer-recognition/)
- [Bonusly Teams Features — Unlocking the Power of Teams](https://bonusly.com/post/unlocking-the-power-of-teams-new-features-to-enhance-collaboration-and-recognition)

---
*Feature research for: Briq — peer appreciation platform (Teams-integrated, anti-gamification)*
*Researched: 2026-03-31*
