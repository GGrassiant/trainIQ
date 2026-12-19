# TrainIQ V1 roadmap

The [current implementation](README.md#current-status-and-stack) provides a
read-only Intervals.icu overview on Web and Mobile and a standalone Rails
Training Engine foundation. The V1 objective is manual, athlete-driven weekly
planning. Athletes build and adjust their own week.

Checked milestones are implemented and verified. Unchecked milestones are open;
items marked **Explore** are evaluations rather than implementation commitments.

## Product direction

**Philosophy** is the athlete's long-term goals, sporting priorities, and
preferences. **Routine** is how those translate into weekly objectives,
reference weeks, and seasonal preferences. **Adaptation** is how the athlete
adjusts to what is happening now. These are product concepts; they do not
require separate layers in the code.

## 1. Foundation & Internationalization

- [x] Migrate Web from Next.js to TanStack Start on Node.js.
- [x] Make Intervals.icu reads resilient: validate upstream responses with Zod,
  apply a shared timeout, and preserve restricted activities.
- [x] Internationalize Web in English, French, and Spanish, with browser
  language detection and regional formatting.
- [x] Internationalize Mobile in English, French, and Spanish, with device
  language detection, regional formatting, and shared catalogues.
- [x] Handle canceled incoming Web requests separately from application errors.
- [ ] Add a language switcher and store the preference locally.
- [ ] **Explore:** Evaluate Vitest compatibility with React Native against the
  existing Jest setup, including native module mocks.
- [ ] Add persistent SSR and hydration regression tests, including isolation
  between requests for different languages.
- [ ] Complete native locale rendering verification across iOS and Android.
  iOS Hermes simulator smoke checks passed; Android native rendering is still
  unverified.

## 2. Design & UI

- [ ] Develop a TrainIQ visual identity inspired by Tour de Zwift 2025.
- [ ] Refresh the [Web](docs/design/web-concept.png) and
  [Mobile](docs/design/mobile-concept.png) mockups.
- [ ] Apply the visual theme on both platforms while keeping each interface
  focused on its own use cases.
- [ ] Add Mobile navigation: **Today**, **My Week**, and **My Profile**.
- [ ] Build the Mobile **Today** screen around the planned session and the
  athlete's next decision.
- [ ] Build the Web dashboard and navigation for training setup and planning.

## 3. Native Mobile Development

- [ ] Deliver haptic feedback as the first custom Turbo Native Module.
- [ ] Use React Native Codegen to generate typed bindings for the native interface.
- [ ] Implement the iOS side with Swift and Objective-C++.
- [ ] Implement the Android side with Kotlin.
- [ ] Test the native module on both platforms and handle unavailable hardware
  or native errors without interrupting the training flow.
- [ ] Integrate Apple Health and Health Connect for athlete-authorized data
  access.

## 4. Core Product Features

- [x] Establish the independent Rails Training Engine with PostgreSQL and its
  own checks.
- [ ] Add the Rails domain data, lifecycle rules, and persistence needed for
  manual weekly planning.
- [ ] Capture the athlete's training philosophy, goals, and target events.
- [ ] Define seasonal routines and reference weeks.
- [ ] Let athletes create and edit a weekly plan manually, using their routine,
  recent activity, and recovery as context.
- [ ] Track weekly objectives and progress against completed activities.
- [ ] Capture daily readiness, motivation, and available time.
- [ ] Use weather to inform indoor and outdoor training options.
- [ ] Let athletes adjust planned sessions manually as readiness, time, and
  conditions change.
- [ ] Add athlete-authorized Intervals.icu OAuth integration in the Node.js
  application layer.
- [ ] Publish confirmed planned workouts to Intervals.icu and reconcile them
  with recorded activity, including when the Mobile app is closed.

Intervals.icu remains the source of truth for recorded activities and the
published calendar. The Training Engine owns TrainIQ's training domain data,
business invariants, lifecycle management, and persistence. Synchronization
belongs in the Node.js application layer and must:

- Modify only TrainIQ-owned workouts with athlete authorization. Preserve
  manually created workouts and never delete a completed activity.
- Keep planned workouts separate from completed activities. Distinguish
  replacements from additions, including days with multiple activities.
- Handle late activity sync and make retries safe without creating duplicates.
- Remove obsolete workouts only once replacement or cancellation is certain.
  Avoid compensating for missed sessions by overloading future ones.

## 5. V2 — Future Recommendations

V2 recommendations follow manual planning in V1. Recommendation
logic and computational algorithms belong in Node.js/TypeScript, with
TanStack AI where appropriate. AI proposes, Rails validates and persists, and
the athlete decides.

- [ ] Recommend training options using the athlete's goals, recent activity,
  readiness, and available time.
- [ ] Compare the planned session with alternatives, including combinations
  of activities where useful.
- [ ] Require structured AI outputs and validate them against training
  constraints. Keep authorization, synchronization, and calendar changes in
  deterministic application logic.
- [ ] Explain why a session fits today and what trade-offs alternatives make.
- [ ] Evaluate recommendation quality and adherence to constraints with
  representative scenarios. Track reliability, latency, cost, and athlete
  feedback.
- [ ] Provide a deterministic fallback when AI is unavailable or the output
  fails validation.

## 6. Developer Experience

- [ ] Define specialized development agents for recurring project tasks.
- [ ] Build reusable project skills around workflows that prove useful.
- [ ] Automate parts of code review while keeping approval with the maintainer.
- [ ] Define an end-to-end testing strategy for critical athlete flows.
- [ ] Document architecture and engineering decisions as they are made.

Local agent and skill configurations remain optional. Follow the
[repository conventions](AGENTS.md) and deliver one useful slice at a time.

## 7. Security & Deployment

- [x] Keep local environment files out of Git and retain non-secret templates.
- [ ] Add authentication.
- [ ] Isolate each athlete's data and enforce access control on the server.
- [ ] Add secure management of athlete integration credentials.
- [ ] Deploy to production once access controls and credential management are
  in place. Keep real athlete data in trusted local development until then.
- [ ] Publish a portfolio demo using sample data.

## 8. Future Enhancements — Post V1

- Native home screen widgets.
- iOS Live Activities.
- Bluetooth sensor integration.
- Apple Watch and Wear OS integration.
- Push notifications.
- Offline support.

## Proposed target architecture

Solid arrows show the current data flow, including the engine's own database.
Dashed arrows show future integrations.

```mermaid
flowchart LR
    Web["Web · React and TanStack Router"] --> App["TanStack Start · Node.js and TypeScript"]
    Mobile["Mobile · React Native Community CLI"] -->|JSON API| App
    App -->|Server-side reads validated with Zod| Intervals["Intervals.icu"]
    App -.->|Server-to-server REST JSON| Rails["Rails · Training Engine"]
    Rails -->|Owns schema and data| DB["PostgreSQL"]
    App -.-> AI["Future recommendations · TanStack AI"]
```

| Area | Current approach or open decision |
| --- | --- |
| Server state | Mobile uses TanStack Query. Evaluate it for Web if client-side server state needs it. |
| API contracts | Node will call the Training Engine over locale-neutral REST JSON. The contract is the boundary for replacing the engine. |
| Persistence | Rails owns the Training Engine database and migrations. Node has no direct access to that database. |
| Training rules | Rails validates invariants and lifecycle transitions. It does not recommend, score, or optimize workouts or schedules. |
| AI integration | Future recommendations live in the Node.js application layer, with TanStack AI where useful. |
| Quality | Vitest and Jest cover Web and Mobile. The Rails job runs Minitest, lint, type checking, and security checks. |
