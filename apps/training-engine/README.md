# TrainIQ Training Engine

This standalone Rails API owns training domain data, business invariants,
lifecycle management, and persistence. The foundation exposes Rails' built-in
`GET /up` and a local Training Philosophy API. Node/TanStack Start will call the
engine over REST JSON in a later change. Rails alone accesses its PostgreSQL
database.

V1 weekly planning is manual and athlete-driven. Future recommendations and
optimization belong in the Node.js application layer, with TanStack AI where
appropriate. AI proposes, Rails validates and persists, and the athlete decides.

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
bundle install
bundle --version
```

The engine's [`.ruby-version`](.ruby-version) selects Ruby **4.0.10** inside
this app. Bundler uses the version recorded in [`Gemfile.lock`](Gemfile.lock).

### PostgreSQL

Install [PostgreSQL 18](https://www.postgresql.org/download/) alongside any
existing PostgreSQL installation. On macOS with Homebrew, use
`brew install postgresql@18`, then select its binaries in this shell:

```sh
export PATH="$(brew --prefix postgresql@18)/bin:$PATH"
postgres --version
```

`postgres --version` should report 18.x (verified with 18.7). Use a separate
cluster for the engine; leave your existing cluster running. Initialize the
engine cluster once:

```sh
pg_root="$HOME/.local/share/trainiq-pg18"
mkdir -p "$pg_root"
chmod 700 "$pg_root"
initdb -D "$pg_root/data" --encoding=UTF8 --locale=C --auth-local=trust --auth-host=reject
```

Start the dedicated cluster as needed. It uses a private Unix socket on port
**5433** and has no TCP listener.

```sh
pg_root="$HOME/.local/share/trainiq-pg18"
pg_ctl -D "$pg_root/data" -l "$pg_root/server.log" \
  -o "-c listen_addresses='' -p 5433 -k '$pg_root'" start
```

Create the non-superuser role once, after starting the cluster:

```sh
createuser --host="$HOME/.local/share/trainiq-pg18" --port=5433 \
  --username="$(id -un)" --createdb training_engine
```

In each Rails terminal, configure the connection:

```sh
export PGHOST="$HOME/.local/share/trainiq-pg18" PGPORT=5433 PGUSER=training_engine
unset DATABASE_URL PRIMARY_DATABASE_URL
```

The role can create `training_engine_development` and `training_engine_test`
in this isolated cluster. If you use an existing PostgreSQL 18 instance,
point `PGHOST` and `PGPORT` at it and use a dedicated non-superuser role that
owns both databases. Rails supports `DATABASE_URL` for development. Tests
always select `training_engine_test` and use the PostgreSQL connection
settings above. Keep connection secrets and Rails credential keys outside
Git. The foundation needs no Rails master key or external API key.

### Prepare, start, and stop Rails

From `apps/training-engine/`, with PostgreSQL running:

```sh
bin/rails db:prepare
RAILS_ENV=test bin/rails db:prepare
bin/dev
```

In another shell, `curl --fail --include http://127.0.0.1:3001/up` should return
HTTP 200. `/up` checks Rails liveness; database setup is verified separately by
`db:prepare`.

Press **Ctrl+C** in the Rails terminal to stop the server. To stop the dedicated
database cluster, run:

```sh
pg_ctl -D "$HOME/.local/share/trainiq-pg18/data" stop
```

## Training Philosophy API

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

## Checks

From `apps/training-engine/`, with the test database prepared:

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
