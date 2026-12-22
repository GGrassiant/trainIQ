import { constants, copyFileSync, createWriteStream, mkdirSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { finished } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import {
  childProcess, classifyService, createSession, httpCheck, portInUse, startLogged, waitUntilReady,
} from "./dev-process.mjs";
import { checkDatabaseConnection, checkDatabaseService, databaseOptions, prepareDatabase, startDatabase } from "./dev-database.mjs";
import { androidOptions, checkAdb, checkAndroidJava, checkAndroidSdk, checkBundler, checkJavaScript, checkJsDependencies, checkMobile, checkNode, checkPnpm, checkPods, checkRuby, checkRubyGems, checkXcode, doctorRuby, localOptions, webOptions, workflowFor } from "./dev-checks.mjs";
import { checkoutKey, hasServiceIdentity, metroReady, serviceIdentity } from "./dev-identity.mjs";
import { androidAppIsActive, androidForwarding, doctorAndroidTarget, launchNative, METRO_PORT, selectTarget, watchAndroidConnection } from "./dev-mobile.mjs";
import { lanAddress } from "./dev-network.mjs";
import { developmentMessages, heading, help, status } from "./dev-ui.mjs";
import { createDoctor } from "./dev-doctor.mjs";
import { configureHooks } from "./dev-hooks.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const pnpm = process.env.npm_execpath
  ? { command: process.execPath, args: [process.env.npm_execpath] }
  : { command: "pnpm", args: [] };
let webOrigin = "http://127.0.0.1:3000";
const engineOrigin = "http://127.0.0.1:3001";
let metroOrigin = `http://127.0.0.1:${METRO_PORT}`;
let networkHost = "127.0.0.1";

const webReady = identity => async () => await hasServiceIdentity(webOrigin, identity)
  && await httpCheck(`${webOrigin}/settings`, response => response.ok);
const webTargetsReady = () => httpCheck(`${webOrigin}/api/training-philosophy`, async response =>
  response.ok && ["saved", "unset"].includes((await response.json()).status));
function engineProbe(identity, athlete) {
  return async () => {
    if (!await hasServiceIdentity(engineOrigin, identity)) return false;
    if (!await httpCheck(`${engineOrigin}/up`, response => response.ok)) return false;
    return httpCheck(`${engineOrigin}/athletes/${athlete}/training_philosophy`, async response => {
      const body = await response.json();
      if (response.status === 404) return body.errors?.[0]?.code === "not_found";
      return response.ok && Number.isInteger(body.active_days_per_week) && Number.isInteger(body.rest_days_per_week);
    });
  };
}

async function runTask(session, label, executable, args, options, onOutput) {
  session.signal.throwIfAborted();
  const task = childProcess(executable.command, [...executable.args, ...args], onOutput
    ? { ...options, stdio: ["ignore", "pipe", "pipe"] } : options);
  let log;
  let logDone;
  let logPath;
  let started;
  let progress;
  if (onOutput) {
    const directory = path.join(root, ".dev-logs");
    mkdirSync(directory, { recursive: true });
    logPath = path.join(mkdtempSync(path.join(directory, "native-")), "output.log");
    status("starting", `Native build; the first build may take several minutes. Log: ${path.relative(root, logPath)}`);
    started = Date.now();
    progress = setInterval(() => status("starting", `Native operation still running (${Math.round((Date.now() - started) / 1000)}s). Log: ${path.relative(root, logPath)}`), 30_000);
    progress.unref();
    log = createWriteStream(logPath, { mode: 0o600 });
    logDone = finished(log);
    logDone.catch(error => session.abort(new Error(`Native log: ${error.message}`)));
    for (const stream of task.output) {
      stream.pipe(log, { end: false });
      createInterface({ input: stream }).on("line", line => {
        onOutput(line);
        if (/Successfully built the app|Installing the app|Installing "|Launching "|Starting the app/.test(line)) {
          const phase = /Successfully built the app/.test(line) ? "build complete"
            : /Installing/.test(line) ? "installing" : "launching";
          status("starting", `Native ${phase} (${Math.round((Date.now() - started) / 1000)}s)`);
        }
      });
    }
  }
  const release = session.own(task.stop);
  try {
    const result = await Promise.race([task.exited, session.aborted]);
    session.signal.throwIfAborted();
    if (result !== 0) {
      const hint = options.foreground && !process.stdin.isTTY
        ? " If confirmation is required, rerun from an interactive terminal."
        : "";
      const details = logPath ? ` After ${Math.round((Date.now() - started) / 1000)}s. Log: ${path.relative(root, logPath)}` : " See its output above.";
      throw new Error(`${label} failed (${result}).${details}${hint}`);
    }
    if (logPath) status("ready", `Native CLI finished in ${Math.round((Date.now() - started) / 1000)}s; confirming launch. Log: ${path.relative(root, logPath)}`);
    return logPath;
  } finally {
    clearInterval(progress);
    await task.stop();
    release();
    if (log) {
      log.end();
      await logDone;
    }
  }
}

async function inspectService(name, port, probe, doctor) {
  const state = await classifyService(port, probe, name === "Training Engine" ? "127.0.0.1" : networkHost);
  if (state === "conflict") {
    throw new Error(`Port ${port} is occupied, but ${name} did not match this checkout and configuration or failed readiness. Inspect the listener (\`lsof -nP -iTCP:${port} -sTCP:LISTEN\`). Stop it yourself if appropriate, then retry.`);
  }
  if (doctor) console.log(`${name}: ${state === "reusable" ? "ready (can reuse)" : `not running (port ${port} available)`}`);
  return state;
}

async function runService(session, name, port, probe, executable, args, options) {
  session.signal.throwIfAborted();
  // Inspect again after starting upstream dependencies before binding a port.
  if (await inspectService(name, port, probe, false) === "reusable") {
    status("reused", `${name} (${port})`);
    return;
  }
  const service = startLogged(session, root, name, executable.command, [...executable.args, ...args], options);
  service.exited.then(result => {
    if (!session.signal.aborted) session.abort(new Error(`${name} exited (${result}). Check its startup log above.`));
  });
  await waitUntilReady(name, probe, session.signal);
  status("ready", `${name} (${port})`);
}

async function setup(session, database) {
  console.log(configureHooks(root));
  await runTask(session, "JavaScript dependency installation", pnpm, ["install", "--frozen-lockfile"], { cwd: root, foreground: true });
  try {
    copyFileSync(path.join(root, "apps/web/.env.example"), path.join(root, "apps/web/.env.local"), constants.COPYFILE_EXCL);
    console.log("Web: created apps/web/.env.local from the template");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.log("Web: kept existing apps/web/.env.local");
  }
  if (!database) return;
  await prepareDatabase(session, database, runTask);
}

function identities(key, config, database, host) {
  const web = serviceIdentity(key, root, "web", [
    config.TRAINING_ENGINE_BASE_URL, config.TRAINING_ENGINE_ATHLETE_ID, config.INTERVALS_API_KEY, host,
  ]);
  const env = database?.options.env;
  const engine = env && serviceIdentity(key, root, "engine", [env.PGHOST, env.PGPORT, env.PGUSER, env.PGPASSFILE]);
  return { web, engine };
}

async function runDoctor(session, selection) {
  const { workflow } = selection;
  const mobileWorkflow = workflow === "ios" || workflow === "android";
  const full = workflow !== "web";
  const doctor = createDoctor();
  await doctor.check("Node", [], () => {
    checkNode();
    return { message: process.versions.node };
  });
  await doctor.check("pnpm", [], () => ({ message: checkPnpm(root, pnpm) }));
  await doctor.check("Web dependencies", [], () => checkJsDependencies(root, "web"));
  if (mobileWorkflow) await doctor.check("Mobile dependencies", [], () => checkJsDependencies(root, workflow));
  const local = await doctor.check("Local settings", [], () => ({ value: localOptions(root) }));
  const config = await doctor.check("Web configuration", ["Web dependencies"], async () => ({
    value: await webOptions(root, full),
  }));
  if (config) {
    await doctor.check("Intervals.icu", ["Web configuration"], () => config.INTERVALS_API_KEY
      ? { message: "configured (not tested)" }
      : { warning: true, message: "optional key missing; live activity is unavailable" });
  } else {
    doctor.skip("Intervals.icu", "Web configuration unavailable");
  }

  let database;
  let databaseState;
  if (full) {
    const ruby = workflow === "dev"
      ? await doctor.check("Ruby", [], () => doctorRuby(root))
      : undefined;
    if (workflow === "dev") {
      await doctor.check("Bundler", ["Ruby"], () => ({ message: checkBundler(root, ruby) }));
      await doctor.check("Rails gems", ["Ruby", "Bundler"], () => checkRubyGems(root, ruby));
    }
    database = await doctor.check("Database settings", ["Local settings"], () => ({
      value: databaseOptions(root, local, ruby),
    }));
    if (workflow === "dev") {
      if (database?.mode === "compose") {
        await doctor.check("Port 5433", [], async () => ({
          message: await portInUse(5433) ? "occupied; checking PostgreSQL service identity" : "available",
        }));
      }
      databaseState = await doctor.check("PostgreSQL service", ["Database settings"], async () => {
        const value = await checkDatabaseService(database);
        return { value, message: value === "stopped" ? "stopped; pnpm dev will start it" : `${value} (not started by doctor)` };
      });
      if (databaseState === "stopped") {
        doctor.skip("PostgreSQL connection and schema", "service is stopped; run pnpm dev after setup");
      } else {
        await doctor.check("PostgreSQL connection and schema", ["Database settings", "PostgreSQL service", "Rails gems"],
          () => checkDatabaseConnection(database));
      }
    }
  }

  let mobile;
  if (mobileWorkflow) {
    let targetPrerequisite;
    if (workflow === "android") {
      mobile = await doctor.check("Android configuration", ["Local settings"], () => ({ value: androidOptions(root, local) }));
      await doctor.check("Android Java", ["Android configuration"], () => ({ message: checkAndroidJava(mobile) }));
      await doctor.check("Android SDK", ["Android configuration"], () => ({ message: checkAndroidSdk(mobile) }));
      await doctor.check("ADB", ["Android configuration"], () => checkAdb(mobile));
      targetPrerequisite = "ADB";
    } else {
      await doctor.check("Xcode", [], () => ({ message: checkXcode() }));
      await doctor.check("iOS Pods", [], () => checkPods(root));
      mobile = { cwd: path.join(root, "apps/mobile"), env: process.env };
      targetPrerequisite = "Xcode";
    }
    if (workflow === "android" && mobile) {
      const target = await doctor.check("ADB server", [targetPrerequisite], async () => ({
        value: await doctorAndroidTarget(mobile, selection) ?? null,
        message: "checked without starting ADB",
      }));
      if (target === null) {
        doctor.skip("Native target", "ADB server unavailable or endpoint unsupported; run `adb start-server` and retry");
      } else {
        await doctor.check("Native target", ["ADB server"], () => ({ message: target }));
      }
    } else {
      await doctor.check("Native target", [targetPrerequisite], async () => {
        const target = await selectTarget(workflow, mobile, selection, session, true);
        return target.includes("(not") ? { warning: true, message: target } : { message: target };
      });
    }
  }

  // Port availability can be diagnosed even when a configuration or identity
  // prerequisite is missing; never declare an unidentified listener reusable.
  const key = await doctor.check("Checkout identity", [], () => ({ value: checkoutKey(root) ?? null }), true);
  const expected = config && (!full || database) ? identities(key, config, database, "127.0.0.1") : undefined;
  let railsState;
  if (full) {
    await doctor.check("Port 3001", [], async () => ({
      message: await portInUse(3001) ? "occupied; checking service identity" : "available",
    }));
    railsState = await doctor.check("Training Engine :3001", ["Port 3001", "Web configuration", "Database settings", "Checkout identity"], async () => {
      const value = await inspectService("Training Engine", 3001, engineProbe(expected.engine, config.TRAINING_ENGINE_ATHLETE_ID), false);
      if (mobileWorkflow && value !== "reusable") throw new Error("Not running. Start `pnpm dev` before launching Mobile.");
      return { value, message: value === "reusable" ? "ready (can reuse)" : "inactive; pnpm dev will start it" };
    });
  }
  await doctor.check("Port 3000", [], async () => ({
    message: await portInUse(3000) ? "occupied; checking service identity" : "available",
  }));
  const webDependencies = ["Port 3000", "Web configuration", "Checkout identity"];
  if (full) webDependencies.push("Database settings");
  const webState = await doctor.check("Web :3000", webDependencies, async () => {
    const value = await inspectService("Web", 3000, webReady(expected.web), false);
    if (mobileWorkflow && value !== "reusable") throw new Error("Not running. Start `pnpm dev` before launching Mobile.");
    return { value, message: value === "reusable" ? "ready (can reuse)" : "inactive; startup will start it" };
  });
  if (mobileWorkflow) {
    await doctor.check(`Metro :${METRO_PORT}`, ["Checkout identity"], async () => {
      const probe = () => metroReady(metroOrigin, serviceIdentity(key, root, "metro", ["127.0.0.1", METRO_PORT]));
      const value = await inspectService("Metro", METRO_PORT, probe, false);
      return { message: value === "reusable" ? "ready (can reuse)" : "inactive; Mobile startup will start it" };
    });
  }
  if (full) {
    if (railsState === "reusable" && webState === "reusable") {
      await doctor.check("Web training targets", ["Training Engine :3001", "Web :3000"], async () => {
        if (!await webTargetsReady()) throw new Error("Cannot read targets. Check Web and Training Engine logs.");
      });
    } else {
      doctor.skip("Web training targets", "Web and Training Engine are not both ready");
    }
  }
  return doctor.finish();
}

async function main(session, selection) {
  const { workflow, doctor, setup: preparing } = selection;
  if (doctor) {
    if (!await runDoctor(session, selection)) process.exitCode = 1;
    return;
  }
  checkJavaScript(root, selection, pnpm);
  const local = localOptions(root);
  const host = selection.lan ? lanAddress(selection.address ?? local.TRAINIQ_LAN_ADDRESS) : "127.0.0.1";
  networkHost = host;
  webOrigin = `http://${host}:3000`;
  metroOrigin = `http://${host}:${METRO_PORT}`;

  if (workflow === "ios" || workflow === "android") {
    const mobile = checkMobile(root, workflow, local);
    mobile.root = root;
    const config = await webOptions(root, true);
    if (selection.lan) config.INTERVALS_API_KEY = "";
    const identity = identities(checkoutKey(root), config, databaseOptions(root, local), host);
    const rails = await inspectService("Training Engine", 3001, engineProbe(identity.engine, config.TRAINING_ENGINE_ATHLETE_ID), false);
    const web = await inspectService("Web", 3000, webReady(identity.web), false);
    if (rails !== "reusable" || web !== "reusable" || !await webTargetsReady()) {
      throw new Error("Mobile needs this checkout's local Web and Training Engine APIs. Start `pnpm dev` in a separate terminal first.");
    }
    const metroIdentity = serviceIdentity(checkoutKey(root, true), root, "metro", [host, METRO_PORT]);
    const metroProbe = () => metroReady(metroOrigin, metroIdentity);
    await inspectService("Metro", METRO_PORT, metroProbe, false);
    const target = await selectTarget(workflow, mobile, selection, session);
    if (workflow === "android") androidForwarding(session, mobile, target);
    await runService(session, "Metro", METRO_PORT, metroProbe, pnpm,
      ["--filter", "mobile", "start", "--host", host, "--port", String(METRO_PORT)],
      { cwd: root, env: { ...process.env, TRAINIQ_DEV_IDENTITY: metroIdentity } });
    let nativeLog;
    try {
      await launchNative(workflow, target,
        async (args, onOutput) => { nativeLog = await runTask(session, `${workflow} launch`, pnpm, args, { cwd: root, env: mobile.env }, onOutput); },
        () => waitUntilReady("TrainIQ on Android", () => androidAppIsActive(mobile, target), session.signal, 5_000)
          .then(() => true), selection.targetType);
    } catch (error) {
      throw new Error(`${error.message}${nativeLog ? ` Log: ${path.relative(root, nativeLog)}` : ""}`);
    }
    if (workflow === "android") watchAndroidConnection(session, mobile, target);
    console.log("Native launch confirmed. JavaScript bundle and API activity not yet verified.");
    console.log("If Metro logs show Watchman MustScanSubDirs/UserDropped, see apps/mobile/README.md; no watches are reset automatically.");
    console.log("Press Ctrl+C to end this session.");
    return session.waitForShutdown();
  }

  const database = workflow === "dev" ? databaseOptions(root, local, checkRuby(root, preparing)) : undefined;
  if (database) await checkDatabaseService(database);
  session.signal.throwIfAborted();
  if (preparing) {
    await setup(session, database);
    console.log("Setup completed successfully. Next: pnpm dev" + (database ? "" : ":web"));
    return;
  }

  const config = await webOptions(root, Boolean(database));
  if (selection.lan) {
    config.INTERVALS_API_KEY = "";
  }
  const messages = developmentMessages(selection.lan, webOrigin, Boolean(database), config.INTERVALS_API_KEY);
  console.log(messages.mode);
  const identity = identities(checkoutKey(root, true), config, database, host);
  const engineReady = database ? engineProbe(identity.engine, config.TRAINING_ENGINE_ATHLETE_ID) : undefined;
  const webProbe = webReady(identity.web);
  if (engineReady) await inspectService("Training Engine", 3001, engineReady, false);
  await inspectService("Web", 3000, webProbe, false);
  if (messages.warning) status("warning", messages.warning);

  if (database) {
    await startDatabase(session, database);
    checkDatabaseConnection(database);
    await runService(session, "Training Engine", 3001, engineReady, database.rubyPrefix, ["ruby", "bin/dev"], {
      ...database.options, env: { ...database.options.env, TRAINIQ_DEV_IDENTITY: identity.engine },
    });
  }
  await runService(session, "Web", 3000, webProbe, pnpm, ["--filter", "web", "dev", ...(selection.lan ? ["--host", host] : [])], {
    cwd: root, env: { ...process.env, ...config, NODE_ENV: "development", TRAINIQ_DEV_IDENTITY: identity.web, TRAINIQ_DEV_LAN: selection.lan ? "1" : "0" },
  });
  if (database && !await webTargetsReady()) {
    throw new Error("Web started but cannot read training targets. Check the Web and Training Engine logs and apps/web/.env.local.");
  }
  console.log(messages.ready);
  return session.waitForShutdown();
}

let selection;
try {
  selection = workflowFor(process.argv[2], process.argv.slice(3));
  if (selection.help) {
    console.log(help(selection.help));
    process.exit(0);
  }
} catch (error) {
  console.error(`TrainIQ: ${error.message}`);
  process.exit(1);
}
heading(selection.doctor ? `doctor ${selection.workflow}` : selection.setup ? `setup ${selection.workflow}` : selection.workflow);
const session = createSession();
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => session.abort(new Error(signal)));
try {
  await main(session, selection);
  session.signal.throwIfAborted();
} catch (error) {
  if (error.message !== "SIGINT" && error.message !== "SIGTERM") {
    console.error(`[failed] TrainIQ: ${error.message}`);
    process.exitCode = 1;
  }
} finally {
  await session.close();
  if (!selection.doctor && !selection.setup) status("stopped", "Session ended; reused services and devices were left running.");
}
