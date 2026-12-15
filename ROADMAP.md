# TrainIQ roadmap

The [current implementation](README.md#current-status-and-stack) is a
read-only Intervals.icu overview. This roadmap describes the intended product
and the technical choices still to be evaluated.

## Product direction

**Philosophy** is the athlete's long-term goals, sporting priorities, and
preferences. **Routine** is how those translate into weekly objectives,
reference weeks, and seasonal preferences. **Adaptation** is how the athlete
adjusts to what is happening now. These are product concepts; they do not
require separate layers in the code.

### Configure

Use the web control center to set goals and target events, define weekly
objectives, and configure flexible routines for different seasons.

### Plan weekly

Prepare a flexible training week from a reference week, taking recent activity
and recovery into account. The athlete reviews and confirms the schedule
before TrainIQ publishes workouts to Intervals.icu.

### Adapt daily

On mobile, compare the planned session with alternatives based on recovery,
motivation, weather, available time, recent activities, and remaining weekly
objectives. An alternative can combine activities, such as an outdoor run and
calisthenics, and contribute to more than one objective. The athlete chooses
what to do.

### Sync automatically

When actual training differs from the plan, TrainIQ should reconcile its
published workouts with completed activities, even when mobile is closed.
The athlete should not have to remove obsolete TrainIQ workouts manually.

Intervals.icu remains the source of truth for recorded activities and the
published calendar. TrainIQ owns training preferences, routines, and
adaptation decisions.

- Modify only TrainIQ-owned workouts. Preserve manually created workouts, and
  never delete a completed activity.
- Keep planned workouts distinct from completed activities. Distinguish
  replacements from additional activities, including multiple activities and
  combined training days.
- Account for late activity sync. Prevent duplicate workouts and make
  retries safe.
- Remove an obsolete TrainIQ workout only once its replacement or
  cancellation is reliably established. Leave ambiguous cases untouched.
- Avoid compensatory training overload. Suggest changes to future workouts
  and apply them only with the athlete's authorization.

## UX and design

The [mobile concept](docs/design/mobile-concept.png) shows **Today**,
**My Week**, and **My Profile**. The [web concept](docs/design/web-concept.png)
shows the training control center for weekly planning, goals, routines,
preferences, and Intervals.icu. Both illustrate the intended experience, not
implemented features. Preserve their minimalist direction, information
hierarchy, and emphasis on actionable training decisions.

Build for the distinct responsibilities of web and mobile. Introduce shared
components when real screens call for them; defer a custom design system and
speculative UI abstractions.

## Proposed target architecture

This diagram is a proposal, not the architecture currently in use. It shows
responsibilities rather than a requirement to deploy separate services.

```mermaid
flowchart LR
    Web["Web · React, TanStack Start and Router"] -->|tRPC candidate| App["Primary backend · Node.js and TypeScript"]
    Mobile["Mobile · React Native Community CLI"] -->|tRPC candidate| App
    App --> DB["Persistence candidate · PostgreSQL"]
    App --> Intervals["Intervals.icu"]
    App -.-> AI["AI-assisted reasoning · TanStack AI candidate"]
    Jobs["Optional automation · Rails and Active Job"] -.->|Run jobs through application rules| App
```

| Area | Proposed direction |
| --- | --- |
| Web | React, TanStack Start, and TanStack Router. Start is the preferred Next.js migration candidate; adoption is open. |
| Mobile | Keep React Native Community CLI. |
| Server state | TanStack Query, already used on mobile; use on web when client-side server state calls for it. |
| Primary backend | Node.js and TypeScript own application rules and authorize external actions. |
| API contracts and validation | tRPC is preferred for end-to-end typed contracts; Zod is a candidate for runtime validation. |
| Persistence | PostgreSQL is a candidate for TrainIQ-owned data. |
| Automation | Consider Rails and Active Job, potentially backed by Solid Queue, for a bounded task such as webhook intake or recurring synchronization. Introduce Rails only when a real capability justifies it, and keep business rules in one place rather than duplicating them in Ruby. |
| AI integration | Evaluate TanStack AI when a recommendation use case justifies model integration. |
| External integration | Intervals.icu, with credentials kept server-side. |
| Quality | Behavior-based automated tests, CI/CD, and AI evaluations as model features are introduced. |

Authentication, persistence, deployment, background processing, and the AI
provider remain open. Access control is required before real athlete data is
exposed outside trusted local development.

## AI engineering direction

TrainIQ should use AI where it improves a training decision. Keep business
rules, constraints, weekly progress, calendar ownership, synchronization,
reconciliation, validation, and authorization deterministic. Explore model
reasoning for contextual recommendations, meaningful alternatives,
interpretation of preferences and daily context, and explanations.

Require structured, validated outputs and a deterministic fallback when the
model is unavailable or its output is unusable. The model cannot authorize
calendar actions. Evaluate recommendation quality and constraint adherence
against representative scenarios, monitor reliability, latency, and cost,
and collect user feedback and recommendation acceptance.

## Incremental development

### Immediate PRs

1. **Align product documentation.** Make current and intended capabilities
   clear and publish the mobile and web concepts for review.
2. **Address repository security hygiene.** Align secret-file ignore rules,
   preserve safe examples, and verify with representative paths.
3. **Evaluate a TanStack Start migration.** Validate a minimal equivalent of
   the current server-rendered overview and mobile endpoint, including
   server-only credentials, tests, and build. Present findings before migrating.
4. **Evaluate tRPC.** Compare typed calls from web and mobile with a small
   validated JSON contract, including compatibility with older mobile clients.
5. **Select optional development skills.** Assess what helps with the
   validated stack without making local tools repository requirements.
6. **Resume product development.** Choose one web or mobile capability and
   define its observable acceptance criteria before implementation.

### Later milestones

The sequence is indicative and may evolve:

1. Web and mobile navigation; training goals and preferences.
2. Weekly activity and progress tracking; configurable reference weeks.
3. Weekly planning; daily context and recommendations.
4. Confirmed workout publishing; automatic reconciliation.
5. AI-assisted recommendations and evaluation; deployment.

## Engineering and learning

TrainIQ is both a personal training product and an engineering portfolio. It
is a place to deepen and demonstrate modern React and React Native, Node.js
backend development, TanStack technologies, end-to-end typed contracts,
Rails and asynchronous processing, reliable external integrations, applied AI
and evaluation, testing, CI/CD, and deployment. Learning goals do not justify
adding infrastructure before the product needs it.

Follow [the repository conventions](AGENTS.md): use idiomatic,
business-oriented React and TypeScript, established libraries for generic
concerns, behavior-based tests, and clear server/client boundaries. Avoid
premature abstractions, speculative infrastructure, and unrelated
refactoring. Give each PR one objective the author can review and verify
comfortably. Prioritize understanding and maintainability over AI-assisted
speed; the author owns product decisions, architecture, verification, and Git
history.
