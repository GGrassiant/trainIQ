# TrainIQ

**Train smarter. Keep it simple.**

TrainIQ is a multidisciplinary training copilot that helps athletes stay
consistent as training meets real life. It favors structure over rigidity,
consistency over optimization, and adaptation over prescription. The athlete
stays in control of training decisions.

**Configure. Plan weekly. Adapt daily. Sync automatically.**

## Product preview

These **product concepts** show the intended experience. They are not
screenshots of implemented features.

### Mobile — daily training companion

See what's planned in **Today**, follow weekly progress in **My Week**, and
review goals and routines in **My Profile**.

![TrainIQ mobile product concept showing Today, My Week, and My Profile](docs/design/mobile-concept.png)

### Web — training control center

Set goals and preferences, manage seasonal routines, review weekly plans,
and check the Intervals.icu connection.

![TrainIQ web product concept showing weekly planning, goals, routines, and sync status](docs/design/web-concept.png)

### Visual identity — Electric Endurance

The [Mobile concept](docs/design/mobile-concept.png) is the visual reference:
electric blue-violet for the main panel and selected controls, lime for
emphasis, a magenta dot on the wordmark, and quiet neutral surfaces around them.
The shared values for brand colors, light/dark palettes, spacing, type sizes,
and surface radius live in [`packages/design-tokens/src/index.ts`](packages/design-tokens/src/index.ts).
Mobile consumes them through [`apps/mobile/theme.ts`](apps/mobile/theme.ts) as
numbers and colors for `StyleSheet`. Web consumes them as CSS custom properties
in [`apps/web/src/design-tokens.generated.css`](apps/web/src/design-tokens.generated.css),
with numeric sizes converted to `rem` so they scale with the browser’s root font size.
Font families, platform-specific sizes, responsive rules, and component styles
stay in the apps.

Edit shared values in the token package, then regenerate Web’s CSS:

```sh
pnpm --filter web tokens:generate
```

Include the regenerated CSS with the source change. CI runs the same read-only
freshness check you can run locally:

```sh
pnpm --filter web tokens:check
```

## Current status and stack

Both apps show a **read-only Intervals.icu training overview**: Fitness,
Fatigue, Form, and recent activities.

| Area | Implemented today |
| --- | --- |
| Web | React and TypeScript, TanStack Start and TanStack Router, Vite, and Node.js via Nitro |
| Mobile | React and TypeScript, React Native Community CLI (no Expo), and TanStack Query |
| Backend and data | Server-side Intervals.icu reads validated with Zod, a JSON endpoint for Mobile, and handling for canceled incoming HTTP requests |
| Training Engine | Independent Rails API foundation with PostgreSQL, a liveness endpoint, and its own CI job |
| Internationalization | Shared English, French, and Spanish catalogues; automatic language detection and regional formatting on Web and Mobile |
| Development and quality | pnpm workspace, automated tests with Vitest and Jest, and GitHub Actions CI |

