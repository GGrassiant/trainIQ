import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
  },
  // Keep Web SSR on one React instance in the hoisted Mobile workspace.
  environments: {
    ssr: {
      optimizeDeps: { noDiscovery: false },
      resolve: { noExternal: ["@tanstack/react-router", "react-i18next", "lucide-react", "react", "react-dom"] },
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
