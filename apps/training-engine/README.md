# TrainIQ Training Engine

This standalone Rails API owns training domain data, business invariants,
lifecycle management, and persistence. It exposes Rails' `GET /up` and the
development/test Training Philosophy API used by Web Settings over REST JSON.
Rails alone accesses its PostgreSQL database. See the
[project architecture](../../ROADMAP.md#architecture) for the boundary between
Rails, Node, and external integrations.

## Local setup

### Ruby and Bundler

Install [rbenv](https://github.com/rbenv/rbenv) and
[ruby-build](https://github.com/rbenv/ruby-build). On macOS with Homebrew, use
`brew install rbenv ruby-build` if needed. Run `rbenv init` to enable the shims,
then open a new shell. If `rbenv install` reports `definition not found` for
Ruby 4.0.10, update ruby-build (`brew upgrade ruby-build` on Homebrew).

From the repository root:

```sh
cd apps/training-engine
rbenv install -s "$(cat .ruby-version)"
ruby --version
bundle --version
```

The engine's [`.ruby-version`](.ruby-version) selects Ruby **4.0.10** inside
this app. Bundler **4.0.20** is recorded in [`Gemfile.lock`](Gemfile.lock).
If it is missing, run `gem install bundler -v 4.0.20` with the Engine's Ruby.

### PostgreSQL

Docker is the recommended local PostgreSQL setup. Rails and the other apps
still run on the host. Install and start a current Docker Engine with the
Compose plugin (or Docker Desktop), then follow these steps from the repository
root. Docker Engine 28 or later avoids a
[localhost publishing issue](https://docs.docker.com/engine/network/port-publishing/)
in older releases.

1. Create the root `.env` file if needed and restrict access before entering
   the password. This preserves any existing entries:

   ```sh
   (umask 077; touch .env; chmod 600 .env)
   ```

   Open `.env` in a local editor. Set `TRAINIQ_POSTGRES_PASSWORD` to a
   unique, locally chosen password containing only letters and digits.

   This is the PostgreSQL `postgres` superuser password, not the application
   password. The root `.env` is ignored by Git; never commit or share it. The
   image uses this value only when initializing an empty data volume.

2. Start PostgreSQL and wait for its health check:

   ```sh
   docker compose up -d --wait
   ```

   Check its status with `docker compose ps` and inspect startup errors with
   `docker compose logs postgres`. The health check verifies that PostgreSQL
   accepts connections; it does not verify application credentials or schema.

3. Create the application role once in the new Docker cluster. Start an
   interactive session:

   ```sh
   docker compose exec postgres psql -U postgres -d postgres
   ```

   At the `psql` prompt, run:

   ```sql
   CREATE ROLE training_engine WITH LOGIN CREATEDB NOSUPERUSER NOCREATEROLE NOREPLICATION;
   \password training_engine
   ```

   Enter a separate, locally chosen application password at the prompts, then
   exit with `\q`. `CREATEDB` lets Rails create its development and test
   databases; the application role is not a superuser. For the simple password
   file instructions below, choose a password containing only letters and
   digits.

4. Configure libpq on the host. Create `~/.pgpass` if needed and restrict access,
   preserving any existing entries:

   ```sh
   touch "$HOME/.pgpass"
   chmod 600 "$HOME/.pgpass"
   ```

   Open `~/.pgpass` in a local editor and add this line, replacing the
   placeholder with the application password entered above:

   ```text
   127.0.0.1:5433:*:training_engine:replace_with_your_application_password
   ```

   The database wildcard covers both application databases and the
   administrative `postgres` database Rails connects to when creating them.
   Entries for only the development and test databases are not sufficient for
   first-time preparation.

   Put it before any existing entry that could match this connection, including
   database-specific entries: libpq uses the first matching line. Alternatively,
   update stale entries for this Docker connection. Preserve unrelated entries
   and do not commit this file. For passwords containing `:` or `\`, escape each
   such character with a backslash; see the
   [PostgreSQL password file documentation](https://www.postgresql.org/docs/18/libpq-pgpass.html).
   Each Rails shell uses this file by default after the connection exports
   below are set.

5. From the root, run `pnpm run setup` to install the pinned bundle and prepare
   the development and test databases, or follow the
   [manual Rails preparation](#prepare-rails-databases).

The Docker volume is separate from any native PostgreSQL installation and
persists across `docker compose down` and container recreation. **Do not run
`docker compose down -v` unless you intend to delete the Docker databases**:
it removes the named volume. Back up any data you need first.

The database is published on `127.0.0.1:5433` only. Keep development on a
trusted machine: local users, Docker administrators, and containers with
network access may still be able to reach it. Docker container configuration
can expose the superuser password to users with Docker access. Changing the
root `.env` later does not change the password in an initialized cluster;
change PostgreSQL role passwords explicitly and update the corresponding local
credential files.

#### Switching from native PostgreSQL

The existing native cluster uses a private Unix socket and can coexist with the
Docker TCP listener. If another process already listens on `127.0.0.1:5433`,
resolve the port conflict deliberately before starting Docker; do not stop an
unrelated service. Docker starts with empty databases and does not import,
modify, or synchronize native data. Leave the native cluster and its files in
place; moving data requires a separate, deliberate backup and restore.

Select Docker or native PostgreSQL using the connection settings in each Rails
shell. To switch back to native, use the socket settings in the
[native guide](#native-postgresql); the `127.0.0.1` password-file entry does
not match that socket connection.

### Native PostgreSQL

As an alternative to Docker, keep or create a dedicated native cluster:

Install [PostgreSQL 18](https://www.postgresql.org/download/) alongside any
existing PostgreSQL installation. On macOS with Homebrew, use
`brew install postgresql@18`. Use the versioned tools and the dedicated
TrainIQ data directory for the following commands:

```sh
pg_bin="$(brew --prefix postgresql@18)/bin"
pg_root="$HOME/.local/share/trainiq-pg18"
"$pg_bin/postgres" --version
```

On another platform, set `pg_bin` to the directory containing the PostgreSQL
18 tools. The version should report 18.x. Initialize the cluster only if
`$pg_root/data/PG_VERSION` does not already exist:

```sh
mkdir -p "$pg_root"
chmod 700 "$pg_root"
"$pg_bin/initdb" -D "$pg_root/data" --encoding=UTF8 --locale=C \
  --auth-local=trust --auth-host=reject
```

Start the dedicated cluster as needed. It uses a private Unix socket on port
**5433** and has no TCP listener.

```sh
"$pg_bin/pg_ctl" -D "$pg_root/data" -l "$pg_root/server.log" \
  -o "-c listen_addresses='' -p 5433 -k '$pg_root'" -w start
```

If PostgreSQL reports `postmaster became multithreaded during startup` from a
shell with no locale set, retry the start command with `LC_ALL=C`.

Create the non-superuser role once, after starting the cluster:

```sh
env -u PGHOSTADDR -u PGSERVICE "$pg_bin/createuser" \
  --host="$pg_root" --port=5433 --username="$(id -un)" --createdb training_engine
```

Check the cluster from any shell with the same `pg_bin` and `pg_root`:

```sh
"$pg_bin/pg_ctl" -D "$pg_root/data" status
env -u PGHOSTADDR -u PGSERVICE "$pg_bin/pg_isready" \
  --host="$pg_root" --port=5433 --dbname=postgres --username=training_engine
```

The private socket directory limits local trust authentication to the OS user
that owns it. Use the commands above instead of starting or stopping the shared
PostgreSQL service. The dedicated `training_engine` database role is a
non-superuser with permission to create `training_engine_development` and
`training_engine_test`.

For each Rails shell, including test shells, select the native socket:

```sh
unset DATABASE_URL PRIMARY_DATABASE_URL PGHOSTADDR PGSERVICE PGPASSWORD PGPASSFILE BUNDLE_GEMFILE
export PGHOST="$HOME/.local/share/trainiq-pg18" PGPORT=5433 PGUSER=training_engine
```

For native daily startup, use the `pg_ctl` start command above; after stopping
Rails, stop only this dedicated cluster:

```sh
"$pg_bin/pg_ctl" -D "$pg_root/data" -m fast -w stop
```

### Prepare Rails databases

For Docker, from `apps/training-engine/`, set the connection in each Rails shell
(including shells that run tests). These settings select Docker and the
`~/.pgpass` entry rather than inherited libpq or Rails connection overrides:

```sh
unset DATABASE_URL PRIMARY_DATABASE_URL PGHOSTADDR PGSERVICE PGPASSWORD PGPASSFILE BUNDLE_GEMFILE
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=training_engine
```

For the native option, use the connection exports in the
[native guide](#native-postgresql) instead.

Run `bundle install` from `apps/training-engine/` at first setup and when this
app's gem dependencies change. With PostgreSQL running, prepare the databases
at first setup and after schema changes:

```sh
RAILS_ENV=development bin/rails db:prepare
RAILS_ENV=test bin/rails db:prepare
```

For regular Docker use, follow [daily startup](../../docs/development.md#daily-startup) and
[daily shutdown](../../docs/development.md#daily-shutdown). After starting Rails,
`curl --fail --include http://127.0.0.1:3001/up` checks liveness; `db:prepare`
verifies the database setup separately.

### Environment and alternate connections

Rails reads the exported connection settings through libpq. No Rails `.env`
file, master key, or external API key is needed locally. `bin/dev` defaults
to `127.0.0.1:3001` (`BINDING` and `PORT`); keep the development API on loopback.

For an alternate PostgreSQL 18 connection via libpq, first run
`unset DATABASE_URL PRIMARY_DATABASE_URL`: development gives either URL
precedence over libpq settings, so an inherited URL can redirect `db:prepare`.
Then set `PGHOST` (or `PGHOSTADDR` or `PGSERVICE`) and the matching libpq
settings, such as `PGPORT`, `PGUSER`, `PGSERVICEFILE`, or `PGPASSFILE`.
`PGPASSWORD` is also supported by libpq; keep it out of Git. Test always
selects `training_engine_test` independent of inherited URLs and uses libpq
settings to select the server, as CI does.

For a deployment, explicitly configure the production database through a
connection URL or libpq settings and `TRAINING_ENGINE_DATABASE_PASSWORD`.
Provision `SECRET_KEY_BASE` or configure the Rails credentials key
(`RAILS_MASTER_KEY`) as appropriate for that deployment. Production expects
a TLS-terminating reverse proxy. Optional server settings include
`RAILS_MAX_THREADS`, `PIDFILE`, `WEB_CONCURRENCY`, and `RAILS_LOG_LEVEL`.
`RAILS_ENV` selects the environment for Rails commands. The binstubs select
this app's Gemfile unless `BUNDLE_GEMFILE` is already set.

## Training Philosophy API

[`openapi.yaml`](openapi.yaml) is the Training Engine's HTTP contract. It
documents the Rails wire format; Web translates that format into its own
application types for Web and Mobile. Mobile continues to call Web.

These routes exist only in the Rails `development` and `test` environments.
Use the loopback server and synthetic athlete UUIDs. The caller supplies a
TrainIQ athlete UUID in the path; the engine stores one philosophy per UUID.
It does not verify that an athlete exists or that the caller owns the UUID.
Anyone who can reach these routes can read or change targets for a supplied
UUID. Keep the routes private until authentication and ownership checks exist.

```sh
url=http://127.0.0.1:3001/athletes/11111111-1111-4111-8111-111111111111/training_philosophy
curl -i -X PUT "$url" -H 'Content-Type: application/json' \
  --data '{"active_days_per_week":5,"cardio_sessions_per_week":3,"strength_sessions_per_week":2}'
curl -i "$url"
```

`PUT` requires all three fields as JSON integers. Active days can be 0–7;
session targets can be 0–2,147,483,647 (the PostgreSQL integer limit). Session
counts are independent of day counts. `PUT` creates (`201`) or replaces
(`200`) the entire set. `GET` returns `200` for saved targets or `404` if no
targets have been set. Both successful requests return the same JSON shape:

```json
{
  "active_days_per_week": 5,
  "rest_days_per_week": 2,
  "cardio_sessions_per_week": 3,
  "strength_sessions_per_week": 2
}
```

Rest days are read-only and calculated as seven minus active days. Errors
use an `errors` array with a `code` and, where applicable, a `field`. Invalid
UUIDs (`invalid_athlete_id`) and invalid bodies (`invalid_payload`) return
`400`; out-of-range counts (`out_of_range`) return `422`. An unset philosophy
returns `404` with `not_found`.

### Changing the contract

Update `openapi.yaml` alongside the Rails implementation and its integration
tests. The Rails tests check the OpenAPI document and validate real JSON
responses against the operation, status, and media type in the contract.
Keep behavioral assertions for rules such as derived rest days and rejection
of decimal notation, which JSON Schema does not enforce.

From the repository root, regenerate and check the Web declarations:

```sh
pnpm --filter web openapi:generate
pnpm --filter web openapi:check
```

Include the generated `apps/web/src/lib/training-engine.generated.d.ts` in
the same change. Update the Web adapter and its tests as needed; generated
types check the wire shapes at compile time, and Zod still validates responses
at runtime. CI checks generation drift in the Web job and response conformance
in the Training Engine job.

## Checks

From `apps/training-engine/`, with the [connection exports set and test
database prepared](#prepare-rails-databases):

```sh
bin/rails test
bin/rubocop
bundle exec srb tc
bin/tapioca gems --verify
CI=true bin/tapioca dsl --environment=test --verify
bin/brakeman --no-pager
bin/bundler-audit check --update
```

The independent Rails job runs these checks on GitHub's Ubuntu 26.04 runner
using the runner's PostgreSQL 18 service and the locked gem bundle.

## Typing

Use `# typed: true` for hand-written application code and `# typed: strict` for
new code that implements training rules. Add signatures at method boundaries
and let Sorbet infer local types. Use normal Rails model declarations and let
Tapioca generate their interfaces. Validate an unsaved record before relying
on types that assume a persisted record.

Keep generated RBI files with the changes that affect them. Run
`bin/tapioca gems` after changing gem versions and `bin/tapioca gems --all`
after upgrading Tapioca. For changes to routes, columns, associations, or
other Rails DSLs, prepare the test database and run
`CI=true bin/tapioca dsl --environment=test`. `CI=true` matches the eager
loading Rails uses on GitHub Actions.

For IDE diagnostics, open `apps/training-engine/` as the workspace and use
the Sorbet VS Code extension or run `bundle exec srb tc --lsp` with an LSP
client.
