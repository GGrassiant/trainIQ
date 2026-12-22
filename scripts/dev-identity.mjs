import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { httpCheck } from "./dev-process.mjs";

export function checkoutKey(root, create = false) {
  const directory = path.join(root, ".dev-logs");
  const file = path.join(directory, "identity-key");
  if (create) {
    mkdirSync(directory, { recursive: true });
    try {
      writeFileSync(file, randomBytes(32), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  try {
    const key = readFileSync(file);
    if (key.length !== 32) throw new Error("Invalid .dev-logs/identity-key. Stop this checkout's dev sessions and remove that file before restarting.");
    return key;
  } catch (error) {
    if (error.code === "ENOENT" && !create) return undefined;
    throw error;
  }
}

export function serviceIdentity(key, root, service, configuration) {
  if (!key) return undefined;
  return createHmac("sha256", key)
    .update(JSON.stringify([realpathSync(root), service, configuration]))
    .digest("hex");
}

export function webIdentity(key, root, config, host, demo = false) {
  return serviceIdentity(key, root, "web", [
    config.TRAINING_ENGINE_BASE_URL, config.TRAINING_ENGINE_ATHLETE_ID, config.INTERVALS_API_KEY, host, demo ? "demo" : "live",
  ]);
}

export function hasServiceIdentity(origin, expected) {
  if (!expected) return false;
  return httpCheck(`${origin}/__trainiq_dev`, response =>
    response.status === 204 && response.headers.get("X-TrainIQ-Dev-Identity") === expected);
}

export async function metroReady(origin, expected) {
  return await hasServiceIdentity(origin, expected)
    && await httpCheck(`${origin}/status`, async response =>
      response.ok && await response.text() === "packager-status:running");
}
