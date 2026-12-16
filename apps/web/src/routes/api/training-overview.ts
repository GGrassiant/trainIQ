import { createFileRoute } from "@tanstack/react-router";
import { getTrainingOverview } from "../../lib/intervals.server";

export const Route = createFileRoute("/api/training-overview")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const overview = await getTrainingOverview();

          if (overview === null) {
            return Response.json({ error: "Unable to load training data." }, { status: 502 });
          }

          return Response.json(overview);
        } catch {
          return new Response(null, { status: 500 });
        }
      },
    },
  },
});
