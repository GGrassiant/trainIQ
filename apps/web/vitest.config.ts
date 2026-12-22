import { createRequire } from "node:module";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);
const rendererRequire = createRequire(require.resolve("react-dom/server"));

export default defineConfig({
  define: { __TRAINIQ_DEV_SERVER__: "true" },
  // Render tests must use the same React copy as the renderer in the hoisted workspace.
  resolve: { alias: [{ find: /^react$/, replacement: rendererRequire.resolve("react") }] },
  test: {
    environment: "node",
    server: {
      deps: { inline: ["@mantine/core", "@mantine/hooks", "@tanstack/react-router", "@tanstack/react-store", "react-i18next", "lucide-react"] },
    },
  },
});
