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
keep servers on loopback except for the temporary
[trusted-network iPhone setup](apps/mobile/README.md#physical-iphone-on-a-trusted-network).
Connecting Intervals.icu is optional; keep any real athlete data local.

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
Typography and responsive layout decisions stay in each app.

## Local development

### First-time setup

Already set up? Skip to [daily startup](#daily-startup).

1. **Install the tools.** Use Node.js 22 (22.22+), 24 (24.3+), or 26+, and
   pnpm `10.34.6`. Use `corepack enable` if Corepack is installed, or install
   the pinned pnpm version directly.
2. **Install JavaScript dependencies and configure Web.** From the cloned
   repository root, run the commands below. `cp -n` preserves an existing
   `.env.local`.

   ```sh
   pnpm install --frozen-lockfile
   cp -n apps/web/.env.example apps/web/.env.local
   ```

3. **Set up Rails tooling.** Install Ruby `4.0.10` and Bundler `4.0.20`
   using the [Training Engine's Ruby guide](apps/training-engine/README.md#ruby-and-bundler).
4. **Set up PostgreSQL 18.** Install and start Docker Engine with Compose, then
   follow the [PostgreSQL guide](apps/training-engine/README.md#postgresql) to
   configure credentials, start the database, and create the `training_engine`
   role. A [native PostgreSQL option](apps/training-engine/README.md#native-postgresql)
   remains available.
5. **Install Rails dependencies and prepare both databases.** From
   `apps/training-engine/`, run `bundle install`, then follow the
   [database preparation steps](apps/training-engine/README.md#prepare-rails-databases)
   with PostgreSQL running.
6. **Optional: set up Mobile.** Follow the [Mobile guide](apps/mobile/README.md)
   for Xcode and Bundler-pinned CocoaPods on iOS, or JDK 17 and the pinned
   Android SDK tools.

#### Web configuration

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

### Daily startup

Start PostgreSQL, Rails, and Web for training targets. Web alone can serve
language settings and, with a configured key, the live Intervals.icu
dashboard. Skip Terminal 1 if PostgreSQL is already running.
Terminals 4 and 5 are only needed for Mobile development.
For native PostgreSQL, use the [native startup and connection settings](apps/training-engine/README.md#native-postgresql)
instead of the Docker commands below.

| Service | Local address | Port |
| --- | --- | --- |
| PostgreSQL 18 | `127.0.0.1` (Docker) | `5433` |
| Training Engine | `http://127.0.0.1:3001` | `3001` |
| Web and Mobile API | `http://127.0.0.1:3000` | `3000` |
| Metro (optional) | `http://127.0.0.1:8081` | `8081` |

#### Terminal 1: PostgreSQL

With Docker running, from the repository root:

```sh
docker compose up -d --wait
```

#### Terminal 2: Training Engine

From the repository root:

```sh
cd apps/training-engine
unset DATABASE_URL PRIMARY_DATABASE_URL PGHOSTADDR PGSERVICE PGPASSWORD PGPASSFILE BUNDLE_GEMFILE
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=training_engine
RAILS_ENV=development BINDING=127.0.0.1 PORT=3001 bin/dev
```

#### Terminal 3: Web

From the repository root:

```sh
pnpm --filter web dev
```

Open [Web Settings](http://127.0.0.1:3000/settings) to read or save training targets.

#### Terminal 4: Metro (optional)

From the repository root:

```sh
pnpm --filter mobile start --host 127.0.0.1 --port 8081
```

#### Terminal 5: iOS or Android (optional)

From the repository root, start iOS in the simulator:

```sh
pnpm --filter mobile ios --no-packager
```

For a physical iPhone, use the separate
[trusted-network setup](apps/mobile/README.md#physical-iphone-on-a-trusted-network).

For Android, start an emulator or connect a USB-debugging device, then run
from the repository root. This **macOS** example assumes the default SDK
location and an installed JDK 17. On other setups, use your own SDK and JDK 17
paths for the two exports, as described in the [Android setup](apps/mobile/README.md#android).

```sh
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17)}"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
pnpm --filter mobile android --no-packager
```

These commands assume one connected Android target. See the
[Mobile run guide](apps/mobile/README.md#run) for device selection.

### Daily shutdown

Press **Ctrl+C** in the Web, Rails, and Metro terminals. Close the native app or
emulator if you are done with Mobile. After Rails has stopped, from the
repository root stop the Docker database:

```sh
docker compose down
```

### Maintenance

- Run `pnpm install --frozen-lockfile` from the root after JavaScript dependency
  or lockfile changes.
- Run `bundle install` in `apps/training-engine/` or `apps/mobile/` when that
  app's Gemfile or lockfile changes. Keep the two bundles separate.
- Use `docker compose ps` or `docker compose logs postgres` from the root to
  inspect PostgreSQL. `docker compose down` preserves its named volume; see the
  [database guide](apps/training-engine/README.md#postgresql) for credentials,
  storage, and the native alternative.
- Run `bundle exec pod install` from `apps/mobile/ios/` after iOS native
  dependencies change, including React Native dependencies that add or change pods.
- With PostgreSQL running and the [Rails connection exports](apps/training-engine/README.md#prepare-rails-databases)
  set, run `RAILS_ENV=development bin/rails db:prepare` from
  `apps/training-engine/` after schema changes. Run `RAILS_ENV=test bin/rails db:prepare`
  if the test database is new or its schema needs updating.
- After changing shared design tokens, run `pnpm --filter web tokens:generate`
  from the root and include the regenerated CSS.
- After changing Rails gems or DSL declarations that affect Sorbet signatures,
  follow the [Tapioca regeneration commands](apps/training-engine/README.md#typing)
  and include the updated RBI files.

### Verification

Choose relevant checks using [Proportional Verification](AGENTS.md#proportional-verification).
From the repository root:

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

For a local production-build preview, stop Vite, then run `pnpm --filter web build`
and `pnpm --filter web start` from the root.
`start` runs Nitro on `127.0.0.1:3000` and uses the same `.env.local`. For
deployment, supply environment values explicitly when invoking
`.output/server/index.mjs` from `apps/web`; `NITRO_HOST` and `NITRO_PORT`
configure the listener. The Rails philosophy routes exist only in development
and test.

[Engineering guidelines](AGENTS.md) · [V1 roadmap and architecture](ROADMAP.md) ·
[Prototype archive](docs/archive/original-vision.md)
