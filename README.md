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

## Current status and stack

Both apps show a **read-only Intervals.icu training overview**: Fitness,
Fatigue, Form, and recent activities. Planning, recommendations, calendar
publishing, and automatic reconciliation are roadmap capabilities.

| Area | Implemented today | Proposed or under evaluation |
| --- | --- | --- |
| Web | TanStack Start, TanStack Router, Vite, React, TypeScript | TanStack Query when needed |
| Mobile | React Native Community CLI (no Expo), TypeScript, TanStack Query | Same platform; distinct daily training experience |
| Backend and data | Node.js via TanStack Start and Nitro, JSON endpoint for mobile, server-side Intervals.icu reads validated with Zod | tRPC, PostgreSQL |
| Automation and AI | Not implemented | Bounded Rails automation; TanStack AI as a candidate |
| Development and quality | pnpm workspace, Vitest, Jest, GitHub Actions CI | Deployment and AI evaluation |

The web app reads from a server-only Intervals.icu integration. Mobile calls
the web app's JSON endpoint, so the Intervals.icu key stays on the server.
`GET /api/training-overview` includes `detailsRestricted: true` only for
restricted activities; their dates remain available and their detail fields
are `null`. See the
[roadmap and proposed architecture](ROADMAP.md#proposed-target-architecture)
and the [product roadmap](ROADMAP.md#product-direction).

Web displays English, French, or Spanish based on the browser’s language preferences,
with English as the fallback and regional date and number formats. The
catalogues live in `packages/translations`. The Mobile app and its JSON API
are unchanged.

**Trusted local development only.** The web page and mobile API have no
TrainIQ access controls today. Keep real athlete data within trusted local
development until access control is implemented.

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
and pushes to `main`, using a frozen lockfile.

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
