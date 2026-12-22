import { stripVTControlCharacters } from "node:util";
import net from "node:net";
import path from "node:path";
import { closeSync, mkdirSync, mkdtempSync, openSync } from "node:fs";
import { capture, childProcess, waitUntilReady } from "./dev-process.mjs";
import { status } from "./dev-ui.mjs";

export const METRO_PORT = 8081;

// Speak to an existing ADB server directly: the adb CLI may start one even
// for a device listing. Unsupported custom endpoints are skipped safely.
export async function doctorAndroidTarget(mobile, selection, run = capture) {
  const endpoint = mobile.env.ADB_SERVER_SOCKET;
  let address;
  if (!endpoint) {
    const port = Number(mobile.env.ANDROID_ADB_SERVER_PORT ?? 5037);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return undefined;
    address = { host: "127.0.0.1", port };
  } else if (/^tcp:\d+$/.test(endpoint)) {
    address = { host: "127.0.0.1", port: Number(endpoint.slice(4)) };
  } else if (endpoint.startsWith("localfilesystem:")) {
    address = { path: endpoint.slice("localfilesystem:".length) };
  } else {
    return undefined;
  }
  const listing = await new Promise(resolve => {
    const socket = net.createConnection(address);
    let data = Buffer.alloc(0);
    const finish = value => { socket.destroy(); resolve(value); };
    socket.setTimeout(1000, () => finish(undefined));
    socket.on("error", () => finish(undefined));
    socket.on("connect", () => socket.write("000chost:devices"));
    socket.on("data", chunk => {
      data = Buffer.concat([data, chunk]);
      if (data.length < 4) return;
      if (data.subarray(0, 4).toString() !== "OKAY") return finish(undefined);
      if (data.length < 8) return;
      const length = Number.parseInt(data.subarray(4, 8).toString(), 16);
      if (!Number.isFinite(length)) return finish(undefined);
      if (data.length >= 8 + length) finish(data.subarray(8, 8 + length).toString());
    });
  });
  if (listing === undefined) return undefined;
  const connected = listing.split(/\r?\n/).flatMap(line => {
    const match = line.match(/^(\S+)\s+device$/);
    return match ? [{ id: match[1], name: match[1] }] : [];
  });
  const preferred = selection.targetType === "device" ? selection.target
    : selection.targetType === "avd" ? undefined : mobile.androidSerial;
  if (preferred || (connected.length && selection.targetType !== "avd")) {
    choose(connected, preferred, "Android device");
    return "Android device available (readiness not checked)";
  }
  const emulator = path.join(mobile.env.ANDROID_HOME, "emulator", "emulator");
  const result = run(emulator, ["-list-avds"], { env: mobile.env });
  if (result.status !== 0) throw new Error("Android emulator is unavailable. Install it with Android SDK Manager.");
  const available = result.stdout.trim().split(/\r?\n/).filter(Boolean).map(name => ({ id: name, name }));
  const selected = choose(available, selection.targetType === "avd" ? selection.target : undefined, "Android virtual device");
  return `AVD ${selected.name} (running status not checked)`;
}

function choose(candidates, selected, label) {
  const matches = selected
    ? candidates.filter(item => item.id === selected || item.name === selected)
    : candidates;
  if (matches.length !== 1) {
    const options = label.includes("iPhone") || label.includes("iOS") ? "--device or --simulator" : "--device or --avd";
    throw new Error(`${label}: ${matches.length ? "multiple matching targets" : "no matching target"}. Select a target explicitly with ${options}.`);
  }
  return matches[0];
}

