import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localOptions } from "./dev-checks.mjs";

const prefixes = { web: "Web-", engine: "Training Engine-", metro: "Metro-", native: "native-" };

export function hasLogWriter(file, run = spawnSync) {
  const result = run("lsof", ["-F", "a", "--", file], { encoding: "utf8", timeout: 8_000 });
  return result.status === 0 && /^a[wu]$/m.test(result.stdout);
}

export function resolveLog(root, target, isOpen = hasLogWriter) {
  const prefix = prefixes[target];
  if (!prefix) return undefined;
  const directory = path.join(root, ".dev-logs");
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
  const candidates = entries.filter(entry => entry.isDirectory() && entry.name.startsWith(prefix)).flatMap(entry => {
    const file = path.join(directory, entry.name, "output.log");
    try {
      return [{ file, time: statSync(file).mtimeMs }];
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }).sort((a, b) => b.time - a.time);
  const active = candidates.find(candidate => isOpen(candidate.file));
  return active ? { file: active.file, active: true } : candidates.length ? { file: candidates[0].file, active: false } : undefined;
}

export function runLogs(root, target) {
  if (!target) {
    console.log("Usage: pnpm logs <web|engine|metro|native|db>\nActive logs are followed when detectable; otherwise the latest historical log is shown.");
    return 0;
  }
  if (target === "db") {
    if (localOptions(root).TRAINIQ_DATABASE === "external") {
      console.error("PostgreSQL uses an external service. Consult that service's logs.");
      return 1;
    }
    console.log("Following Compose PostgreSQL logs; Ctrl+C stops viewing only.");
    const result = spawnSync("docker", ["compose", "-f", "compose.yaml", "logs", "--tail", "100", "--follow", "postgres"], { cwd: root, stdio: "inherit" });
    if (result.error) console.error("Could not run Docker. Install/start Docker and check `docker compose ps`.");
    return result.signal === "SIGINT" ? 0 : result.status ?? 1;
  }
  if (!Object.hasOwn(prefixes, target)) {
    console.error("Unknown log target. Run `pnpm logs` for available targets.");
    return 1;
  }
  const log = resolveLog(root, target);
  if (!log) {
    console.error(`No ${target} log found. Start the corresponding launcher first; manually started services log in their own terminals.`);
    return 1;
  }
  console.log(`${log.active ? "Following active" : "Showing latest historical"} ${target} log: ${path.relative(root, log.file)}${log.active ? " (Ctrl+C stops viewing only)" : ""}`);
  const result = spawnSync("tail", ["-n", "100", ...(log.active ? ["-f"] : []), log.file], { stdio: "inherit" });
  if (result.error) console.error("Could not read the log. Check that `tail` is installed and the log is accessible.");
  return result.signal === "SIGINT" ? 0 : result.status ?? 1;
}

const root = fileURLToPath(new URL("../", import.meta.url));
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length > 3) throw new Error("Select one log target. Run `pnpm logs` for usage.");
    process.exitCode = runLogs(root, process.argv[2]);
  } catch (error) {
    console.error(`Logs: ${error.message}`);
    process.exitCode = 1;
  }
}
