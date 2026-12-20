# TrainIQ

**Train smarter. Keep it simple.**

TrainIQ is a multi-sport training planner built around an athlete-controlled
calendar. The V1 goal is to let athletes build and adapt their own training week.

## What's working

- **Web:** A read-only Intervals.icu dashboard, language settings, and editable
  weekly training targets. Planning navigation is in place; weekly planning,
  goals, and routines are still on the [roadmap](ROADMAP.md).
- **Mobile:** A read-only training overview and **Today**, **My Week**, and
  **My Profile** navigation. Planned sessions and weekly progress are future work.
- **Training Engine:** An independent Rails API persists training targets in
  PostgreSQL. Web Settings talks to it over server-to-server REST JSON.

Web uses TanStack Start and Router, Vite, Node.js via Nitro, and Mantine. Mobile
uses React Native Community CLI and TanStack Query. The apps share design tokens
and English, French, and Spanish translations. See the
[architecture and service boundaries](ROADMAP.md#architecture).

**Trusted local development only.** The Web app and its Mobile API have no
TrainIQ access controls. Use synthetic data for work on training targets and
keep servers on loopback. Connecting Intervals.icu is optional; keep any real
athlete data local.

## Design: Electric Endurance

The interface uses electric blue-violet for primary surfaces and controls, lime
for emphasis, and a magenta accent. These concept images show the intended
experience; they are not screenshots of implemented features.

![TrainIQ Mobile concept: Today, My Week, and My Profile](docs/design/mobile-concept.png)
![TrainIQ Web concept: weekly planning, goals, routines, and sync status](docs/design/web-concept.png)

The [shared tokens](packages/design-tokens/src/index.ts) define brand colors,
light and dark palettes, spacing, type sizes, and radii. Mobile consumes numeric
tokens through [`theme.ts`](apps/mobile/theme.ts); Web uses generated CSS
variables with `rem` sizing and maps them into its [Mantine theme](apps/web/src/theme.ts).
Typography and responsive layout decisions stay in each app. After editing
tokens, run `pnpm --filter web tokens:generate` and include the generated CSS.

## Local development

Use Node.js 22 (≥ 22.22), 24 (≥ 24.3), or ≥ 26, and pnpm `10.34.6`. If Corepack
is installed, run `corepack enable` to use the pinned pnpm version. Otherwise
install that version of pnpm directly or install Corepack separately first.

From the repository root:

```sh
pnpm install --frozen-lockfile
cp -n apps/web/.env.example apps/web/.env.local
pnpm --filter web dev
```

The copy is a one-time setup and preserves an existing `.env.local`. To read
and save training targets, start [PostgreSQL and Rails](apps/training-engine/README.md#local-setup)
and open [Web Settings](http://127.0.0.1:3000/settings). Language settings
work without Rails. See the [Mobile guide](apps/mobile/README.md) for native
prerequisites, Metro, and simulator or device commands.

### Web configuration

The ignored `apps/web/.env.local` keeps configuration on the server. Restart
Web after changing it.

- Training targets require `TRAINING_ENGINE_BASE_URL` and
  `TRAINING_ENGINE_ATHLETE_ID`. The [template](apps/web/.env.example) supplies
  the loopback URL and a synthetic UUID shared by all local visitors. The
  UUID is not authentication. The first explicit save creates the philosophy.
- `INTERVALS_API_KEY` is only required for the live dashboard and Mobile
  training overview. Get it from Intervals.icu → Settings → Developer Settings
  and keep it server-side. Without a key, those views show the existing load
  error and `GET /api/training-overview` returns `500`. Settings, Rails, and
  automated tests still work without a personal account.

For a local production-build preview, stop Vite, then run:

```sh
pnpm --filter web build
pnpm --filter web start
```

`start` runs Nitro on `127.0.0.1:3000` and uses the same `.env.local`. For
deployment, supply environment values explicitly when invoking
`.output/server/index.mjs` from `apps/web`; `NITRO_HOST` and `NITRO_PORT`
configure the listener. The Rails philosophy routes exist only in development
and test.

### Checks

```sh
pnpm -r run lint
pnpm --filter mobile format:check
pnpm -r run typecheck
pnpm --filter web test
pnpm --filter mobile test
pnpm --filter web tokens:check
pnpm --filter web build
git diff --exit-code -- apps/web/src/routeTree.gen.ts
```

See the [Training Engine checks](apps/training-engine/README.md#checks) for
Rails tests, lint, Sorbet, Tapioca, and security checks. [CI](.github/workflows/ci.yml)
runs separate Web, Mobile, and Training Engine jobs.

[Engineering guidelines](AGENTS.md) · [V1 roadmap and architecture](ROADMAP.md) ·
[Prototype archive](docs/archive/original-vision.md)
