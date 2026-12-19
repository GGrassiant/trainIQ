import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { dedupe: ["react", "react-dom"] },
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
  },
  // Keep Web SSR on one React instance in the hoisted Mobile workspace.
  environments: {
    ssr: {
      optimizeDeps: { noDiscovery: false },
      resolve: { noExternal: ["@mantine/core", "@mantine/hooks", "@tanstack/react-router", "react-i18next", "lucide-react", "react", "react-dom"] },
    },
  },
  plugins: [
    tanstackStart({
      importProtection: { behavior: "error" },
    }),
    nitro({ preset: "node_server" }),
    viteReact(),
  ],
});
