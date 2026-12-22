import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isolatedGitEnv, temporaryGit } from "./test-git.mjs";

const project = fileURLToPath(new URL("../", import.meta.url));
const policy = readFileSync(path.join(project, ".betterleaks.toml"), "utf8");
const uriPath = "apps/training-engine/sorbet/rbi/gems/uri@1.1.4.rbi";
const uriExample = readFileSync(path.join(project, uriPath), "utf8")
  .split("\n").find(line => line.includes("uri.password =") && line.includes("V3ry_S3nsit1ve"));
const lockPath = "apps/mobile/ios/Podfile.lock";

function scan(input, config, args = []) {
  const env = { PATH: process.env.PATH };
  if (config) env.BETTERLEAKS_CONFIG_TOML = config;
  return spawnSync("betterleaks", [
    "stdin", ...args, "--no-allow-signatures", "--validate=false", "--analyze=false",
    "--redact", "--exit-code", "1", "--no-banner", "--no-color",
  ], { input, env, encoding: "utf8" });
}

function scanAddition(file, line, config = policy) {
  const diff = [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    "@@ -0,0 +1 @@",
    `+${line}`,
    "",
  ].join("\n");
  return scan(diff, config, ["--git-diff"]);
}

function expectFinding(result, rule) {
  assert.equal(result.status, 1);
  const output = result.stdout + result.stderr;
  assert.ok(output.includes("REDACTED"), "Expected a redacted detection, not a scanner error.");
  assert.ok(output.includes(rule), `Expected ${rule} to detect the addition.`);
}

test("The policy passes the built-in rules without any exceptions", () => {
  assert.equal(scan(policy).status, 0);
  assert.equal(scanAddition(".betterleaks.toml", `token=ghp_${randomBytes(18).toString("hex")}`).status, 1);
});

test("The public URI example requires its exact path, version, line and rule", () => {
  assert.ok(uriExample);
  expectFinding(scanAddition(uriPath, uriExample, null), "generic-password");
  assert.equal(scanAddition(uriPath, uriExample).status, 0);
  expectFinding(scanAddition("sample.rb", uriExample), "generic-password");
  expectFinding(scanAddition(uriPath.replace("1.1.4", "1.1.5"), uriExample), "generic-password");
  expectFinding(scanAddition(uriPath, `${uriExample} # changed`), "generic-password");
  const replacement = randomBytes(12).toString("hex");
  expectFinding(scanAddition(uriPath, uriExample.replace("V3ry_S3nsit1ve", replacement)), "generic-password");

  // Detect the same capture on the identical line under a second rule ID.
  const extraRule = `
[[rules]]
id = "independent-example-rule"
description = "Independent detection of the reviewed URI example"
regex = 'V3ry_S3nsit1ve'
`;
  expectFinding(scanAddition(uriPath, uriExample, policy + extraRule), "independent-example-rule");
});

test("Previously reviewed lines remain exempt across revisions only in their exact context", () => {
  const placeholder = "   TRAINIQ_POSTGRES_PASSWORD=" + "replace_with_your_own_password";
  const url = '#   DATABASE_URL="postgres://myuser:' + 'mypass@localhost/somedatabase"';
  const checksum = "  React-cxxstableapi: ";
  const examples = [
    ["apps/training-engine/README.md", placeholder, "generic-password"],
    ["apps/training-engine/config/database.yml", url, "generic-credential-uri"],
    [lockPath, checksum + "1e0ad8a5ecb7f2f5440c012798cf20bec6341c1f", "generic-api-key"],
  ];
  for (const [file, line, rule] of examples) {
    expectFinding(scanAddition(file, line, null), rule);
    assert.equal(scanAddition(file, line).status, 0, `Expected the reviewed line in ${file} to pass.`);
    expectFinding(scanAddition(file, ` ${line}`), rule);
    expectFinding(scanAddition("sample.txt", line), rule);
  }
  expectFinding(scanAddition(lockPath, checksum + randomBytes(20).toString("hex")), "generic-api-key");
});

