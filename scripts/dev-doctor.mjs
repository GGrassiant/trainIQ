import { status } from "./dev-ui.mjs";

export function createDoctor(report = status) {
  const failures = [];
  const results = new Map();
  const counts = { ready: 0, failed: 0, skipped: 0, warning: 0 };
  return {
    async check(name, dependencies, run, silent = false) {
      const missing = dependencies.filter(dependency => results.get(dependency)?.kind !== "ready");
      if (missing.length) {
        counts.skipped++;
        results.set(name, { kind: "skipped" });
        report("skipped", `${name}: requires ${missing.join(", ")}`);
        return undefined;
      }
      try {
        const value = await run();
        const kind = value?.warning ? "warning" : "ready";
        const data = value && Object.hasOwn(value, "value") ? value.value : value;
        counts[kind]++;
        results.set(name, { kind, value: data });
        if (!silent || kind !== "ready") report(kind, `${name}: ${value?.message ?? "OK"}`);
        return data;
      } catch (error) {
        counts.failed++;
        results.set(name, { kind: "failed" });
        failures.push(`${name}: ${error.message}`);
        report("failed", `${name}: ${error.message}`);
        return undefined;
      }
    },
    skip(name, reason) {
      counts.skipped++;
      results.set(name, { kind: "skipped" });
      report("skipped", `${name}: ${reason}`);
    },
    finish() {
      console.log(`Doctor: ${counts.ready} passed, ${counts.warning} warnings, ${counts.skipped} skipped, ${counts.failed} failed.`);
      if (failures.length) {
        console.error(`Next steps:\n${failures.map(failure => `  - ${failure}`).join("\n")}`);
        return false;
      }
      console.log("Doctor: no required checks failed.");
      return true;
    },
  };
}
