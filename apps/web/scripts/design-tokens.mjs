import { existsSync, readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { URL } from "node:url";
import { brand, palettes, radii, spacing, typeSize } from "@trainiq/design-tokens";

const destination = new URL("../src/design-tokens.generated.css", import.meta.url);

function rem(size) {
  return `${size / 16}rem`;
}

function declarations(values, indent) {
  return Object.entries(values)
    .map(([name, value]) => `${indent}--${name}: ${value};`)
    .join("\n");
}

const light = {
  electric: brand.electric,
  lime: brand.lime,
  magenta: brand.magenta,
  "on-electric": brand.onElectric,
  ...palettes.light,
  accent: "var(--electric)",
  "space-xs": rem(spacing.xs),
  "space-sm": rem(spacing.sm),
  "space-md": rem(spacing.md),
  "space-lg": rem(spacing.lg),
  "space-section": rem(spacing.section),
  "type-detail": rem(typeSize.detail),
  "type-display": rem(typeSize.display),
  radius: rem(radii.surface),
};

const css = `/* Generated from @trainiq/design-tokens. Run pnpm --filter web tokens:generate. */
:root {
${declarations(light, "  ")}
}

@media (prefers-color-scheme: dark) {
  :root {
${declarations(palettes.dark, "    ")}
  }
}
`;

const args = process.argv.slice(2);
if (args.length === 0) {
  writeFileSync(destination, css);
} else if (args.length === 1 && args[0] === "--check") {
  if (!existsSync(destination) || readFileSync(destination, "utf8") !== css) {
    process.exitCode = 1;
    process.stderr.write("Design token CSS is missing or stale. Run pnpm --filter web tokens:generate.\n");
  }
} else {
  process.exitCode = 1;
  process.stderr.write("Usage: node scripts/design-tokens.mjs [--check]\n");
}