test("Betterleaks 2.0.3 protects staged commits with the reviewed policy", t => {
  const version = spawnSync("betterleaks", ["version"], { encoding: "utf8" });
  assert.equal(version.status, 0, "Install Betterleaks 2.0.3 to run this integration test.");
  assert.match(version.stdout, /\b2\.0\.3\b/);
  const root = mkdtempSync(path.join(os.tmpdir(), "trainiq-betterleaks-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = {
    ...isolatedGitEnv(),
    BETTERLEAKS_CONFIG: "/nonexistent",
    BETTERLEAKS_CONFIG_TOML: "invalid",
    BETTERLEAKS_IGNORE_FILE: "/nonexistent",
    BETTERLEAKS_VALIDATE: "true",
    BETTERLEAKS_ANALYZE: "true",
  };
  const git = temporaryGit(root, env);
  assert.equal(git("config", "user.name", "Test").status, 0);
  assert.equal(git("config", "user.email", "test@example.invalid").status, 0);
  assert.equal(git("config", "core.hooksPath", ".githooks").status, 0);
  mkdirSync(path.join(root, ".githooks"));
  copyFileSync(path.join(project, ".githooks/pre-commit"), path.join(root, ".githooks/pre-commit"));
  copyFileSync(path.join(project, ".betterleaks.toml"), path.join(root, ".betterleaks.toml"));
  const file = path.join(root, "sample.txt");
  const secret = "gh" + "p_" + randomBytes(18).toString("hex");
  const secretLine = `token=${secret}\n`;
  const commit = () => git("commit", "-qm", "test");
  const output = result => result.stdout + result.stderr;

  writeFileSync(file, "clean\n");
  assert.equal(git("add", "sample.txt").status, 0);
  assert.equal(commit().status, 0, "Clean staged content must pass.");

  writeFileSync(file, secretLine);
  assert.equal(git("add", "sample.txt").status, 0);
  let result = commit();
  assert.notEqual(result.status, 0, "A staged synthetic credential must block the commit.");
  assert.match(output(result), /REDACTED/);
  assert.ok(!output(result).includes(secret), "Scanner output must not disclose the synthetic credential.");

  writeFileSync(file, "clean staged change\n");
  assert.equal(git("add", "sample.txt").status, 0);
  writeFileSync(file, secretLine);
  assert.equal(commit().status, 0, "An unstaged-only credential must not be scanned.");

  writeFileSync(file, secretLine);
  assert.equal(git("add", "sample.txt").status, 0);
  writeFileSync(file, "removed from working tree\n");
  result = commit();
  assert.notEqual(result.status, 0, "A staged credential remains detectable after working-tree removal.");
  assert.ok(!output(result).includes(secret));

  writeFileSync(file, "clean again\n");
  assert.equal(git("add", "sample.txt").status, 0);
  renameSync(path.join(root, ".betterleaks.toml"), path.join(root, "policy-disabled"));
  assert.notEqual(commit().status, 0, "Scanner configuration errors must block commits.");
  renameSync(path.join(root, "policy-disabled"), path.join(root, ".betterleaks.toml"));
  assert.equal(commit().status, 0);

  assert.ok(uriExample);
  const docs = path.join(root, uriPath);
  mkdirSync(path.dirname(docs), { recursive: true });
  writeFileSync(docs, `${uriExample}\n`);
  assert.equal(git("add", uriPath).status, 0);
  assert.equal(commit().status, 0, "The reviewed documentation example must be allowed.");
  writeFileSync(docs, `${uriExample}\n${secretLine}`);
  assert.equal(git("add", uriPath).status, 0);
  result = commit();
  assert.notEqual(result.status, 0, "A different finding in the same file must still be detected.");
  assert.ok(!output(result).includes(secret));

  assert.equal(git("reset", "-q", "HEAD", "--", uriPath).status, 0);
  const checksum = readFileSync(path.join(project, "apps/mobile/ios/Podfile.lock"), "utf8")
    .split("\n").find(line => /^  React-cxxstableapi: [a-f0-9]{40}$/.test(line));
  assert.ok(checksum);
  mkdirSync(path.join(root, "apps/mobile/ios"), { recursive: true });
  const lock = path.join(root, "apps/mobile/ios/Podfile.lock");
  writeFileSync(lock, `SPEC CHECKSUMS:\n${checksum}\n`);
  assert.equal(git("add", "apps/mobile/ios/Podfile.lock").status, 0);
  assert.equal(commit().status, 0, "The reviewed CocoaPods checksum must be allowed.");
  writeFileSync(lock, `SPEC CHECKSUMS:\n${checksum}\n${secretLine}`);
  assert.equal(git("add", "apps/mobile/ios/Podfile.lock").status, 0);
  result = commit();
  assert.notEqual(result.status, 0, "The checksum exception must not hide another finding.");
  assert.ok(!output(result).includes(secret));
});