export async function selectTarget(workflow, mobile, selection, session, doctor = false, run = capture, launch = childProcess) {
  if (workflow === "ios") {
    if (selection.targetType === "device") {
      const result = run("xcrun", ["xcdevice", "list"]);
      if (result.status !== 0) throw new Error("Could not list physical iPhones. Check Xcode device settings.");
      const devices = JSON.parse(result.stdout).filter(device => device.available && !device.simulator
        && device.platform?.includes("iphoneos"))
        .map(device => ({ id: device.identifier, name: device.name }));
      const target = choose(devices, selection.target, "Physical iPhone");
      return doctor ? "Physical iPhone available" : target.id;
    }
    const result = run("xcrun", ["simctl", "list", "devices", "available", "--json"]);
    if (result.status !== 0) throw new Error("Could not list iOS simulators. Check Xcode and installed runtimes.");
    const devices = Object.entries(JSON.parse(result.stdout).devices)
      .filter(([runtime]) => runtime.startsWith("com.apple.CoreSimulator.SimRuntime.iOS-"))
      .flatMap(([, items]) => items.filter(item => item.isAvailable)
        .map(item => ({ id: item.udid, name: item.name, booted: item.state === "Booted" })));
    const running = devices.filter(device => device.booted);
    const target = choose(selection.target ? devices : running.length ? running : devices, selection.target, "iOS simulator");
    return doctor ? "iOS simulator available" : target.id;
  }

  const list = () => {
    const result = run(mobile.adb, ["devices"], { env: mobile.env });
    if (result.status !== 0) throw new Error("Could not list Android targets. Run `adb devices`.");
    return result.stdout.split(/\r?\n/).flatMap(line => {
      const match = line.match(/^(\S+)\s+device$/);
      return match ? [{ id: match[1], name: match[1] }] : [];
    });
  };
  const connected = list();
  const preferred = selection.targetType === "device" ? selection.target
    : selection.targetType === "avd" ? undefined : mobile.androidSerial;
  if (preferred || (connected.length && selection.targetType !== "avd")) {
    const target = choose(connected, preferred, "Android device");
    if (!doctor) {
      await waitUntilReady("Android target", () => run(mobile.adb, ["-s", target.id, "shell", "getprop", "sys.boot_completed"], { env: mobile.env }).stdout?.trim() === "1", session.signal, 90_000);
    } else if (run(mobile.adb, ["-s", target.id, "shell", "getprop", "sys.boot_completed"], { env: mobile.env }).stdout?.trim() !== "1") {
      return `${target.id} (not ready)`;
    }
    return target.id;
  }
  const emulator = path.join(mobile.env.ANDROID_HOME, "emulator", "emulator");
  const result = run(emulator, ["-list-avds"], { env: mobile.env });
  if (result.status !== 0) throw new Error("Android emulator is unavailable. Install it with Android SDK Manager.");
  const available = result.stdout.trim().split(/\r?\n/).filter(Boolean).map(name => ({ id: name, name }));
  const selected = choose(available, selection.targetType === "avd" ? selection.target : undefined, "Android virtual device");
  for (const device of connected.filter(item => item.id.startsWith("emulator-"))) {
    const name = run(mobile.adb, ["-s", device.id, "emu", "avd", "name"], { env: mobile.env });
    if (name.status === 0 && name.stdout.split(/\r?\n/)[0].trim() === selected.name) {
      if (doctor) return `AVD ${selected.name} (running status not checked)`;
      await waitUntilReady("Android target", () => run(mobile.adb, ["-s", device.id, "shell", "getprop", "sys.boot_completed"], { env: mobile.env }).stdout?.trim() === "1", session.signal, 90_000);
      return device.id;
    }
  }
  if (doctor) return `AVD ${selected.name} (not running)`;
  const existing = new Set(connected.map(device => device.id));
  const root = mobile.root ?? process.cwd();
  const parent = path.join(root, ".dev-logs");
  mkdirSync(parent, { recursive: true });
  const logPath = path.join(mkdtempSync(path.join(parent, "emulator-")), "output.log");
  const fd = openSync(logPath, "w", 0o600);
  let emulatorProcess;
  try {
    emulatorProcess = launch(emulator, ["-avd", selected.name], { env: mobile.env, stdio: ["ignore", fd, fd] });
  } finally {
    closeSync(fd);
  }
  const started = Date.now();
  status("started", `Android emulator; waiting for readiness. Log: ${path.relative(root, logPath)}`);
  const progress = setInterval(() => status("starting", `Android emulator still booting (${Math.round((Date.now() - started) / 1000)}s).`), 30_000);
  progress.unref();
  const release = session.own(emulatorProcess.stop);
  let serial;
  try {
    await waitUntilReady("Android emulator", () => {
      for (const device of list().filter(item => item.id.startsWith("emulator-") && !existing.has(item.id))) {
        const name = run(mobile.adb, ["-s", device.id, "emu", "avd", "name"], { env: mobile.env });
        if (name.status === 0 && name.stdout.split(/\r?\n/)[0].trim() === selected.name
          && run(mobile.adb, ["-s", device.id, "shell", "getprop", "sys.boot_completed"], { env: mobile.env }).stdout?.trim() === "1") {
          serial = device.id;
          return true;
        }
      }
      return false;
    }, session.signal, 120_000);
    status("ready", `Android emulator (${Math.round((Date.now() - started) / 1000)}s)`);
    emulatorProcess.unref();
    release();
    return serial;
  } catch (error) {
    await emulatorProcess.stop();
    release();
    throw new Error(`${error.message} Emulator log: ${path.relative(root, logPath)}`);
  } finally {
    clearInterval(progress);
  }
}