The web app reads from a server-only Intervals.icu integration. Mobile calls
the web app's JSON endpoint, so the Intervals.icu key stays on the server.
`GET /api/training-overview` includes `detailsRestricted: true` only for
restricted activities; their dates remain available and their detail fields
are `null`. See the [architecture notes](ROADMAP.md#proposed-target-architecture)
for the current data flow and the Training Engine boundary.

The Training Engine owns TrainIQ's training domain data, business invariants,
lifecycle management, and persistence. Web Settings reads and saves training
targets through the local Rails REST JSON API. Only Rails
accesses the Training Engine database. Intervals.icu stays an external data
source handled by the Node application.

Web uses browser language preferences by default and can save a language
override in a cookie. Mobile reads device preferences. Both apps use the
catalogues in `packages/translations` and fall back to English.

**Trusted local development only.** The web page and mobile API have no
TrainIQ access controls today. Keep real athlete data within trusted local
development until access control is implemented.

## V1 roadmap

The V1 objective is **manual, athlete-driven weekly planning**. Athletes will
decide what to schedule and when, and adjust the week as their needs change.

- **Native Mobile:** Start with haptics in a custom Turbo Native Module. Use
  React Native Codegen for typed interfaces, Swift and Objective-C++ on iOS,
  and Kotlin on Android. Add Apple Health and Health Connect integration as
  a separate step.
- **Training Engine:** Build the domain rules and persistence needed for
  manual planning. Future recommendations belong in Node.js/TypeScript, with
  TanStack AI where useful. AI proposes, Rails validates and persists, and
  the athlete decides.
- **Developer workflow:** Develop specialized agents and reusable skills for
  scoped work, code review, and verification.

See [ROADMAP.md](ROADMAP.md) for V1 milestones, open decisions, and post-V1 ideas.

## Development

Requires Node.js 22 (>= 22.22), 24 (>= 24.3), or >= 26, and pnpm 10.34.6
(pinned in `package.json`). If Corepack is installed, run `corepack enable` to
use the pinned version. If your Node.js installation does not bundle Corepack,
install Corepack separately before enabling it, or install pnpm 10.34.6 directly.

```sh
pnpm install
```

The root React pin keeps Mobile’s React version hoisted for native tooling.
Web uses the React version pinned in `apps/web/package.json`.

Web app for trusted local development (http://127.0.0.1:3000).
Copy `apps/web/.env.example` to `apps/web/.env.local` and set
`INTERVALS_API_KEY` (Intervals.icu → Settings → Developer Settings), then:

For training targets, set `TRAINING_ENGINE_BASE_URL` and
`TRAINING_ENGINE_ATHLETE_ID` in the same server-side file, using the example
loopback URL and a synthetic UUID. Start the development Training Engine as
described below. The philosophy routes are available only in Rails development
and test, not production. The UUID is shared by every Web visitor and is not
authentication: keep both servers on loopback and use synthetic data only.
Opening Settings never creates a philosophy; the first explicit save does.

```sh
pnpm --filter web dev
```

To run the production build on the same local address, stop the dev server first:

```sh
pnpm --filter web build
pnpm --filter web start
```

Mobile app (iOS needs Xcode and Ruby/Bundler):

```sh
cd apps/mobile && bundle install && cd ios && bundle exec pod install && cd ../../..
pnpm --filter mobile start   # Metro
pnpm --filter mobile ios     # or: pnpm --filter mobile android
```

Mobile currently calls `http://localhost:3000`. Android emulators and physical
devices may require a different host mapping or port forwarding to reach the
local web server.

### Training Engine

The engine runs independently on `http://127.0.0.1:3001` with app-local Ruby
4.0.10, Bundler, and PostgreSQL 18. See the
[Training Engine README](apps/training-engine/README.md) for database setup,
boot, tests, lint, typing, and security checks.

### Run Web, Mobile, and Rails together

After completing each app's setup above, use separate terminals:

- **Web:** From the repository root, run `pnpm --filter web dev` (port `3000`).
- **Mobile:** From the root, run `pnpm --filter mobile start` (Metro on port
  `8081`). In another terminal, launch the app with `pnpm --filter mobile ios`
  or `pnpm --filter mobile android`. Mobile calls Web on port `3000`.
- **Rails:** Start the dedicated PostgreSQL cluster, set its connection
  variables in the Rails terminal, then run `bin/dev` from
  `apps/training-engine/` (port `3001`).

## Checks

```sh
pnpm -r run lint
pnpm --filter mobile format:check
pnpm -r run typecheck
pnpm --filter mobile test
pnpm --filter web test
pnpm --filter web build
```

[GitHub Actions CI](.github/workflows/ci.yml) runs these checks on pull requests
and pushes to `main`, using a frozen pnpm lockfile. A separate job checks the
Training Engine against PostgreSQL with its own Bundler lockfile.

## AI-assisted development

[`AGENTS.md`](AGENTS.md) records shared project conventions. An optional
workflow is to scope the product change with the author, investigate in
OpenChamber Plan, implement a small change in Build, and use a local,
read-only Reviewer for independent review. Local agent configurations and
skills are optional.

The project author owns product and architectural decisions, verifies changes,
and manages Git history, including commits, pushes, and merges.

## Previous prototype

The [prototype archive](docs/archive/original-vision.md) explains why TrainIQ
was reset to a small working monorepo and what the project learned from it.
