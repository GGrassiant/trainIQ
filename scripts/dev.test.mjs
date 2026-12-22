import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { test } from "node:test";
import { checkJavaScript, checkPnpm, doctorRuby, supportedNode, workflowFor } from "./dev-checks.mjs";
import { databaseOptions, ownsDatabase, startDatabase } from "./dev-database.mjs";
import { checkoutKey, hasServiceIdentity, metroReady, serviceIdentity, webIdentity } from "./dev-identity.mjs";
import { createDoctor } from "./dev-doctor.mjs";
import { androidForwarding, doctorAndroidTarget, launchNative, nativeRunArgs, selectTarget } from "./dev-mobile.mjs";
import { lanAddress } from "./dev-network.mjs";
import { childProcess, classifyService, createSession, httpCheck, waitUntilReady } from "./dev-process.mjs";
import { hasLogWriter, resolveLog, runLogs } from "./dev-logs.mjs";
import { developmentMessages, mobileStackMessage } from "./dev-ui.mjs";
import { isolatedGitEnv, temporaryGit } from "./test-git.mjs";

test("demo options are explicit, loopback-only, and distinct from live identity", () => {
  for (const command of ["dev", "ios", "android"]) {
    assert.equal(workflowFor(command, ["--demo"]).demo, true);
  }
  assert.equal(workflowFor("ios", ["--demo", "--simulator", "Example"]).target, "Example");
  assert.throws(() => workflowFor("dev", ["--demo", "--lan"]), /cannot be combined/);
  assert.throws(() => workflowFor("ios", ["--lan", "--demo"]), /cannot be combined/);
  for (const command of ["dev", "ios", "android"]) {
    for (const args of [["--demo", "--lan"], ["--lan", "--demo"]]) {
      assert.throws(() => workflowFor(command, args), /Demo mode cannot be combined with --lan\./);
    }
  }
  assert.throws(() => workflowFor("web", ["--demo"]));
  const config = { INTERVALS_API_KEY: "" };
  const key = Buffer.alloc(32, 1);
  const demo = webIdentity(key, process.cwd(), config, "127.0.0.1", true);
  const live = webIdentity(key, process.cwd(), config, "127.0.0.1", false);
  assert.equal(demo, webIdentity(key, process.cwd(), config, "127.0.0.1", true));
  assert.equal(live, webIdentity(key, process.cwd(), config, "127.0.0.1"));
  assert.notEqual(demo, live);
});

test("mobile stack guidance matches the selected mode", () => {
  assert.match(mobileStackMessage(true), /Start `pnpm dev --demo`/);
  assert.match(mobileStackMessage(false), /Start `pnpm dev`/);
});

