# Engineering guidelines

TrainIQ is a monorepo with three apps:

- `apps/web` — TanStack Start and TanStack Router, built with Vite, run on Node.js,
  with Mantine for Web UI.
- `apps/mobile` — React Native Community CLI.
- `apps/training-engine` — standalone Ruby on Rails API backed by PostgreSQL.

Web and Mobile share translations and Electric Endurance design tokens.
Create another shared package only when real duplication between Web and
Mobile exists.

## Core rule

Add complexity only when an existing, concrete problem requires it.

The product is rebuilt one vertical slice at a time. Don't design for
hypothetical future requirements: avoid speculative layers, packages, API
contracts, providers, and feature folders. Formalize existing service contracts
when that makes a boundary clearer. An abstraction has to earn its place.

## Product Philosophy

TrainIQ is a lightweight, athlete-driven, multi-sport training planner.
Its core purpose is to help athletes plan, track, and adapt their training
while staying consistent.

- Keep the calendar at the center of the product.
- Prioritize simplicity over feature completeness.
- Integrate with specialized services rather than duplicating their capabilities.
- Do not build nutrition tracking, meal planning, sleep tracking, or advanced
  activity analytics.
- AI should reduce planning friction, not introduce additional complexity.
- The product must remain useful without AI.

Integrate, don't replicate.

## Architectural Philosophy

TrainIQ favors autonomous, cohesive, and loosely coupled components with
explicit contracts.

- Components own their responsibilities and data.
- Components communicate through technology-agnostic contracts and keep
  implementation details internal.
- Components should be independently testable.
- Services should be replaceable without unnecessary changes to their consumers.
- Choose technologies to suit the problem, not for architectural uniformity.
- Introduce service boundaries only when they reflect meaningful differences in
  responsibility.

Replaceability comes from clear boundaries and explicit contracts. It doesn't
require abstraction layers for hypothetical implementations. Prefer clear
boundaries over speculative flexibility.

## Repository constraints

- Use pnpm for JavaScript (version pinned in the root `package.json`).
- Use app-local Ruby and Bundler for the Training Engine. Keep its bundle
  separate from Mobile's CocoaPods bundle.
- `.npmrc` sets `node-linker=hoisted`: React Native autolinking and the iOS
  Podfile resolve dependencies from the root `node_modules`. Metro watches the
  workspace root for the same reason.
- iOS native dependencies use the CocoaPods version pinned through Bundler
  (`bundle exec pod install` in `apps/mobile/ios`).
- Do not commit, push, create tags, or rewrite Git history unless explicitly requested in the current turn.
- Never commit secrets. The only `.env*` files allowed in Git are non-secret
  `.env.example` templates.
- Keep environment-specific settings explicit and credentials server-side.
  See the [local setup](docs/development.md#local-development) for the synthetic Web
  configuration and the standalone PostgreSQL cluster.

## Application architecture

Keep application code business-oriented and idiomatic: a reader should
primarily need to understand TrainIQ, not an internal framework built around it.

- Prefer simple React and platform-native patterns over custom infrastructure.
  Generic concerns (fetching, caching, state, formatting, localization,
  validation, serialization) use established libraries or platform primitives.
- Create services or adapters only to isolate real external-system complexity
  or domain-specific behavior, never just to add a layer.
- Keep API and domain data locale-neutral. Localize only in the presentation
  layer, using an explicit locale.
- The Training Engine owns training domain data, invariants, lifecycle, and
  persistence. The Node.js application accesses it through REST JSON and
  handles the server-side Intervals.icu integration. Recommendation and
  optimization logic belongs in the application layer.

## Code style

Prefer idiomatic, readable TypeScript over cleverness.

- Prefer declarative array operations (`map`, `filter`, `find`, `some`,
  `every`) when they are clearer than a loop; keep a `for` loop when it reads
  better or needs early exit.
- Avoid nested ternaries and clever one-liners. Prefer early returns and
  well-named intermediate variables.
- Group TypeScript declarations in this order: imports, types and interfaces,
  module-level constants, helpers, then the main implementation.
- Declare functions, components and constants before their consumers; don't
  rely on hoisting (`@typescript-eslint/no-use-before-define` in both apps).
  As an explicit exception, put module-level `StyleSheet.create` blocks
  at the bottom of React Native component files.
- Keep business rules visible rather than hiding them behind abstractions.
- Page and component files handle orchestration and rendering; reusable
  helpers such as formatters live outside them.
- Prefer clear names over comments. Comment only non-obvious external
  constraints (API conventions, framework requirements), never to narrate code.
- When an external API is integrated, keep its raw types separate from
  TrainIQ's own types and translate between them explicitly.

## Testing

- Test observable behavior, not implementation details.
- When fixing a bug, add a regression test that would have caught it.
- Don't weaken assertions to make a test pass.
- Mock only external boundaries (HTTP, native modules), not internal code.

## Proportional Verification

Match verification to the scope, complexity, and risk of the change. Start with
the smallest check that exercises what changed, then expand coverage as needed
to protect correctness, security, and data integrity.

- For prose-only changes, review the diff for accuracy and consistency. Check
  affected links or command references where relevant. Skip application tests.
- For a change confined to one app, run the relevant tests and checks for that
  app. For changes to shared code or service contracts, also verify affected
  consumers. Rely on CI for comprehensive standard regression checks. Run
  broader checks locally when focused checks cannot give enough confidence.
- Avoid unrelated repository-wide audits. Inspect relevant files and keep
  command output focused on the result and any failure details.
- Reuse successful results unless subsequent changes invalidate them.
  Investigate failures before rerunning a command, and rerun only when there
  is a clear reason.
- Prefer targeted tests, type checking, linting, and formatting; avoid
  unnecessary repeated full regression suites.
- Unless explicitly requested, do not launch simulators or emulators, run native
  builds, install applications on devices, or perform interactive UI checks.
  Do not repeatedly poll development servers or device readiness.
- Leave manual functional and visual validation to the developer and provide
  concise verification instructions when relevant.
- Report the checks performed, any checks deferred to CI, and remaining
  verification limitations. Clearly distinguish completed from outstanding
  checks and never claim an unperformed check passed.

## General principle

Optimize for code another engineer can quickly understand, review, change and
defend. When several implementations are correct, prefer the boring and
obvious one.
