import { styleText } from "node:util";

const color = Boolean(process.stdout.isTTY && !process.env.CI && !("NO_COLOR" in process.env));

export function heading(workflow) {
  console.log(color ? styleText("blueBright", `TrainIQ · ${workflow}`) : `TrainIQ · ${workflow}`);
}

export function status(kind, message) {
  const colors = { ready: "green", reused: "cyan", started: "blueBright", starting: "blueBright", warning: "yellow", stopped: "gray", skipped: "gray", failed: "red" };
  const text = `[${kind}]`;
  const label = color ? styleText(colors[kind], text) : text;
  console.log(`${label} ${message}`);
}

export function developmentMessages(lan, origin, full, intervalsKey, demo = false) {
  if (lan) return {
    mode: "LAN mode: for physical mobile development on trusted local networks only. Web exposes only Mobile API routes; Intervals.icu is disabled. Rails and PostgreSQL remain on loopback.",
    warning: undefined,
    ready: "Mobile API ready. The Web UI is not available in LAN mode. Press Ctrl+C to end this session.",
  };
  if (demo) return {
    mode: "Demo mode: synthetic overview data; services use loopback.",
    warning: undefined,
    ready: `Open ${origin}/. Press Ctrl+C to end this session.`,
  };
  return {
    mode: "Development mode: services use loopback.",
    warning: intervalsKey ? undefined : "Intervals.icu: optional key not configured; live activity is unavailable.",
    ready: `Open ${origin}${full ? "/settings" : ""}. Press Ctrl+C to end this session.`,
  };
}

export function help(command) {
  const descriptions = {
    dev: "pnpm dev [--demo | --lan [local-ipv4]]    Start PostgreSQL, Rails, and Web.",
    web: "pnpm dev:web                     Start Web only.",
    setup: "pnpm run setup [--web]           Install project dependencies and prepare databases.",
    doctor: "pnpm run doctor [dev|web|ios|android]   Check prerequisites without starting services.",
    ios: "pnpm ios [--demo] [--simulator name-or-id]\npnpm ios --device [name-or-id] --lan [local-ipv4]",
    android: "pnpm android [--demo] [--device serial | --avd name]",
  };
  return `TrainIQ · ${command}\n\n${descriptions[command] ?? Object.values(descriptions).join("\n")}\n\nUse --help to show this message. See README.md for prerequisites and troubleshooting.`;
}

export function mobileStackMessage(demo) {
  return `Mobile needs this checkout's local Web and Training Engine APIs. Start \`pnpm dev${demo ? " --demo" : ""}\` in a separate terminal first.`;
}
