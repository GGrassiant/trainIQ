import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, mkdirSync, mkdtempSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { finished } from "node:stream/promises";
import { setTimeout as delay } from "node:timers/promises";
import { status } from "./dev-ui.mjs";

export function capture(command, args, options) {
  return spawnSync(command, args, { encoding: "utf8", timeout: 8_000, ...options });
}

// Run managed children in their own process groups so Ctrl+C and cleanup also
// reach workers started by pnpm, Vite, Rails, and the native CLIs.
export function childProcess(command, args, options = {}) {
  const foreground = options.foreground === true;
  const spawnOptions = { ...options };
  delete spawnOptions.foreground;
  const child = spawn(command, args, {
    detached: !foreground,
    stdio: foreground ? "inherit" : ["ignore", "inherit", "inherit"],
    ...spawnOptions,
  });
  const exited = new Promise(resolve => {
    child.once("error", error => resolve(error.message));
    child.once("close", (code, signal) => resolve(signal ?? code));
  });
  const signalGroup = signal => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return false;
    try {
      if (foreground) child.kill(signal);
      else process.kill(-child.pid, signal);
      return true;
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
      return false;
    }
  };
  return {
    exited,
    input: child.stdin,
    output: [child.stdout, child.stderr].filter(Boolean),
    unref() {
      child.unref();
    },
    async stop() {
      if (!signalGroup("SIGTERM")) return;
      await Promise.race([exited, delay(3_000, undefined, { ref: false })]);
      signalGroup("SIGKILL");
    },
  };
}

export function createSession() {
  const cleanup = new Set();
  const abort = new AbortController();
  const aborted = new Promise(resolve => abort.signal.addEventListener("abort", resolve, { once: true }));
  return {
    signal: abort.signal,
    aborted,
    abort: reason => abort.abort(reason),
    async waitForShutdown() {
      // A session that reused every service has no child process to keep Node alive.
      const keepAlive = setInterval(() => {}, 1_000_000);
      try {
        await aborted;
      } finally {
        clearInterval(keepAlive);
      }
    },
    own(stop) {
      cleanup.add(stop);
      return () => cleanup.delete(stop);
    },
    async close() {
      for (const stop of [...cleanup].reverse()) {
        cleanup.delete(stop);
        try {
          await stop();
        } catch (error) {
          console.error(`Cleanup: ${error.message}`);
          process.exitCode = 1;
        }
      }
    },
  };
}

export function startLogged(session, root, name, command, args, options) {
  const parent = path.join(root, ".dev-logs");
  mkdirSync(parent, { recursive: true });
  const logPath = path.join(mkdtempSync(path.join(parent, `${name}-`)), "output.log");
  status("started", `${name} (log: ${path.relative(root, logPath)})`);
  const log = createWriteStream(logPath, { mode: 0o600 });
  const logClosed = finished(log);
  // Observe stream errors immediately, even if cleanup is still far away.
  logClosed.catch(error => session.abort(new Error(`${name} log: ${error.message}`)));
  const process = childProcess(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
  let watchmanWarning = false;
  for (const stream of process.output) {
    stream.pipe(log, { end: false });
    if (name === "Metro") stream.on("data", chunk => {
      if (!watchmanWarning && /MustScanSubDirs|UserDropped/.test(String(chunk))) {
        watchmanWarning = true;
        console.warn("Metro reported a Watchman recrawl. Inspect its log; see apps/mobile/README.md for optional recovery.");
      }
    });
  }
  session.own(async () => {
    try {
      await process.stop();
      status("stopped", `${name} (started by this session)`);
    } finally {
      log.end();
      await logClosed;
    }
  });
  return process;
}

export function portInUse(port, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", error => {
      if (error.code === "EADDRINUSE") resolve(true);
      else reject(error);
    });
    server.listen(port, host, () => server.close(error => {
      if (error) reject(error);
      else resolve(false);
    }));
  });
}

export async function classifyService(port, probe, host = "127.0.0.1") {
  const occupied = await portInUse(port, host);
  if (host !== "127.0.0.1" && await portInUse(port)) return "conflict";
  if (!occupied) return "available";
  return await probe() ? "reusable" : "conflict";
}

export async function httpCheck(url, check) {
  try {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(3_000) });
    return await check(response);
  } catch {
    return false;
  }
}

export async function waitUntilReady(name, probe, signal, timeout = 45_000) {
  const deadline = Date.now() + timeout;
  do {
    signal.throwIfAborted();
    const ready = await probe();
    signal.throwIfAborted();
    if (ready) return;
    if (Date.now() < deadline) {
      // timers/promises otherwise replaces the service failure with an AbortError.
      await delay(300, undefined, { signal }).catch(error => {
        signal.throwIfAborted();
        throw error;
      });
    }
  } while (Date.now() < deadline);
  throw new Error(`${name} did not become ready. Check its startup log above.`);
}
