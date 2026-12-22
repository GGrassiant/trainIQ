import { createFileRoute } from "@tanstack/react-router";
import { getTrainingOverview } from "../../lib/training-overview.server";

export async function trainingOverviewResponse() {
  try {
    const overview = await getTrainingOverview();
    if (overview === null) {
      return Response.json({ error: "Unable to load training data." }, { status: 502 });
    }
    return Response.json(overview);
  } catch {
    return new Response(null, { status: 500 });
  }
}

export const Route = createFileRoute("/api/training-overview")({
  server: {
    handlers: {
      GET: trainingOverviewResponse,
    },
  },
});
