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

### Demo data

After the full-stack setup below, run `pnpm dev --demo` to display synthetic
training overview data without an Intervals.icu account or API key. Demo is
loopback-only and cannot be combined with `--lan`. Only the overview is
synthetic; Training Philosophy changes still persist in the local database.
Stop the existing Web listener before switching between demo and live modes.
The `doctor` commands check normal mode and do not match a demo Web listener.
For Mobile, start the demo stack first, then use `pnpm ios --demo` or
`pnpm android --demo` in another terminal.

### First-time setup

Already set up? Skip to [daily startup](#daily-startup).

1. **Install the tools.** Use Node.js 22 (22.22+), 24 (24.3+), or 26+, and
   pnpm `10.34.6`. Use `corepack enable` if Corepack is installed, or install
   the pinned pnpm version directly.
2. **For Web-only work**, from the repository root:

   ```sh
   pnpm run setup --web
   pnpm dev:web
   ```

   This opens the Web shell and language settings without Rails, PostgreSQL,
   or native tools. For saved training targets, continue with the full setup.
3. **For the full stack**, install Ruby `4.0.10` and Bundler `4.0.20`
   using the [Training Engine's Ruby guide](apps/training-engine/README.md#ruby-and-bundler).
   Follow the [PostgreSQL guide](apps/training-engine/README.md#postgresql) once
   to configure the password, application role, and host password file. Docker
   Compose is the default; [native PostgreSQL](apps/training-engine/README.md#native-postgresql)
   is optional.
4. From the repository root, run `pnpm run setup`. It installs pinned workspace
   dependencies and the Rails bundle, creates `apps/web/.env.local` only if
   missing, and runs Rails `db:prepare` for development and test. Rerun after
   dependency or schema changes. It does not install system tools, rewrite
   credentials, or reset existing databases.
5. **Optional: set up Mobile.** Follow the [Mobile guide](apps/mobile/README.md)
   for Xcode and Bundler-pinned CocoaPods on iOS, or JDK 17 and the pinned
   Android SDK tools.

Use `pnpm run setup` and `pnpm run doctor` with `run`: bare `pnpm setup` and
`pnpm doctor` are pnpm's own commands.

#### Secret scanning

Install [Betterleaks 2.0.3](https://github.com/betterleaks/betterleaks/releases/tag/v2.0.3)
separately using the release for your platform and ensure `betterleaks` is on
`PATH`. Verify with `betterleaks version`. Both setup workflows configure the
versioned Git hook when no custom hooks are present; they do not install the
scanner. The hook blocks commits if Betterleaks is missing, fails, or detects
a finding. It scans staged additions, not unstaged changes or the complete
staged tree. Binary content and secrets split across unchanged lines may not
be detected. Betterleaks' built-in path exclusions also skip some text files,
including lockfiles such as `pnpm-lock.yaml` and SVG files, in the hook, CI, and
history scans. Review binary and excluded files manually. A protected,
temporary plaintext diff is removed on normal exit and handled signals, but
may remain after an uncatchable termination.

Setup configures hooks only when this directory is the root of its own Git
repository; a copy without `.git` inside another repository is left alone.
If setup reports an existing hook or `core.hooksPath`, it changes nothing.
Integrate `.githooks/pre-commit` into the existing pre-commit hook, preserving
its other checks and propagating a nonzero exit; don't replace existing hooks.
For example, from a hook in this checkout, call the versioned script and exit
nonzero if it fails. If a scan fails, review the redacted finding and staged
changes locally; remove or rotate any real credential before retrying. For
scanner or policy errors, check the version, installation, and the policy file.
Do not share unredacted diffs or logs.

To scan locally available Git history with the same policy as CI, from the
repository root:

```sh
unset BETTERLEAKS_CONFIG BETTERLEAKS_CONFIG_TOML BETTERLEAKS_IGNORE_FILE BETTERLEAKS_VALIDATE BETTERLEAKS_ANALYZE BETTERLEAKS_FINGERPRINT_HMAC_KEY
betterleaks git . --include=merges --config .betterleaks.toml --no-allow-signatures --validate=false --analyze=false --redact --exit-code 1 --no-banner
```

CI downloads the pinned 2.0.3 Linux release, verifies its SHA-256, checks full
fetched history, and runs the hook's real-scanner integration test. Neither
scan validates or analyzes credentials remotely. The Git history scan includes
merge patches, but doesn't cover untracked files or all possible Git objects.

`.betterleaks.toml` extends the built-in rules. Each exception requires an
exact match on the repository-relative path, detection rule, reviewed public
value and full source line, including indentation. Exceptions cover the former
PostgreSQL setup examples, two CocoaPods checksums and examples in generated
Ruby API documentation. They apply across revisions, so reintroducing an
identical example at the same path remains exempt.

Verify the provenance of each new finding before adding an equally narrow
exception. Never publish secrets or their hashes, exclude entire files or
directories, or disable rules. Redaction protects reported values, but
surrounding context and temporary input may still contain sensitive data.

To cancel a foreground installer during setup, press **Ctrl+C** in the setup
terminal. Sending SIGTERM only to the launcher does not guarantee cleanup of
installer descendants. The direct package-manager commands remain available in
[Maintenance](#maintenance) as an alternative.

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

From the repository root on macOS or Linux:

```sh
pnpm dev
```

This starts or reuses Compose PostgreSQL, Rails, and Web. When it prints
`http://127.0.0.1:3000/settings`, it has verified the application database and
read access through the Web API. `pnpm dev:web` checks and runs only Web.
No Intervals.icu key is needed to start either workflow.

After [Mobile setup](apps/mobile/README.md), run `pnpm ios` or `pnpm android`
in a second terminal with `pnpm dev` running. These commands handle Metro
and, for Android, ADB forwarding. Use `--help` for target selection; an
unambiguous virtual device can be started when none is running. Physical iPhone LAN access uses the
[separate device instructions](apps/mobile/README.md#physical-iphone-on-a-trusted-network).

`pnpm run doctor` diagnoses the full stack without starting services. Add
`web`, `ios`, or `android` to select a smaller workflow. The launcher reuses
Web, Rails and Metro only when they identify themselves as started by this checkout's
launcher with matching settings. A manually started server, even in
this checkout, lacks that identity. If a port is occupied, inspect the existing
listener and stop it yourself if appropriate before retrying. Startup
prints a log path under the ignored `.dev-logs/` directory for each service it
starts; keep `.dev-logs/identity-key` while launcher sessions are active.
The identity is presented by the live service, not inferred from a PID or file.
It assumes trusted local users and, in LAN mode, a trusted network: an observer
who obtains the identity can impersonate the service.

Use `pnpm logs` to see log targets, or `pnpm logs web`, `pnpm logs engine`,
`pnpm logs metro`, `pnpm logs native`, and `pnpm logs db` to inspect them.
Active launcher logs are followed when detectable using `lsof`; otherwise the
latest historical log is labeled and displayed. PostgreSQL uses Compose logs;
external databases have their own logging. Ctrl+C stops viewing, not the service.
Native and emulator startup logs can contain sensitive build or device details;
review them before sharing. Emulator startup log paths are printed at launch.

With the database already running, `pnpm console` opens the Training Engine
Rails development console using the launcher's local database configuration.
It does not start services.

#### Native PostgreSQL or local tool paths

The launcher defaults to the Compose database on `127.0.0.1:5433`. To use an
already running [dedicated native cluster](apps/training-engine/README.md#native-postgresql),
put these settings in the optional, ignored `.env.trainiq.local` at the root:

```dotenv
TRAINIQ_DATABASE=external
PGHOST=/absolute/path/to/the/private/socket/directory
PGPORT=5433
PGUSER=training_engine
```

Use literal paths. The launcher leaves that cluster running. It selects the
development and test databases by name and ignores inherited connection
overrides such as `DATABASE_URL`. If you use a separate libpq password file,
set `PGPASSFILE` to its absolute path in that same local file. You can also
set `JAVA_HOME`, `ANDROID_HOME`, or `ANDROID_SERIAL` there for Mobile.

### Manual service commands

Use these when debugging a single service or using custom host/port settings.
For native PostgreSQL, follow the [native connection and startup guide](apps/training-engine/README.md#native-postgresql)
instead of the Compose and TCP connection commands below.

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

Press **Ctrl+C** in the launcher terminal. It attempts to stop the host processes
and Compose database it started, leaving reused services and database volumes
alone. Mobile launchers leave physical devices and emulators running.

Cleanup is best-effort if a managed process leader exits unexpectedly: its
descendants may remain running. This is especially important for LAN-bound Web
or Metro, which can remain reachable on the network after the launcher exits.
Check for listeners on the relevant ports (including the LAN address), then
inspect each PID and its parent before deciding whether it belongs to your session:

```sh
lsof -nP -iTCP:3000 -iTCP:3001 -iTCP:8081 -sTCP:LISTEN
ps -p <PID> -o pid=,ppid=,pgid=,command=
ps -p <PPID> -o pid=,ppid=,pgid=,command=
```

Replace the placeholders with the observed IDs. Confirm ownership and check
the startup logs before terminating anything; a listener may be a reused or
unrelated service. If appropriate, stop it in its own terminal or send
`kill -TERM <PID>` only to the verified process. Check the ports again.

If you started services manually, stop them in their own terminals. Once
Rails is stopped, run the following only if you also want to stop this
checkout's Compose database:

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
