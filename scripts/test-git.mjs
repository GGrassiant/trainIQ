import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import path from "node:path";

export function isolatedGitEnv(inherited = process.env) {
  const env = Object.fromEntries(Object.entries(inherited).filter(([key]) => !key.startsWith("GIT_")));
  return { ...env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
}

export function temporaryGit(root, env = isolatedGitEnv()) {
  const git = (...args) => spawnSync("git", args, { cwd: root, env, encoding: "utf8" });
  const init = git("init", "-q");
  assert.equal(init.status, 0, init.stderr);
  const resolve = (...args) => {
    const result = git("rev-parse", ...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const expected = realpathSync(root);
  assert.equal(realpathSync(resolve("--show-toplevel")), expected);
  assert.equal(realpathSync(resolve("--absolute-git-dir")), path.join(expected, ".git"));
  assert.equal(path.resolve(expected, resolve("--git-path", "index")), path.join(expected, ".git/index"));
  return git;
}
