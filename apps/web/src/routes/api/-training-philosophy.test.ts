import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readPhilosophyResponse, writePhilosophyResponse } from "./training-philosophy";

const targets = { activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2 };
const raw = { active_days_per_week: 5, rest_days_per_week: 2, cardio_sessions_per_week: 3, strength_sessions_per_week: 2 };
const request = (body: string, contentType = "application/json") => new Request("http://localhost/api/training-philosophy", {
  method: "PUT", headers: { "Content-Type": contentType }, body,
});

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("TRAINING_ENGINE_BASE_URL", "http://127.0.0.1:3001");
  vi.stubEnv("TRAINING_ENGINE_ATHLETE_ID", "11111111-1111-4111-8111-111111111111");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("returns saved or confirmed unset targets without caching", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json(raw))
    .mockResolvedValueOnce(Response.json({ errors: [{ code: "not_found" }] }, { status: 404 })));
  const saved = await readPhilosophyResponse();
  expect(saved.status).toBe(200);
  expect(saved.headers.get("cache-control")).toBe("private, no-store");
  expect(await saved.json()).toEqual({ status: "saved", philosophy: { ...targets, restDaysPerWeek: 2 } });
  expect(await (await readPhilosophyResponse()).json()).toEqual({ status: "unset" });
});

it("rejects malformed payloads without reaching Rails", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  for (const input of [request("{"), request(JSON.stringify(targets), "text/plain"), request(JSON.stringify({ ...targets, athleteId: "other" }))]) {
    const response = await writePhilosophyResponse(input);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ status: "invalid_payload" });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

it("returns authoritative saves and mapped Rails validation", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json(raw, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ errors: [{ code: "out_of_range", field: "active_days_per_week" }] }, { status: 422 })));
  const saved = await writePhilosophyResponse(request(JSON.stringify(targets)));
  expect(saved.status).toBe(200);
  expect(await saved.json()).toEqual({ status: "saved", philosophy: { ...targets, restDaysPerWeek: 2 } });
  const invalid = await writePhilosophyResponse(request(JSON.stringify({ ...targets, activeDaysPerWeek: 8 })));
  expect(invalid.status).toBe(422);
  expect(await invalid.json()).toEqual({ status: "invalid", fields: ["activeDaysPerWeek"] });
});

it("reports upstream failure and disables the route in production", async () => {
  const fetchMock = vi.fn().mockRejectedValue(new Error("private details"));
  vi.stubGlobal("fetch", fetchMock);
  const unavailable = await readPhilosophyResponse();
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toEqual({ status: "error" });
  vi.stubEnv("NODE_ENV", "production");
  expect((await readPhilosophyResponse()).status).toBe(404);
  expect((await writePhilosophyResponse(request(JSON.stringify(targets)))).status).toBe(404);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
