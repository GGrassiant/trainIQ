import { mkdirSync, realpathSync, rmdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { capture, portInUse, waitUntilReady } from "./dev-process.mjs";
import { status } from "./dev-ui.mjs";

const composeFile = ["compose", "-f", "compose.yaml"];

export function databaseOptions(root, local, rubyPrefix) {
  const env = { ...process.env };
  for (const name of [
    "BUNDLE_GEMFILE", "DATABASE_URL", "PRIMARY_DATABASE_URL", "PGHOSTADDR",
    "PGSERVICE", "PGSERVICEFILE", "PGPASSWORD", "PGPASSFILE", "PGOPTIONS",
  ]) delete env[name];

  const mode = local.TRAINIQ_DATABASE ?? "compose";
  const host = local.PGHOST;
  if (mode !== "compose" && (mode !== "external" || !host || host.includes(",")
    || !(host.startsWith("/") || ["127.0.0.1", "localhost", "::1"].includes(host)))) {
    throw new Error("Set TRAINIQ_DATABASE=external and PGHOST to a private socket or loopback address in .env.trainiq.local.");
  }
  Object.assign(env, {
    RAILS_ENV: "development",
    BUNDLE_FROZEN: "true",
    BINDING: "127.0.0.1",
    PORT: "3001",
    PGHOST: mode === "compose" ? "127.0.0.1" : host,
    PGPORT: mode === "compose" ? "5433" : local.PGPORT ?? "5433",
    PGUSER: local.PGUSER ?? "training_engine",
    PGCONNECT_TIMEOUT: "3",
  });
  if (local.PGPASSFILE) env.PGPASSFILE = local.PGPASSFILE;
  return { mode, root, options: { cwd: `${root}/apps/training-engine`, env }, rubyPrefix };
}

function docker(root, args, message, timeout) {
  const result = capture("docker", args, { cwd: root, timeout: timeout ?? 8_000 });
  if (result.status !== 0) throw new Error(message);
  return result.stdout.trim();
}

function inspect(root, id) {
  const container = JSON.parse(docker(root, ["inspect", id], "Could not inspect the PostgreSQL container. Run `docker compose ps`.")).at(0);
  verifyCheckout(root, container);
  return container;
}

function verifyCheckout(root, container) {
  const labels = container.Config?.Labels;
  try {
    const working = labels?.["com.docker.compose.project.working_dir"];
    const files = labels?.["com.docker.compose.project.config_files"];
    if (!working || !files || files.includes(",") || !path.isAbsolute(working) || !path.isAbsolute(files)
      || realpathSync(working) !== realpathSync(root)
      || realpathSync(files) !== realpathSync(path.join(root, "compose.yaml"))) throw new Error();
  } catch {
    throw new Error("PostgreSQL Compose container belongs to another checkout or has ambiguous configuration. Inspect `docker compose ps` and its Compose labels; do not stop or replace it automatically.");
  }
}

function composeContainer(root) {
  const ids = docker(root, [...composeFile, "ps", "--all", "--quiet", "postgres"],
    "Could not list PostgreSQL containers. Run `docker compose ps` for details.");
  if (ids.includes("\n")) throw new Error("More than one Compose PostgreSQL container exists. Check `docker compose ps`.");
  return ids ? inspect(root, ids) : undefined;
}

export function ownsDatabase(current, started) {
  if (!current?.State.Running || current.Id !== started?.id) return false;
  if (started.startedAt) return current.State.StartedAt === started.startedAt;

  // The first inspection can fail after docker start succeeds. A later inspection
  // must show the same container started during our recorded command window.
  const timestamp = Date.parse(current.State.StartedAt);
  return timestamp >= Date.parse(started.earliest) && timestamp <= Date.parse(started.latest);
}

function dockerTime(root) {
  const timestamp = docker(root, ["info", "--format", "{{.SystemTime}}"],
    "Could not read the Docker daemon clock. Check Docker before retrying.");
  if (!Number.isFinite(Date.parse(timestamp))) throw new Error("Could not read the Docker daemon clock.");
  return timestamp;
}

function isOnlyStart(root, started) {
  const starts = docker(root, [
    "events", "--since", started.earliest, "--until", dockerTime(root),
    "--filter", "type=container", "--filter", "event=start", "--filter", `container=${started.id}`,
    "--format", "{{.Actor.ID}}",
  ], "Could not verify PostgreSQL's start event. Check `docker compose ps` before stopping it manually.");
  return starts === started.id;
}

export async function checkDatabaseService(database) {
  if (database.mode === "external") return "external";
  const { root } = database;
  const version = docker(root, ["compose", "version", "--short"], "Docker Compose is missing. Install Docker with the Compose plugin or select an external database.");
  if (!/^v?(?:[2-9]|\d{2,})\./.test(version)) throw new Error("Upgrade to Docker Compose v2 or later.");
  docker(root, ["info", "--format", "{{.ServerVersion}}"], "Docker is unavailable. Start Docker and rerun the command.");
  docker(root, [...composeFile, "config", "--quiet"],
    "Compose configuration is invalid. Set TRAINIQ_POSTGRES_PASSWORD in the root .env and run `docker compose config --quiet` for details.");
  if (composeContainer(root)?.State.Running) return "running";
  if (await portInUse(5433)) {
    throw new Error("Port 5433 is occupied by something other than this project's Compose PostgreSQL. Free it or configure an external database in .env.trainiq.local.");
  }
  return "stopped";
}

export async function startDatabase(session, database) {
  const { root } = database;
  if (database.mode === "external") {
    console.log("PostgreSQL: using external connection (unmanaged)");
    return;
  }

  let container = composeContainer(root);
  if (!container) {
    console.log("PostgreSQL: creating the Compose service");
    docker(root, [...composeFile, "create", "--no-recreate", "postgres"],
      "Could not create PostgreSQL. Run `docker compose create --no-recreate postgres` for details.", 120_000);
    container = composeContainer(root);
    if (!container) throw new Error("Compose did not create the PostgreSQL container.");
  }

  const { Id: id } = container;
  if (container.State.Running) {
    status("reused", "PostgreSQL (Compose container)");
  } else {
    session.signal.throwIfAborted();
    // Two launchers must not both claim the same stopped container.
    const lock = path.join(os.tmpdir(), `trainiq-postgres-${id}.lock`);
    try {
      mkdirSync(lock, { mode: 0o700 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      throw new Error(`Another session may be starting PostgreSQL. Check \`docker compose ps\` and retry. If no launcher is starting it, remove the stale directory: ${lock}`);
    }
    try {
      if (inspect(root, id).State.Running) {
        status("reused", "PostgreSQL (Compose container)");
      } else {
        console.log("PostgreSQL: starting (logs: docker compose logs postgres)");
        let started;
        session.own(() => {
          if (!started) return;
          let verified = false;
          try {
            const current = composeContainer(root);
            if (current && !current.State.Running) return;
            verified = ownsDatabase(current, started) && (started.startedAt || isOnlyStart(root, started));
          } catch {
            // Leave the container alone if Docker cannot establish ownership.
          }
          if (!verified) {
            console.warn("Cleanup: Could not verify PostgreSQL ownership; left it running. Check `docker compose ps` before stopping it manually.");
            return;
          }
          docker(root, ["stop", "--time", "5", id], "Could not stop PostgreSQL. Run `docker compose stop postgres`.", 15_000);
          status("stopped", "PostgreSQL (started by this session)");
        });
        const earliest = dockerTime(root);
        docker(root, ["start", id], "Could not start PostgreSQL. Check `docker compose logs postgres`.", 20_000);
        status("started", "PostgreSQL (Compose container)");
        started = { id, earliest };
        started.latest = dockerTime(root);
        const current = inspect(root, id);
        if (!ownsDatabase(current, started) || !isOnlyStart(root, started)) {
          throw new Error("PostgreSQL changed during startup. Check `docker compose ps` before retrying.");
        }
        started.startedAt = current.State.StartedAt;
      }
    } finally {
      rmdirSync(lock);
    }
  }
  await waitUntilReady("PostgreSQL (docker compose logs postgres)", () => {
    const { State: state, NetworkSettings: network } = inspect(root, id);
    if (!state.Running || state.Health?.Status === "unhealthy") {
      throw new Error("PostgreSQL is not healthy. Check `docker compose logs postgres`.");
    }
    const bindings = network.Ports?.["5432/tcp"];
    if (bindings?.length !== 1 || bindings[0].HostIp !== "127.0.0.1" || bindings[0].HostPort !== "5433") {
      throw new Error("Compose PostgreSQL must be bound only to 127.0.0.1:5433. Check `docker compose ps`.");
    }
    return state.Health?.Status === "healthy";
  }, session.signal, 60_000);
  status("ready", "PostgreSQL");
}

export function checkDatabaseConnection(database, preparing = false) {
  const { options, rubyPrefix } = database;
  const name = preparing ? "postgres" : "training_engine_development";
  const result = capture(rubyPrefix.command, [...rubyPrefix.args, "bundle", "exec", "ruby", "-rpg", "-e",
    "connection = PG.connect(dbname: ARGV.fetch(0)); puts connection.server_version", name], options);
  if (result.status !== 0) {
    const detail = /does not exist/.test(result.stderr ?? "") && !preparing
      ? "The development database or application role is missing. Follow the Training Engine PostgreSQL setup and run `pnpm run setup`."
      : "Cannot connect to PostgreSQL as the application role. Check the Training Engine PostgreSQL guide for role, connection, and password-file setup.";
    throw new Error(detail);
  }
  if (Math.floor(Number(result.stdout.trim()) / 10000) !== 18) {
    throw new Error("TrainIQ requires PostgreSQL 18. Select the Compose database or configure a PostgreSQL 18 connection.");
  }
  if (!preparing) {
    const migrations = capture(rubyPrefix.command, [...rubyPrefix.args, "bundle", "exec", "ruby", "bin/rails",
      "db:abort_if_pending_migrations"], { ...options, timeout: 20_000 });
    if (migrations.status !== 0) {
      throw new Error("Rails could not verify the development schema. Run `pnpm run setup` to prepare it; see the Training Engine guide if it still fails.");
    }
  }
}

export async function prepareDatabase(session, database, runTask) {
  const { options, rubyPrefix } = database;
  await runTask(session, "Training Engine bundle installation", rubyPrefix, ["bundle", "install"], { ...options, foreground: true });
  await startDatabase(session, database);
  checkDatabaseConnection(database, true);
  for (const RAILS_ENV of ["development", "test"]) {
    await runTask(session, `Rails ${RAILS_ENV} database preparation`, rubyPrefix, ["bundle", "exec", "ruby", "bin/rails", "db:prepare"],
      { ...options, env: { ...options.env, RAILS_ENV } });
  }
}