// Pass env unchanged: sanitizing it here would hide installer regressions.
function installHooks(root, env) {
  const script = `import { configureHooks } from ${JSON.stringify(new URL("./dev-hooks.mjs", import.meta.url).href)};
    console.log(configureHooks(process.argv[1]));`;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script, root], { env, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test("temporary Git isolation ignores inherited repository and configuration overrides", t => {
  const parent = mkdtempSync(path.join(os.tmpdir(), "trainiq-git-isolation-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = path.join(parent, "target");
  const foreign = path.join(parent, "unrelated");
  mkdirSync(root);
  mkdirSync(foreign);
  const foreignGit = temporaryGit(foreign);
  writeFileSync(path.join(foreign, "keep.txt"), "untouched\n");
  assert.equal(foreignGit("add", "keep.txt").status, 0);
  const config = readFileSync(path.join(foreign, ".git/config"));
  const index = readFileSync(path.join(foreign, ".git/index"));
  const inheritedConfig = path.join(parent, "global-config");
  writeFileSync(inheritedConfig, "[core]\n\thooksPath = foreign-hooks\n");
  const env = isolatedGitEnv({
    ...process.env,
    GIT_DIR: path.join(foreign, ".git"),
    GIT_WORK_TREE: foreign,
    GIT_INDEX_FILE: path.join(foreign, ".git/index"),
    GIT_CONFIG_GLOBAL: inheritedConfig,
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "core.hooksPath",
    GIT_CONFIG_VALUE_0: "foreign-hooks",
  });
  const git = temporaryGit(root, env);
  mkdirSync(path.join(root, ".githooks"));
  writeFileSync(path.join(root, ".githooks/pre-commit"), "hook");
  assert.match(installHooks(root, env), /Git hooks configured/);
  assert.equal(git("config", "--local", "--get", "core.hooksPath").stdout.trim(), ".githooks");
  writeFileSync(path.join(root, "target.txt"), "target\n");
  assert.equal(git("add", "target.txt").status, 0);
  assert.deepEqual(readFileSync(path.join(foreign, ".git/config")), config);
  assert.deepEqual(readFileSync(path.join(foreign, ".git/index")), index);
  assert.equal(readFileSync(path.join(foreign, "keep.txt"), "utf8"), "untouched\n");
  assert.equal(foreignGit("status", "--short").stdout, "A  keep.txt\n");
});

test("hook setup preserves existing hooks and custom paths", t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-hooks-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = isolatedGitEnv();
  const git = temporaryGit(root, env);
  const configure = () => installHooks(root, env);
  mkdirSync(path.join(root, ".githooks"));
  writeFileSync(path.join(root, ".githooks/pre-commit"), "hook");
  writeFileSync(path.join(root, ".git/hooks/pre-push"), "existing");
  assert.match(configure(), /existing hooks/);
  assert.equal(git("config", "--local", "--get", "core.hooksPath").status, 1);
  rmSync(path.join(root, ".git/hooks/pre-push"));
  assert.equal(git("config", "--local", "core.hooksPath", "custom-hooks").status, 0);
  assert.match(configure(), /already configured/);
  assert.equal(git("config", "--local", "--get", "core.hooksPath").stdout.trim(), "custom-hooks");
  git("config", "--local", "--unset", "core.hooksPath");
  assert.match(configure(), /Git hooks configured/);
  assert.equal(git("config", "--local", "--get", "core.hooksPath").stdout.trim(), ".githooks");
});

test("hook setup leaves an enclosing repository unchanged", t => {
  const outer = mkdtempSync(path.join(os.tmpdir(), "trainiq-hooks-outer-"));
  t.after(() => rmSync(outer, { recursive: true, force: true }));
  const env = isolatedGitEnv();
  temporaryGit(outer, env);
  const config = readFileSync(path.join(outer, ".git/config"));
  const root = path.join(outer, "trainiq");
  mkdirSync(path.join(root, ".githooks"), { recursive: true });
  writeFileSync(path.join(root, ".githooks/pre-commit"), "hook");
  assert.match(installHooks(root, env), /not changed.*own Git repository/);
  assert.deepEqual(readFileSync(path.join(outer, ".git/config")), config);
});

test("hook setup ignores inherited overrides for another repository", t => {
  const parent = mkdtempSync(path.join(os.tmpdir(), "trainiq-hooks-env-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const env = isolatedGitEnv();
  const foreign = path.join(parent, "foreign");
  mkdirSync(foreign);
  const foreignGit = temporaryGit(foreign, env);
  writeFileSync(path.join(foreign, "keep.txt"), "untouched\n");
  assert.equal(foreignGit("add", "keep.txt").status, 0);
  const foreignDir = path.join(foreign, ".git");
  const config = readFileSync(path.join(foreignDir, "config"));
  const index = readFileSync(path.join(foreignDir, "index"));
  const directory = { GIT_DIR: foreignDir };
  const worktree = { GIT_WORK_TREE: foreign };
  const common = { GIT_COMMON_DIR: foreignDir };
  const indexFile = { GIT_INDEX_FILE: path.join(foreignDir, "index") };
  const configFile = { GIT_CONFIG: path.join(foreignDir, "config") };
  const configValues = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.hooksPath", GIT_CONFIG_VALUE_0: "foreign-hooks" };
  const configParameters = { GIT_CONFIG_PARAMETERS: "'core.hooksPath'='foreign-hooks'" };
  const cases = [directory, worktree, common, indexFile, configFile, configValues, configParameters,
    { ...directory, ...worktree, ...common, ...indexFile, ...configFile, ...configValues, ...configParameters }];
  for (const [position, overrides] of cases.entries()) {
    const root = path.join(parent, `target-${position}`);
    mkdirSync(path.join(root, ".githooks"), { recursive: true });
    writeFileSync(path.join(root, ".githooks/pre-commit"), "hook");
    const git = temporaryGit(root, env);
    const label = Object.keys(overrides).join(", ");
    assert.match(installHooks(root, { ...env, ...overrides }), /Git hooks configured/, label);
    assert.equal(git("config", "--local", "--get", "core.hooksPath").stdout.trim(), ".githooks", label);
    assert.deepEqual(readFileSync(path.join(foreignDir, "config")), config, label);
    assert.deepEqual(readFileSync(path.join(foreignDir, "index")), index, label);
  }
});

test("pre-commit scans staged changes and propagates scanner failures", t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-hook-scan-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = isolatedGitEnv();
  const git = temporaryGit(root, env);
  assert.equal(git("config", "--local", "color.ui", "always").status, 0);
  assert.equal(git("config", "--local", "color.diff", "always").status, 0);
  writeFileSync(path.join(root, "example.txt"), "staged-marker\n");
  assert.equal(git("add", "example.txt").status, 0);
  assert.match(git("diff", "--cached").stdout, /\x1b\[/);
  writeFileSync(path.join(root, "example.txt"), "unstaged-marker\n");
  const scanner = path.join(root, "betterleaks");
  writeFileSync(scanner, `#!${process.execPath}
process.stdin.pipe(process.stdout);
`, { mode: 0o700 });
  const hook = path.resolve(".githooks/pre-commit");
  const hookEnv = { ...env, PATH: `${root}${path.delimiter}${env.PATH}` };
  const result = spawnSync(hook, [], { cwd: root, encoding: "utf8", env: hookEnv });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /staged-marker/);
  assert.doesNotMatch(result.stdout, /unstaged-marker/);
  assert.doesNotMatch(result.stdout, /\x1b\[/);
  writeFileSync(scanner, `#!${process.execPath}\nprocess.exit(1);\n`, { mode: 0o700 });
  assert.equal(spawnSync(hook, [], { cwd: root, env: hookEnv }).status, 1);
});

test("doctor reports independent failures and skips blocked checks", async () => {
  const entries = [];
  const doctor = createDoctor((kind, message) => entries.push([kind, message]));
  await doctor.check("Node", [], () => { throw new Error("Install Node"); });
  await doctor.check("Docker", [], () => { throw new Error("Start Docker"); });
  await doctor.check("pnpm", [], () => ({ message: "10.34.6" }));
  await doctor.check("Rails", ["Node"], () => assert.fail("dependency failed"));
  assert.equal(doctor.finish(), false);
  assert.deepEqual(entries.map(([kind]) => kind), ["failed", "failed", "ready", "skipped"]);
  assert.match(entries[3][1], /requires Node/);
});

test("doctor warnings do not fail and later checks still execute", async () => {
  const entries = [];
  const doctor = createDoctor((kind, message) => entries.push([kind, message]));
  await doctor.check("Intervals.icu", [], () => ({ warning: true, message: "optional key missing" }));
  await doctor.check("Web port", [], () => ({ message: "available" }));
  assert.equal(doctor.finish(), true);
  assert.deepEqual(entries.map(([kind]) => kind), ["warning", "ready"]);
});

test("doctor reports the version verified by Ruby resolution", t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-ruby-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "apps/training-engine"), { recursive: true });
  writeFileSync(path.join(root, "apps/training-engine/.ruby-version"), "4.0.10\n");
  const executable = { command: "ruby", args: [] };
  assert.deepEqual(doctorRuby(root, () => executable), { value: executable, message: "4.0.10" });
});

test("doctor exits nonzero after an independent prerequisite failure", async () => {
  const result = await import("node:child_process").then(({ spawnSync }) =>
    spawnSync(process.execPath, ["scripts/dev.mjs", "doctor", "web"], {
      encoding: "utf8", env: { ...process.env, npm_execpath: "/nonexistent/pnpm", NO_COLOR: "1" },
    }));
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Web dependencies/);
  assert.match(result.stderr, /pnpm/);
  assert.match(result.stdout, /failed/);
  assert.doesNotMatch(result.stdout, /\x1b/);
});

