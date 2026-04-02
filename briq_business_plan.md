# Briq — Business Plan

## Vision

We live in a society where social status is measured by individual possessions and personal performance, because these are easily quantifiable, visible, and rankable. Briq wants to redefine social status by making it a reflection of what you actually contribute to the people around you.

Briq makes acts of kindness measurable and visible — without enabling comparison between individuals. The only thing we ask in return for a kind act is a sincere "Thank You." That Thank You is the foundation of everything.

---

## Mission

To build a platform that encourages genuine, spontaneous appreciation between people — in workplaces, neighbourhoods, communities, and families — by making acts of kindness visible without turning them into a competition.

We strongly believe in a society where people are dependent on each other and care for each other without keeping score or expecting anything in return. We are looking for organisations and communities that share this worldview and want to cultivate it in their own environment.

---

## The Problem

Two forces are quietly eroding the fabric of society:

1. **Social status is measured by the wrong things.** Individual wealth, titles, and possessions are visible and rankable, so they dominate how we perceive each other's worth. Contribution, generosity, and kindness are invisible and unmeasurable — so they go unrewarded and unrecognised.

2. **Feedback cycles are broken.** In most organisations, people receive meaningful feedback on their work once or twice a year, filtered through a manager who has collected indirect observations. The colleague who genuinely appreciated what you did in Tuesday's meeting has no lightweight, authentic way to tell you. People go months without knowing whether their work is valued.

---

## The Solution

Briq is an appreciation layer that sits inside the communication tools communities already use — Slack, Microsoft Teams, WhatsApp — and allows people to give each other small tokens of appreciation called **briqs**.

There are two ways to give:

**Private appreciation** — a direct gesture from one person to another:
```
/give [number of briqs] to [person] for [reason]
```

**Public praise** — a collective moment where the whole group can rally around someone:
```
/praise [person] for [reason]
```

When a praise is posted in a group chat, any member can join by reacting with the briq emoji 🧱. Every reaction gives exactly one briq to the recipient, deducted from the reactor's daily allocation. It is the most frictionless act of appreciation the platform offers — a single emoji tap — and it turns individual recognition into a visible moment of collective warmth.

No forms. No structured feedback. No ratings. Just human gestures, with personal messages attached.

Briqs accumulate over time. When someone has collected enough, they can redeem them for meaningful gifts — experiences, personalised items, or anything their community admin has made available. The act of redemption is the only personal public signal of appreciation: visible in the physical world, not in a leaderboard.

The community's appreciation culture is also reflected in a daily anonymous summary posted to a dedicated channel — showing how many briqs were given and the reasons behind them, with no names attached. This gives the whole group a warm, ambient sense that appreciation is alive around them.

---

## Core Values

- **Appreciation without expectation.** Briqs should always feel like a spontaneous gesture, never an obligation or a calculated exchange.
- **No competition.** There are no leaderboards, no public balances, no statistics on other users. The system is designed to make comparison structurally impossible.
- **Full financial transparency.** We do not operate for profit. Every cost is billed to clients at cost price. Our financials are open.
- **Trust by default.** We trust the organisations and communities that use our platform to act in the spirit of appreciation. We will not implement guardrails preemptively — we will act if we observe clear misuse.
- **Intrinsic motivation only.** We will never introduce mechanics that turn appreciation into a habit loop or a reward system. Briqs should feel meaningful precisely because they are unexpected.

---

## The Briq Economy

### Daily Allocation
Every user receives a fixed daily allocation of briqs to give — let's call it **X briqs per day**. This allocation resets daily and cannot be accumulated. Unused briqs at the end of the day are lost. This creates a gentle, passive nudge to give without ever sending a notification or making it feel like a task.

### Receiving Briqs
The balance of received briqs starts at zero when a user joins and accumulates over time as others give to them. There is no way to receive briqs without someone genuinely choosing to give them.

### Converting Received Briqs
Users can convert a portion of their received briqs back into giveable briqs. This is encouraged: it keeps more appreciation circulating and reduces the pressure on physical redemptions. The total number of briqs in circulation across a group always remains predictable and proportional to the number of active users.

### Redemption
Received briqs can be redeemed for items in the group's briq store. Redemption is intentionally infrequent — it is a meaningful moment, not a daily habit. The store is managed by the group admin and stocked with items that represent generosity: personalised gifts, experiences, meaningful gestures.

**What will never be in a briq store:** pure cash, or items that enhance traditional social status signals (luxury goods that serve as status symbols). The spirit of the store is appreciation, not compensation.

---

## Business Model

Briq is not a for-profit business. We exist to pursue a social mission.

- **Revenue model:** Clients are billed at cost for all platform expenses — cloud infrastructure, integrations, gift fulfilment, and operational overhead. No margin is added.
- **Sustainability:** The platform sustains itself through client subscriptions that cover running costs. The founders' return is reputational and relational — personal branding and network building within communities and organisations that share our values.
- **Financial transparency:** All financials are publicly disclosed. Clients can see exactly what they are paying for.

### Who Pays?
- In corporate settings, the company pays a subscription that covers platform costs and a gift budget.
- In community settings (neighbourhoods, associations, youth movements), the admin collects a shared budget — e.g. a portion of a membership fee, or a contribution arranged by a syndicus for an apartment block.

---

## Target Customers

Briq is designed for any group of people who share a common context and want to strengthen their appreciation culture:

- **Companies** — teams, departments, or whole organisations
- **Apartment blocks** — managed by a syndicus
- **Neighbourhoods** — local communities with an active coordinator
- **Associations and clubs** — sports clubs, youth movements, volunteer organisations

The ideal customer is not just any organisation — it is an organisation whose leadership genuinely believes in the worldview Briq represents. A company that buys Briq as an HR checkbox exercise will get poor results. A company that believes in peer appreciation culture will see it flourish.

---

## Go-to-Market Strategy

- **Values-first sales.** We do not sell features. We sell a worldview. Every sales conversation starts with alignment on values.
- **Word of mouth.** When Briq works well inside one organisation, the people in that organisation carry the experience with them into other communities they belong to.
- **Community champions.** Every successful group has one or two natural champions who embrace the spirit enthusiastically. We identify and support these people.
- **No advertising by external companies.** The briq store is not an advertising channel. Companies whose products appear in stores do not pay for placement and cannot request it.

---

## Key Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Low participation / engagement | Daily allocation expires naturally, creating passive nudge. First briq received is the key conversion moment — make it warm and personal. |
| System becomes a hidden bonus tool | Trust organisations by default. Platform terms clearly define the spirit. Act on clear misuse. |
| Social exclusion made visible | Accepted risk at this stage. No public statistics means the pain is private, not social. |
| Dependency on third-party APIs (Slack, Teams, WhatsApp) | WhatsApp API limitations require investigation. Slack and Teams are well-suited for integrations. |
| Financial unsustainability | Cost model requires careful calibration. To be modelled as a next step. |

---

## What We Are Not Building

- A profit-generating business
- A performance management tool
- A replacement for formal feedback cycles
- A competition or gamification platform
- A product for communities that are not digitally comfortable
- A hidden compensation or bonus system

Knowing what we are not building is as important as knowing what we are.

---

## Next Steps

1. Model the financial cost base and validate the at-cost billing model
2. Investigate WhatsApp Business API feasibility for all commands and emoji reactions on praise messages
3. Define the calibration methodology for the daily briq allocation (X)
4. Build and test the MVP within one pilot organisation
5. Define the admin onboarding experience for non-corporate communities
