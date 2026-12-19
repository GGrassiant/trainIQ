import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trainingTargetsSchema } from "./training-philosophy";
import { readTrainingPhilosophy, writeTrainingPhilosophy } from "./training-philosophy.server";

const targets = { activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2 };
const raw = { active_days_per_week: 5, rest_days_per_week: 2, cardio_sessions_per_week: 3, strength_sessions_per_week: 2 };
const philosophy = { ...targets, restDaysPerWeek: 2 };

beforeEach(() => {
  vi.stubEnv("TRAINING_ENGINE_BASE_URL", "http://127.0.0.1:3001");
  vi.stubEnv("TRAINING_ENGINE_ATHLETE_ID", "11111111-1111-4111-8111-111111111111");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("reads and maps saved targets", async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(raw));
  vi.stubGlobal("fetch", fetchMock);
  await expect(readTrainingPhilosophy()).resolves.toEqual({ status: "saved", philosophy });
  expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:3001/athletes/11111111-1111-4111-8111-111111111111/training_philosophy");
});

it("only treats a confirmed not_found as unset", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ errors: [{ code: "not_found" }] }, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ error: "missing route" }, { status: 404 }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(readTrainingPhilosophy()).resolves.toEqual({ status: "unset" });
  await expect(readTrainingPhilosophy()).resolves.toEqual({ status: "error" });
});

it.each([200, 201])("writes all editable fields and accepts status %i", async (status) => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(raw, { status }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(writeTrainingPhilosophy(targets)).resolves.toEqual({ status: "saved", philosophy });
  expect(fetchMock.mock.calls[0][1]).toMatchObject({
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ active_days_per_week: 5, cardio_sessions_per_week: 3, strength_sessions_per_week: 2 }),
  });
});

it("translates Rails validation errors", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
    errors: [{ code: "out_of_range", field: "active_days_per_week" }],
  }, { status: 422 })));
  await expect(writeTrainingPhilosophy(targets)).resolves.toEqual({ status: "invalid", fields: ["activeDaysPerWeek"] });
});

it.each([
  Response.json({ ...raw, rest_days_per_week: 3 }),
  new Response("not json"),
  Response.json({ errors: [] }, { status: 422 }),
  Response.json({}, { status: 500 }),
])("rejects malformed or unexpected upstream responses", async (response) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  await expect(readTrainingPhilosophy()).resolves.toEqual({ status: "error" });
});

it("handles an unavailable engine and invalid configuration without leaking details", async () => {
  const fetchMock = vi.fn().mockRejectedValue(new Error("connection failed"));
  vi.stubGlobal("fetch", fetchMock);
  await expect(readTrainingPhilosophy()).resolves.toEqual({ status: "error" });
  await expect(writeTrainingPhilosophy(targets)).resolves.toEqual({ status: "error" });
  vi.stubEnv("TRAINING_ENGINE_ATHLETE_ID", "invalid");
  fetchMock.mockClear();
  await expect(readTrainingPhilosophy()).resolves.toEqual({ status: "error" });
  expect(fetchMock).not.toHaveBeenCalled();
});

it("accepts integer-shaped input and leaves domain ranges to Rails", () => {
  expect(trainingTargetsSchema.safeParse({ ...targets, activeDaysPerWeek: 8 }).success).toBe(true);
  expect(trainingTargetsSchema.safeParse({ ...targets, activeDaysPerWeek: "" }).success).toBe(false);
  expect(trainingTargetsSchema.safeParse({ ...targets, restDaysPerWeek: 2 }).success).toBe(false);
  expect(trainingTargetsSchema.safeParse({ ...targets, cardioSessionsPerWeek: 1.5 }).success).toBe(false);
});
