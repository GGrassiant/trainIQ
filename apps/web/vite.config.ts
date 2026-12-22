import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export function allowLanRequest(remote: string | undefined, local: string | undefined, url: string | undefined, method: string | undefined) {
  if (remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1"
    || (remote && local && remote === local)) return true;
  const pathname = url?.split("?")[0];
  return (method === "GET" && ["/api/training-overview", "/api/training-philosophy"].includes(pathname ?? ""))
    || (method === "PUT" && pathname === "/api/training-philosophy");
}

export function assertDemoBind(demo: boolean, lan: boolean, host: string | boolean | undefined) {
  if (demo && (lan || !["127.0.0.1", "localhost", "::1"].includes(String(host)))) {
    throw new Error("Demo mode requires a loopback-only Web bind.");
  }
}

export default defineConfig(({ command, isPreview }) => ({
  define: { __TRAINIQ_DEV_SERVER__: JSON.stringify(command === "serve" && !isPreview) },
  resolve: { dedupe: ["react", "react-dom"] },
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    ...(process.env.TRAINIQ_DEV_LAN === "1" ? { hmr: false, ws: false as const } : {}),
  },
  // Keep Web SSR on one React instance in the hoisted Mobile workspace.
  environments: {
    ssr: {
      optimizeDeps: { noDiscovery: false },
      resolve: { noExternal: ["@mantine/core", "@mantine/hooks", "@tanstack/react-router", "react-i18next", "lucide-react", "react", "react-dom"] },
    },
  },
  plugins: [
    {
      name: "trainiq-dev-identity",
      configureServer(server) {
        assertDemoBind(process.env.TRAINIQ_DEV_DEMO === "1", process.env.TRAINIQ_DEV_LAN === "1", server.config.server.host);
        const identity = process.env.TRAINIQ_DEV_IDENTITY;
        const lan = process.env.TRAINIQ_DEV_LAN === "1";
        if (lan) {
          server.middlewares.use((request, response, next) => {
            if (allowLanRequest(request.socket.remoteAddress, request.socket.localAddress, request.url, request.method)) return next();
            response.writeHead(403).end();
          });
        }
        if (!identity) return;
        server.middlewares.use("/__trainiq_dev", (_request, response) => {
          response.writeHead(204, {
            "Cache-Control": "no-store",
            "X-TrainIQ-Dev-Identity": identity,
          }).end();
        });
      },
    },
    tanstackStart({
      importProtection: { behavior: "error" },
    }),
    nitro({ preset: "node_server" }),
    viteReact(),
  ],
}));