test("doctor distinguishes npm invocation from an outdated pnpm", t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-manager-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ packageManager: "pnpm@10.34.6" }));
  const agent = process.env.npm_config_user_agent;
  t.after(() => {
    if (agent === undefined) delete process.env.npm_config_user_agent;
    else process.env.npm_config_user_agent = agent;
  });
  const outdated = { command: process.execPath, args: ["-e", "console.log('8.0.0')", "--"] };
  process.env.npm_config_user_agent = "npm/10.0.0 node/v22";
  assert.throws(() => checkPnpm(root, outdated), /Unsupported.*pnpm run doctor/);
  process.env.npm_config_user_agent = "pnpm/8.0.0 node/v22";
  assert.throws(() => checkPnpm(root, outdated), /Use pnpm 10\.34\.6/);
});

test("console runs development Rails with a protected database environment", t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-console-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "scripts"));
  mkdirSync(path.join(root, "apps/training-engine"), { recursive: true });
  for (const file of ["dev-console.mjs", "dev-checks.mjs", "dev-database.mjs", "dev-process.mjs", "dev-ui.mjs"]) {
    copyFileSync(path.join("scripts", file), path.join(root, "scripts", file));
  }
  writeFileSync(path.join(root, "apps/training-engine/.ruby-version"), "4.0.10\n");
  writeFileSync(path.join(root, "ruby"), `#!${process.execPath}
process.stdout.write("4.0.10");
`, { mode: 0o700 });
  writeFileSync(path.join(root, "bundle"), `#!${process.execPath}
console.log(JSON.stringify({ args: ["bundle", ...process.argv.slice(2)], rails: process.env.RAILS_ENV,
  database: process.env.DATABASE_URL, primary: process.env.PRIMARY_DATABASE_URL, host: process.env.PGHOST }));
`, { mode: 0o700 });
  const result = spawnSync(process.execPath, [path.join(root, "scripts/dev-console.mjs")], {
    encoding: "utf8", env: { ...process.env, PATH: `${root}${path.delimiter}${process.env.PATH}`,
      RAILS_ENV: "production", DATABASE_URL: "postgres://remote/db", PRIMARY_DATABASE_URL: "postgres://remote/db" },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    args: ["bundle", "exec", "ruby", "bin/rails", "console", "--environment=development"],
    rails: "development", host: "127.0.0.1",
  });
});

test("selects the Web-only setup and isolated diagnostics explicitly", () => {
  assert.deepEqual(workflowFor("dev", []), { workflow: "dev", doctor: false, setup: false });
  assert.deepEqual(workflowFor("web", []), { workflow: "web", doctor: false, setup: false });
  assert.deepEqual(workflowFor("setup", ["--web"]), { workflow: "web", doctor: false, setup: true });
  assert.deepEqual(workflowFor("doctor", ["android"]), { workflow: "android", doctor: true, setup: false });
  assert.throws(() => workflowFor("dev", ["--android"]), /Use `pnpm dev`/);
});

