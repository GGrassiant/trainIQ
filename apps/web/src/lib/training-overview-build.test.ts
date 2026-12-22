import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { build, resolveConfig } from "vite";
import { expect, it } from "vitest";

it("cannot serve demo data from compiled SSR code with development runtime flags", async () => {
  const config = await resolveConfig({}, "build");
  const result = await build({
    configFile: false,
    define: config.define,
    logLevel: "silent",
    build: {
      ssr: resolve("src/lib/training-overview.server.ts"),
      write: false,
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!("output" in output)) throw new Error("Expected SSR build output");
  const entry = output.output.find((item) => item.type === "chunk" && item.isEntry);
  if (!entry || entry.type !== "chunk") throw new Error("Expected SSR entry");
  const run = spawnSync(process.execPath, ["--input-type=module"], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: "development", TRAINIQ_DEV_DEMO: "1", INTERVALS_API_KEY: "" },
    input: `${entry.code}\ngetTrainingOverview().then(() => process.exit(1), error => console.log(error.message));`,
    encoding: "utf8",
  });
  expect(run.status, run.stderr).toBe(0);
  expect(run.stdout).toContain("INTERVALS_API_KEY is required.");
}, 30_000);
