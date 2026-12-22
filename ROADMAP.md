# TrainIQ V1 roadmap

The V1 objective is manual, athlete-driven weekly planning. Athletes build and
adjust their own week. See the [README](README.md#whats-working) for the current
product.

Checked milestones are implemented. Unchecked milestones are open;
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
- [x] Add language selection: Web stores the preference in a cookie and Mobile
  uses device-local storage.
- [ ] **Explore:** Evaluate Vitest compatibility with React Native against the
  existing Jest setup, including native module mocks.
- [ ] Add persistent SSR and hydration regression tests, including isolation
  between requests for different languages.
- [ ] Complete native locale rendering verification across iOS and Android.
  iOS Hermes simulator smoke checks passed; Android native rendering is still
  unverified.

## 2. Design & UI

- [x] Establish [Electric Endurance](docs/design/brand/README.md) and
  apply shared design tokens on both platforms. Use Mantine for Web and
  React Native components for Mobile.
- [x] Establish [Web](docs/design/web-concept.png) and
  [Mobile](docs/design/mobile-concept.png) concepts as design references.
- [x] Use React Native Paper for the Mobile Training Philosophy form.
- [ ] **Explore:** Evaluate React Native Paper for broader Mobile use.
- [x] Add Mobile navigation: **Today**, **My Week**, and **My Profile**.
- [ ] Build the Mobile **Today** screen around the planned session and the
  athlete's next decision.
- [x] Build the Web dashboard and the navigation shell for training setup and
  planning.
- [ ] Build the Web planning screens behind that navigation.

## 3. Native Mobile Development

- [x] Deliver optional save-confirmation haptics as a custom Turbo Native Module,
  with React Native Codegen bindings, Swift and Objective-C++ on iOS, and Kotlin
  on Android.
- [x] Test the save flow with the native boundary mocked, including unavailable
  modules and native errors.
- [x] Manually validate on iOS Simulator and on iPhone 13 mini, including native
  success haptics after saving Training Philosophy on the physical device.
- [x] Manually validate the dashboard and Training Philosophy persistence on
  Android Emulator.
- [ ] Validate on a physical Android device, including haptic feedback; see the
  [Mobile verification guide](apps/mobile/README.md#regenerate-and-verify).
- [ ] Adopt React Native Reanimated and Gesture Handler for Mobile interactions.
- [ ] Use worklets and gestures for the calendar, support reduced motion, and
  profile Mobile performance.

## 4. Core Product Features

- [x] Establish the independent Rails Training Engine with PostgreSQL and its
  own checks.
- [ ] Add the Rails domain data, lifecycle rules, and persistence needed for
  manual weekly planning.
- [x] Capture weekly active days, cardio sessions, and strength sessions in Web
  Settings, backed by the development/test Training Philosophy API.
- [ ] Capture the remaining training philosophy, including goals and target
  events.
- [x] Edit weekly Training Philosophy targets in Mobile My Profile through the
  Web API.
- [ ] Define seasonal routines and reference weeks.
- [ ] Let athletes create and edit a weekly plan manually, using their routine,
  recent activity, and recovery as context.
- [ ] Track weekly objectives and progress against completed activities.
- [ ] Let athletes adjust planned sessions manually as their circumstances
  change.
- [ ] Add athlete-authorized Intervals.icu OAuth integration in the Node.js
  application layer.

## 5. V2 — Future Recommendations

V2 recommendations follow manual planning in V1. Recommendation
logic and computational algorithms belong in Node.js/TypeScript, with
TanStack AI where appropriate. AI proposes, Rails validates and persists, and
the athlete decides.

- [ ] Integrate weather to inform indoor and outdoor training options.
- [ ] Integrate Apple Health and Health Connect for athlete-authorized data
  access.
- [ ] Capture daily readiness, motivation, and available time as context for
  intelligent recommendations.
- [ ] Publish confirmed planned workouts to Intervals.icu and reconcile them
  with recorded activity, including when the Mobile app is closed.
- [ ] Recommend training options using the athlete's goals, recent activity,
  readiness, motivation, and available time.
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

For planned synchronization, Intervals.icu is the source of truth for
recorded activities and the published calendar. Synchronization belongs in
the Node.js application layer and must:

- Modify only TrainIQ-owned workouts with athlete authorization. Preserve
  manually created workouts and never delete a completed activity.
- Keep planned workouts separate from completed activities. Distinguish
  replacements from additions, including days with multiple activities.
- Handle late activity sync and make retries safe without creating duplicates.
- Remove obsolete workouts only once replacement or cancellation is certain.
  Avoid compensating for missed sessions by overloading future ones.

## 6. Developer Experience

- [x] Define an OpenAPI specification for the Training Engine.
- [x] Generate TypeScript API types from the specification and check their
  freshness in CI.
- [x] Validate Rails responses against the OpenAPI contract in integration tests.
- [ ] Add Node-to-Rails integration tests.
- [ ] Add Dockerfiles for Web and the Training Engine.
- [x] Provide PostgreSQL through Docker Compose for local development.
- [ ] Provide a containerized development environment for Web and the Training
  Engine.
- [ ] Add container build and security checks.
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

## Open scope decisions

- **First manual-planning release:** V1 focuses on manual planning, weekly
  progress, and athlete-controlled adjustments. Authentication, data
  isolation, Intervals.icu OAuth, native device verification, and deployment
  remain in V1. Weather, health integrations, planned workout synchronization, and
  daily recommendation context move to V2.
- **Portfolio demo and production:** The roadmap lists a sample-data demo
  alongside a production release gated on access controls. Decide whether the
  demo is an isolated sample experience or part of that release. The current
  unauthenticated app is restricted to trusted local development.

## Architecture

Solid arrows are implemented. Dashed arrows represent future integrations.

```mermaid
flowchart LR
    Web["Web · React, TanStack Router, Mantine"] --> App["TanStack Start · Node.js and TypeScript"]
    Mobile["Mobile · React Native Community CLI"] -->|JSON API| App
    App -->|Server-side reads validated with Zod| Intervals["Intervals.icu"]
    App -->|Server-to-server REST JSON · development and test| Rails["Rails · Training Engine"]
    Rails -->|Owns schema and data| DB["PostgreSQL"]
    App -.->|V2 planned authorized sync| Intervals
    App -.-> AI["Future recommendations · TanStack AI where useful"]
```

| Area | Current approach or open decision |
| --- | --- |
| Server state | Mobile uses TanStack Query. Evaluate it for Web if client-side server state needs it. |
| API contracts | Node calls the Training Engine over locale-neutral REST JSON. This contract is the engine boundary. |
| Intervals.icu | Node reads and validates external responses. The Mobile API returns normalized overview data; restricted activities keep their dates, with `detailsRestricted: true` and null detail fields. The key stays in Node. |
| Persistence | Rails owns the Training Engine database and migrations. Node has no direct access to that database. |
| Training rules | Rails validates invariants and lifecycle transitions. It does not recommend, score, or optimize workouts or schedules. |
| AI integration | Future recommendations live in the Node.js application layer, with TanStack AI where useful. |
| Access | No TrainIQ authentication or ownership checks exist yet. Training Philosophy routes are limited to Rails development and test; anyone who can reach them can use the shared synthetic athlete UUID. Keep the servers private. |