test("parses LAN and target options without touching the environment", () => {
  assert.deepEqual(workflowFor("dev", ["--lan", "192.168.1.2"]), {
    workflow: "dev", doctor: false, setup: false, lan: true, address: "192.168.1.2", target: undefined, targetType: undefined,
  });
  assert.equal(workflowFor("ios", ["--device", "--lan"]).targetType, "device");
  assert.equal(workflowFor("android", ["--avd", "Pixel"]).target, "Pixel");
  assert.deepEqual(workflowFor("ios", ["--help"]), { help: "ios", topic: undefined });
  assert.throws(() => workflowFor("ios", ["--device"]), /--lan/);
  assert.throws(() => workflowFor("android", ["--avd"]), /requires a target/);
});

test("help works without a working PATH or service configuration", async () => {
  const result = await import("node:child_process").then(({ spawnSync }) =>
    spawnSync(process.execPath, ["scripts/dev.mjs", "ios", "--help"], {
      encoding: "utf8", env: { PATH: "", NO_COLOR: "1" },
    }));
  assert.equal(result.status, 0);
  assert.match(result.stdout, /pnpm ios --device/);
  assert.doesNotMatch(result.stdout, /\x1b/);
});

test("foreground task can read input", async () => {
  const task = childProcess(process.execPath, ["-e", "process.stdin.once('data', b => process.exit(b.toString().trim() === 'yes' ? 0 : 2))"], {
    foreground: true, stdio: ["pipe", "ignore", "ignore"],
  });
  task.input.end("yes\n");
  assert.equal(await task.exited, 0);
  await task.stop();
});

