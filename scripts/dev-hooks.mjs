import { existsSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

// These can redirect Git to another repository or inject one-off settings.
// Global and system config locations stay: they may define a custom hooksPath.
const REPOSITORY_OVERRIDES = /^GIT_(?:DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|CONFIG|CONFIG_PARAMETERS|CONFIG_COUNT|CONFIG_KEY_\d+|CONFIG_VALUE_\d+)$/;

export function configureHooks(root) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !REPOSITORY_OVERRIDES.test(key)));
  const git = args => spawnSync("git", args, { cwd: root, env, encoding: "utf8" });
  const toplevel = git(["rev-parse", "--show-toplevel"]);
  if (toplevel.status !== 0 || realpathSync(toplevel.stdout.replace(/\r?\n$/, "")) !== realpathSync(root)) {
    return "Git hooks not changed: could not confirm that this directory is its own Git repository. Run `git rev-parse --show-toplevel` here; if it reports another directory or an error, use a Git clone of TrainIQ and rerun setup.";
  }
  const current = git(["config", "--get-all", "core.hooksPath"]);
  if (current.status !== 0 && current.status !== 1) throw new Error("Could not inspect Git hook configuration.");
  if (current.status === 0) {
    return "Git hooks not changed: core.hooksPath is already configured. Check it manually.";
  }
  const hookPath = git(["rev-parse", "--git-path", "hooks"]);
  if (hookPath.status !== 0) throw new Error("Could not locate existing Git hooks.");
  const existing = path.resolve(root, hookPath.stdout.trim());
  try {
    if (readdirSync(existing).some(name => !name.endsWith(".sample"))) {
      return "Git hooks not changed: existing hooks were found. Integrate the Betterleaks hook manually.";
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (!existsSync(path.join(root, ".githooks", "pre-commit"))) throw new Error("Versioned pre-commit hook is missing.");
  const configured = git(["config", "--local", "core.hooksPath", ".githooks"]);
  if (configured.status !== 0) throw new Error("Could not configure Git hooks.");
  return "Git hooks configured: Betterleaks scans staged changes before commits.";
}