export function nativeRunArgs(workflow, target, targetType) {
  const targetArgs = workflow === "android" ? ["--device", target, "--active-arch-only"]
    : [targetType === "device" ? "--device" : "--udid", target];
  return ["--filter", "mobile", workflow, "--no-packager", "--port", String(METRO_PORT), ...targetArgs];
}

export async function launchNative(workflow, target, run, androidReady, targetType) {
  let launched = false;
  await run(nativeRunArgs(workflow, target, targetType), line => {
    // CLI 21.1.2 emits the iOS success line only after simctl launch succeeds.
    // Android prints adb's launch intent; also verify the selected device's foreground app.
    const output = stripVTControlCharacters(line);
    const confirmed = workflow === "ios"
      ? /^(?:success )?Successfully launched the app$/.test(output.trim())
      : /^Starting: Intent \{.*\bcmp=com\.trainiq\.mobile\//.test(output);
    launched ||= confirmed;
  });
  if (!launched || (workflow === "android" && !await androidReady())) {
    throw new Error(`${workflow} CLI did not confirm a TrainIQ launch. Check the target and the CLI output above.`);
  }
}

export function androidForwarding(session, mobile, serial, run = capture) {
  const { adb, env } = mobile;
  const mappings = () => {
    const result = run(adb, ["-s", serial, "reverse", "--list"], { env });
    if (result.status !== 0) throw new Error("Could not inspect ADB forwarding. Check the selected device connection.");
    return result.stdout.trim().split("\n").filter(Boolean).map(line => line.trim().split(/\s+/).slice(-2));
  };
  const existing = mappings();
  for (const port of [`tcp:${METRO_PORT}`, "tcp:3000"]) {
    const mapping = existing.find(([device]) => device === port);
    if (mapping && port !== mapping[1]) throw new Error(`Android already forwards ${port} elsewhere. Inspect \`adb -s ${serial} reverse --list\`.`);
    if (mapping) continue;
    if (run(adb, ["-s", serial, "reverse", "--no-rebind", port, port], { env }).status !== 0) {
      throw new Error(`Could not forward ${port}. Check \`adb -s ${serial} reverse --list\`.`);
    }
    session.own(() => {
      let current;
      try {
        current = mappings();
      } catch {
        console.warn(`Android disconnected; if forwarding remains after reconnecting, inspect \`adb -s ${serial} reverse --list\` before removing ${port}.`);
        return;
      }
      if (current.some(([device, host]) => device === port && host === port)
        && run(adb, ["-s", serial, "reverse", "--remove", port], { env }).status !== 0) {
        throw new Error(`Could not remove ${port}. Inspect \`adb -s ${serial} reverse --list\`.`);
      }
    });
  }
}

export function watchAndroidConnection(session, mobile, serial, run = capture) {
  let failures = 0;
  const timer = setInterval(() => {
    const result = run(mobile.adb, ["-s", serial, "get-state"], { env: mobile.env, timeout: 3_000 });
    if (result.status === 0 && result.stdout.trim() === "device") {
      failures = 0;
    } else if (++failures >= 2) {
      session.abort(new Error("Android target disconnected or became unavailable. Reconnect it and rerun `pnpm android`."));
    }
  }, 10_000);
  timer.unref();
  session.own(() => clearInterval(timer));
}

export function androidAppIsActive(mobile, serial) {
  const result = capture(mobile.adb, ["-s", serial, "shell", "dumpsys", "activity", "activities"], { env: mobile.env });
  return result.status === 0 && /^\s*(?:topResumedActivity=|mResumedActivity:).*?\bcom\.trainiq\.mobile\//m.test(result.stdout);
}