test("unreferenced managed child does not keep its launcher alive", () => {
  const script = `
    import { childProcess } from "./scripts/dev-process.mjs";
    const child = childProcess(process.execPath, ["-e", "setTimeout(() => {}, 1500)"], { stdio: "ignore" });
    child.unref();
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], { timeout: 1000 });
  assert.equal(result.status, 0);
});

test("doctor inspects an existing ADB server without invoking adb", async t => {
  const server = net.createServer(socket => socket.once("data", data => {
    assert.equal(String(data), "000chost:devices");
    const body = "phone\tdevice\n";
    socket.end(`OKAY${body.length.toString(16).padStart(4, "0")}${body}`);
  }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  t.after(() => server.close());
  const mobile = { env: { ANDROID_ADB_SERVER_PORT: String(port) } };
  assert.equal(await doctorAndroidTarget(mobile, {}, () => assert.fail("must not run adb")), "Android device available (readiness not checked)");
  await new Promise(resolve => server.close(resolve));
  assert.equal(await doctorAndroidTarget(mobile, {}, () => assert.fail("must not start adb")), undefined);
});

test("only chooses an unambiguous private local LAN address", () => {
  const interfaces = { en0: [{ family: "IPv4", internal: false, address: "192.168.1.2" }] };
  assert.equal(lanAddress(undefined, interfaces), "192.168.1.2");
  assert.equal(lanAddress("192.168.1.2", interfaces), "192.168.1.2");
  assert.throws(() => lanAddress("8.8.8.8", interfaces), /private IPv4/);
  assert.throws(() => lanAddress(undefined, { ...interfaces, en1: [{ family: "IPv4", internal: false, address: "10.0.0.2" }] }), /ambiguous/);
});

test("target selection rejects ambiguity and doctor does not boot an AVD", async () => {
  const session = createSession();
  const mobile = { adb: "adb", env: { ANDROID_HOME: "/sdk" } };
  const run = (_command, args) => {
    if (args[0] === "devices") return { status: 0, stdout: "List of devices attached\n" };
    if (args[0] === "-list-avds") return { status: 0, stdout: "Pixel\n" };
    throw new Error("Doctor attempted a mutating command");
  };
  assert.equal(await selectTarget("android", mobile, {}, session, true, run), "AVD Pixel (not running)");
  await assert.rejects(selectTarget("android", mobile, {}, session, true, (_command, args) =>
    ({ status: 0, stdout: args[0] === "devices" ? "one\tdevice\ntwo\tdevice\n" : "" })), /multiple/);
});

test("iOS doctor target errors give only iOS options", async () => {
  for (const selection of [{}, { targetType: "device" }]) {
    const output = selection.targetType ? "[]" : JSON.stringify({ devices: {} });
    await assert.rejects(selectTarget("ios", {}, selection, createSession(), true, () => ({ status: 0, stdout: output })),
      error => /--simulator/.test(error.message) && !/--avd/.test(error.message));
  }
});

test("starts the selected AVD and preserves it after boot", async t => {
  const session = createSession();
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-emulator-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const mobile = { root, adb: "adb", env: { ANDROID_HOME: "/sdk" } };
  let booted = false;
  let stopped = false;
  let unreferenced = false;
  const run = (_command, args) => {
    if (args[0] === "devices") return { status: 0, stdout: booted ? "emulator-5554\tdevice\n" : "" };
    if (args[0] === "-list-avds") return { status: 0, stdout: "Pixel\n" };
    if (args.includes("emu")) return { status: 0, stdout: "Pixel\nOK\n" };
    if (args.includes("getprop")) return { status: 0, stdout: "1\n" };
    throw new Error(`Unexpected command ${args}`);
  };
  const launch = (_command, args) => {
    assert.deepEqual(args, ["-avd", "Pixel"]);
    booted = true;
    return { stop: () => { stopped = true; }, unref: () => { unreferenced = true; } };
  };
  assert.equal(await selectTarget("android", mobile, {}, session, false, run, launch), "emulator-5554");
  await session.close();
  assert.equal(stopped, false);
  assert.equal(unreferenced, true);
});

test("explicit AVD takes precedence over ANDROID_SERIAL", async () => {
  const session = createSession();
  const mobile = { adb: "adb", androidSerial: "phone", env: { ANDROID_HOME: "/sdk" } };
  let bootChecks = 0;
  const run = (_command, args) => {
    if (args[0] === "devices") return { status: 0, stdout: "phone\tdevice\nemulator-5554\tdevice\n" };
    if (args[0] === "-list-avds") return { status: 0, stdout: "Pixel\n" };
    if (args.includes("emu")) return { status: 0, stdout: "Pixel\nOK\n" };
    if (args.includes("getprop")) return { status: 0, stdout: ++bootChecks === 1 ? "0\n" : "1\n" };
    throw new Error(`Unexpected command ${args}`);
  };
  assert.equal(await selectTarget("android", mobile, { targetType: "avd", target: "Pixel" }, session, false, run), "emulator-5554");
  assert.equal(bootChecks, 2);
});

test("stops only a newly started emulator when boot is cancelled", async t => {
  const session = createSession();
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-emulator-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const mobile = { root, adb: "adb", env: { ANDROID_HOME: "/sdk" } };
  let stopped = false;
  const run = (_command, args) => ({ status: 0, stdout: args[0] === "-list-avds" ? "Pixel\n" : "" });
  const launch = () => {
    session.abort(new Error("cancelled"));
    return { stop: () => { stopped = true; } };
  };
  await assert.rejects(selectTarget("android", mobile, {}, session, false, run, launch), /cancelled/);
  assert.ok(stopped);
});

test("ADB forwarding keeps existing mappings and tolerates a device disconnect", async () => {
  const session = createSession();
  let offline = false;
  const calls = [];
  const run = (_command, args) => {
    calls.push(args);
    if (offline) return { status: 1, stdout: "" };
    if (args.includes("--list")) return { status: 0, stdout: "device tcp:8081 tcp:8081\n" };
    return { status: 0, stdout: "" };
  };
  androidForwarding(session, { adb: "adb", env: {} }, "device", run);
  assert.equal(calls.filter(args => args.includes("--no-rebind")).length, 1);
  offline = true;
  await session.close();
  assert.ok(!calls.some(args => args.includes("--remove")));
});

test("checks supported Node versions, pnpm, and installed dependencies", t => {
  for (const version of ["22.22.0", "24.3.0", "26.0.0"]) assert.ok(supportedNode(version));
  for (const version of ["22.21.0", "23.1.0", "24.2.0", "25.0.0"]) assert.ok(!supportedNode(version));

  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ packageManager: "pnpm@10.34.6" }));
  const installed = { command: process.execPath, args: ["-e", "console.log('10.34.6')", "--"] };
  const outdated = { command: process.execPath, args: ["-e", "console.log('8.0.0')", "--"] };
  assert.throws(() => checkJavaScript(root, workflowFor("web", []), outdated), /pnpm 10\.34\.6/);
  assert.throws(() => checkJavaScript(root, workflowFor("web", []), installed), /dependencies are missing/);
  assert.doesNotThrow(() => checkJavaScript(root, workflowFor("setup", ["--web"]), installed));
});

test("classifies free, matching, and foreign listeners by probe outcome", async t => {
  const server = http.createServer((request, response) => {
    response.end(request.url === "/status" ? "expected service" : "different service");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const { port } = server.address();
  const matches = endpoint => httpCheck(`http://127.0.0.1:${port}${endpoint}`, async response =>
    response.ok && await response.text() === "expected service");
  assert.equal(await classifyService(port, () => matches("/status")), "reusable");
  assert.equal(await classifyService(port, () => matches("/other")), "conflict");
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  assert.equal(await classifyService(port, () => assert.fail("should not probe a free port")), "available");
});

