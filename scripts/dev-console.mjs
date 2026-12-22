import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { localOptions, resolveRuby } from "./dev-checks.mjs";
import { databaseOptions } from "./dev-database.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
try {
  const ruby = resolveRuby(root);
  const database = databaseOptions(root, localOptions(root), ruby);
  const result = spawnSync(ruby.command, [...ruby.args, "bundle", "exec", "ruby", "bin/rails", "console", "--environment=development"], {
    ...database.options, stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.signal === "SIGINT" ? 0 : result.status ?? 1;
} catch (error) {
  console.error(`Console: ${error.message}`);
  process.exitCode = 1;
}
