import { createFileRoute } from "@tanstack/react-router";
import { trainingTargetsSchema } from "../../lib/training-philosophy";
import { readTrainingPhilosophy, writeTrainingPhilosophy } from "../../lib/training-philosophy.server";

const headers = { "Cache-Control": "private, no-store" };

export async function readPhilosophyResponse() {
  if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
    return Response.json({ status: "error" }, { status: 404, headers });
  }
  const result = await readTrainingPhilosophy();
  return Response.json(result, { status: result.status === "error" ? 503 : 200, headers });
}

export async function writePhilosophyResponse(request: Request) {
  if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
    return Response.json({ status: "error" }, { status: 404, headers });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ status: "invalid_payload" }, { status: 400, headers });
  }
  const body: unknown = await request.json().catch(() => null);
  const parsed = trainingTargetsSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ status: "invalid_payload" }, { status: 400, headers });
  }
  const result = await writeTrainingPhilosophy(parsed.data);
  const status = result.status === "invalid" ? 422 : result.status === "error" ? 503 : 200;
  return Response.json(result, { status, headers });
}

export const Route = createFileRoute("/api/training-philosophy")({
  server: {
    handlers: {
      GET: () => readPhilosophyResponse(),
      PUT: ({ request }) => writePhilosophyResponse(request),
    },
  },
});