test("rejects a healthy service from another checkout or backend configuration", async t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-identity-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(checkoutKey(root), undefined);
  const key = checkoutKey(root, true);
  assert.deepEqual(checkoutKey(root, true), key);
  let identity;
  const server = http.createServer((request, response) => {
    if (request.url === "/__trainiq_dev" && identity) {
      response.writeHead(204, { "X-TrainIQ-Dev-Identity": identity }).end();
    } else {
      response.end("Healthy | TrainIQ</title>");
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  for (const service of ["web", "engine"]) {
    const config = ["expected-backend", "not-for-the-header"];
    const expected = serviceIdentity(key, root, service, config);
    const probe = () => hasServiceIdentity(origin, expected);
    identity = serviceIdentity(key, path.dirname(root), service, config);
    assert.equal(await classifyService(port, probe), "conflict");
    identity = serviceIdentity(key, root, service, ["different-backend", config[1]]);
    assert.equal(await classifyService(port, probe), "conflict");
    identity = undefined;
    assert.equal(await classifyService(port, probe), "conflict");
    identity = expected;
    assert.match(identity, /^[a-f0-9]{64}$/);
    assert.equal(await classifyService(port, probe), "reusable");
  }
});

test("Metro requires live launcher identity even when project headers collide or evidence is stale", async t => {
  const parent = mkdtempSync(path.join(os.tmpdir(), "trainiq-metro-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = path.join(parent, "checkout#one");
  const foreign = path.join(parent, "checkout#two");
  mkdirSync(root);
  mkdirSync(foreign);
  const header = checkout => new URL(`file:///${checkout}/apps/mobile`).pathname.slice(1);
  assert.equal(header(root), header(foreign));
  const key = checkoutKey(root, true);
  const expected = serviceIdentity(key, root, "metro", ["127.0.0.1", 8081]);
  const foreignIdentity = serviceIdentity(checkoutKey(foreign, true), foreign, "metro", ["127.0.0.1", 8081]);
  writeFileSync(path.join(root, ".dev-logs", "metro.pid"), String(process.pid));
  writeFileSync(path.join(root, ".dev-logs", "metro-identity"), expected);
  let identity = foreignIdentity;
  const server = http.createServer((request, response) => {
    if (request.url === "/__trainiq_dev" && identity) {
      response.writeHead(204, { "X-TrainIQ-Dev-Identity": identity }).end();
    } else {
      response.writeHead(200, { "X-React-Native-Project-Root": header(foreign) });
      response.end("packager-status:running");
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const { port } = server.address();
  const probe = () => metroReady(`http://127.0.0.1:${port}`, expected);
  assert.equal(await classifyService(port, probe), "conflict");
  identity = undefined;
  assert.equal(await classifyService(port, probe), "conflict");
  identity = expected;
  assert.equal(await classifyService(port, probe), "reusable");
});

test("Metro middleware presents launcher identity and passes other requests through", async t => {
  const require = createRequire(import.meta.url);
  const config = require("../apps/mobile/metro.config.js");
  const previous = process.env.TRAINIQ_DEV_IDENTITY;
  t.after(() => {
    if (previous === undefined) delete process.env.TRAINIQ_DEV_IDENTITY;
    else process.env.TRAINIQ_DEV_IDENTITY = previous;
  });
  process.env.TRAINIQ_DEV_IDENTITY = "test-identity";
  const middleware = config.server.enhanceMiddleware((_request, response) => response.end("packager-status:running"));
  const server = http.createServer((request, response) => middleware(request, response, () => {}));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  assert.ok(await metroReady(origin, "test-identity"));
  assert.ok(!await metroReady(origin, "wrong-identity"));
  delete process.env.TRAINIQ_DEV_IDENTITY;
  assert.ok(!await metroReady(origin, "test-identity"));
});

test("readiness timeout reports the failed service and cancellation stops the wait", async () => {
  const abort = new AbortController();
  await assert.rejects(waitUntilReady("Example", () => false, abort.signal, 0), /Example did not become ready/);
  abort.abort(new Error("shutting down"));
  await assert.rejects(waitUntilReady("Example", () => assert.fail(), abort.signal), /shutting down/);
  const startup = new AbortController();
  const failed = waitUntilReady("Web", () => false, startup.signal);
  setImmediate(() => startup.abort(new Error("Web exited (42)")));
  await assert.rejects(failed, /Web exited \(42\)/);
});

test("failure cleanup runs owned actions in reverse order and skips released actions", async () => {
  const session = createSession();
  const actions = [];
  const disown = session.own(() => actions.push("finished task"));
  session.own(() => actions.push("database"));
  session.own(() => actions.push("Rails"));
  disown();
  session.abort(new Error("Web failed"));
  await session.close();
  await session.close();
  assert.deepEqual(actions, ["Rails", "database"]);
});

test("tracks the specific PostgreSQL start, not an already running or replacement container", () => {
  const container = (Id, StartedAt, Running = true) => ({ Id, State: { StartedAt, Running } });
  const started = { id: "trainiq-postgres", startedAt: "started-by-session" };
  assert.ok(ownsDatabase(container("trainiq-postgres", "started-by-session"), started));
  assert.ok(!ownsDatabase(container("trainiq-postgres", "started-by-session"), undefined));
  assert.ok(!ownsDatabase(container("trainiq-postgres", "external-restart"), started));
  assert.ok(!ownsDatabase(container("replacement", "started-by-session"), started));
  assert.ok(!ownsDatabase(container("trainiq-postgres", "started-by-session", false), started));
});

async function fakeDatabase(t, scenario) {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-docker-"));
  const originalPath = process.env.PATH;
  process.env.PATH = `${root}${path.delimiter}${originalPath}`;
  t.after(() => {
    process.env.PATH = originalPath;
    rmSync(root, { recursive: true, force: true });
  });
  const statePath = path.join(root, "state.json");
  writeFileSync(path.join(root, "compose.yaml"), "services: {}\n");
  writeFileSync(statePath, JSON.stringify({ Running: ["foreign", "wrong config", "missing labels", "multiple configs"].includes(scenario), scenario, calls: [] }));
  writeFileSync(path.join(root, "other.yaml"), "services: {}\n");
  writeFileSync(path.join(root, "docker"), `#!${process.execPath}
const fs = require("node:fs");
const args = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync("state.json", "utf8"));
state.calls.push(args);
fs.writeFileSync("state.json", JSON.stringify(state));
const id = "trainiq-test-" + process.cwd().split("/").at(-1);
if (args.includes("ps")) console.log(state.replacement ?? id);
else if (args[0] === "info") {
  if (state.Running && state.scenario === "post-start clock failure") process.exitCode = 1;
  else console.log(state.Running ? "2026-01-01T00:00:02Z" : "2026-01-01T00:00:00Z");
}
else if (args[0] === "events") console.log(state.scenario === "restarted within start window" ? id + "\\n" + id : id);
else if (args[0] === "inspect") {
  if (state.Running && ["inspection failure", "replaced", "restarted", "restarted within start window"].includes(state.scenario) && !state.failedInspect) {
    state.failedInspect = true;
    if (state.scenario === "replaced") state.replacement = id + "-replacement";
    if (state.scenario === "restarted") state.StartedAt = "2026-01-01T00:00:03Z";
    if (state.scenario === "restarted within start window") state.StartedAt = "2026-01-01T00:00:01.5Z";
    fs.writeFileSync("state.json", JSON.stringify(state));
    process.exitCode = 1;
  } else console.log(JSON.stringify([{
    Id: state.replacement ?? id,
    Config: { Labels: state.scenario === "missing labels" ? {} : {
      "com.docker.compose.project.working_dir": ["foreign", "stopped foreign"].includes(state.scenario) ? "/foreign" : process.cwd(),
      "com.docker.compose.project.config_files": process.cwd() + (state.scenario === "wrong config" ? "/other.yaml" : state.scenario === "multiple configs" ? "/compose.yaml," + process.cwd() + "/other.yaml" : "/compose.yaml")
    } },
    State: { ...state, Health: { Status: "healthy" } },
    NetworkSettings: { Ports: { "5432/tcp": [{ HostIp: "127.0.0.1", HostPort: "5433" }] } }
  }]));
}
else if (args[0] === "start") fs.writeFileSync("state.json", JSON.stringify({ ...state, Running: true, StartedAt: "2026-01-01T00:00:01Z" }));
else if (args[0] === "stop") fs.writeFileSync("state.json", JSON.stringify({ ...state, Running: false }));
else process.exitCode = 1;
`, { mode: 0o700 });

  const state = () => JSON.parse(readFileSync(statePath, "utf8"));
  return { database: { mode: "compose", root }, running: () => state().Running, calls: () => state().calls };
}

test("reports unverifiable PostgreSQL ownership after post-start clock failure", async t => {
  const { database, running } = await fakeDatabase(t, "post-start clock failure");
  const owner = createSession();
  const warnings = [];
  const warn = console.warn;
  console.warn = message => warnings.push(message);
  try {
    await assert.rejects(startDatabase(owner, database), /Docker daemon clock/);
    await owner.close();
    assert.ok(running());
    assert.match(warnings.join("\n"), /Could not verify PostgreSQL ownership/);
  } finally {
    console.warn = warn;
    await owner.close();
  }
});

for (const scenario of ["foreign", "wrong config", "missing labels", "multiple configs", "stopped foreign"]) {
  test(`rejects ${scenario} Compose ownership without changing the container`, async t => {
    const { database, running, calls } = await fakeDatabase(t, scenario);
    const session = createSession();
    const initiallyRunning = running();
    try {
      await assert.rejects(startDatabase(session, database), /another checkout or has ambiguous configuration/);
    } finally {
      await session.close();
    }
    assert.equal(running(), initiallyRunning);
    const id = `trainiq-test-${path.basename(database.root)}`;
    assert.deepEqual(calls(), [
      ["compose", "-f", "compose.yaml", "ps", "--all", "--quiet", "postgres"],
      ["inspect", id],
    ]);
  });
}

test("stops newly started PostgreSQL on failure but leaves a reused container alone", async t => {
  const { database, running } = await fakeDatabase(t);
  const owner = createSession();
  const follower = createSession();
  try {
    await startDatabase(owner, database);
    await startDatabase(follower, database);
    await follower.close();
    assert.ok(running());
    owner.abort(new Error("Web failed"));
    await owner.close();
    assert.ok(!running());
  } finally {
    await follower.close();
    await owner.close();
  }
});

for (const scenario of ["inspection failure", "replaced", "restarted", "restarted within start window"]) {
  test(`PostgreSQL cleanup after ${scenario} checks the original container and start`, async t => {
    const { database, running } = await fakeDatabase(t, scenario);
    const owner = createSession();
    try {
      await assert.rejects(startDatabase(owner, database), /Could not inspect/);
      assert.ok(running());
    } finally {
      await owner.close();
    }
    assert.equal(running(), scenario !== "inspection failure");
  });
}

test("uses explicit local database settings without inheriting connection overrides", t => {
  const original = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgresql://unexpected.example/database";
  t.after(() => {
    if (original === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = original;
  });
  assert.equal(databaseOptions("/repo", {}, {}).options.env.DATABASE_URL, undefined);
  assert.equal(databaseOptions("/repo", {}, {}).options.env.PGHOST, "127.0.0.1");
  const external = databaseOptions("/repo", { TRAINIQ_DATABASE: "external", PGHOST: "/private/socket" }, {});
  assert.equal(external.options.env.PGHOST, "/private/socket");
  for (const host of ["localhost", "127.0.0.1", "::1", "/private/socket with space"]) {
    assert.equal(databaseOptions("/repo", { TRAINIQ_DATABASE: "external", PGHOST: host }, {}).options.env.PGHOST, host);
  }
  for (const host of ["remote.example", "/socket,remote.example", "localhost,127.0.0.1", ""]) {
    assert.throws(() => databaseOptions("/repo", { TRAINIQ_DATABASE: "external", PGHOST: host }, {}), /private socket or loopback/);
  }
});

test("both native run commands use the same explicit Metro port", () => {
  assert.deepEqual(nativeRunArgs("ios", "simulator"), ["--filter", "mobile", "ios", "--no-packager", "--port", "8081", "--udid", "simulator"]);
  assert.deepEqual(nativeRunArgs("ios", "phone", "device"), ["--filter", "mobile", "ios", "--no-packager", "--port", "8081", "--device", "phone"]);
  assert.deepEqual(nativeRunArgs("android", "device"), ["--filter", "mobile", "android", "--no-packager", "--port", "8081", "--device", "device", "--active-arch-only"]);
});

test("LAN messaging does not advertise a UI or a missing key", () => {
  const lan = developmentMessages(true, "http://192.168.1.2:3000", true, "");
  assert.match(lan.mode, /trusted local networks/);
  assert.match(lan.mode, /Intervals.icu is disabled/);
  assert.equal(lan.warning, undefined);
  assert.doesNotMatch(lan.ready, /http/);
  const normal = developmentMessages(false, "http://127.0.0.1:3000", true, "");
  assert.match(normal.mode, /Development mode/);
  assert.match(normal.warning, /key not configured/);
  assert.match(normal.ready, /\/settings/);
});

test("log selection prefers an active log and labels historical fallback", t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-logs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.equal(resolveLog(root, "web"), undefined);
  assert.equal(runLogs(root, "web"), 1);
  const old = path.join(root, ".dev-logs", "Web-old", "output.log");
  const recent = path.join(root, ".dev-logs", "Web-new", "output.log");
  for (const file of [old, recent]) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "test");
  }
  utimesSync(old, 1, 1);
  utimesSync(recent, 2, 2);
  assert.deepEqual(resolveLog(root, "web", file => file === old), { file: old, active: true });
  assert.deepEqual(resolveLog(root, "web", () => false), { file: recent, active: false });
  assert.equal(resolveLog(root, "unknown"), undefined);
});

test("log writer detection ignores readers and falls back when lsof fails", () => {
  const output = stdout => () => ({ status: 0, stdout });
  assert.equal(hasLogWriter("/synthetic", output("p1\nf3\nar\n")), false);
  assert.equal(hasLogWriter("/synthetic", output("p1\nf3\nar\np2\nf4\naw\n")), true);
  assert.equal(hasLogWriter("/synthetic", output("p2\nf4\nau\n")), true);
  assert.equal(hasLogWriter("/synthetic", () => ({ status: 1 })), false);
});

test("a zero-exit CLI without launch confirmation takes the failure cleanup path", async () => {
  for (const platform of ["ios", "android"]) {
    const session = createSession();
    let metroStopped = false;
    session.own(() => { metroStopped = true; });
    try {
      await assert.rejects(launchNative(platform, "target", async (_args, onOutput) => {
        onOutput("success Successfully built the app");
      }, () => assert.fail("a previously foreground Android app is not enough")), /did not confirm/);
    } finally {
      await session.close();
    }
    assert.ok(metroStopped);
  }
});

test("recognizes pinned CLI launch confirmation and checks Android foreground state", async () => {
  await launchNative("ios", "simulator", async (_args, onOutput) => {
    onOutput("\u001b[32msuccess\u001b[0m Successfully launched the app");
  });
  await launchNative("ios", "phone", async (args, onOutput) => {
    assert.ok(args.includes("--device"));
    assert.ok(!args.includes("--udid"));
    onOutput("success Successfully launched the app");
  }, undefined, "device");
  const run = async (_args, onOutput) => onOutput("Starting: Intent { cmp=com.trainiq.mobile/.MainActivity }");
  await assert.rejects(launchNative("android", "device", run, () => false), /did not confirm/);
  await launchNative("android", "device", run, () => true);
});
