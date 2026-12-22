import { afterEach, expect, it, vi } from "vitest";
import { trainingOverviewResponse } from "./training-overview";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(["", "configured-key"])("returns synthetic data without outbound requests with key %s", async (key) => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("TRAINIQ_DEV_DEMO", "1");
  vi.stubEnv("INTERVALS_API_KEY", key);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 22, 12));
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const response = await trainingOverviewResponse();
  const overview = await response.json();
  expect(response.status).toBe(200);
  expect(overview.demo).toBe(true);
  expect(overview.trainingState).toEqual({ fitness: 48, fatigue: 55, form: -7 });
  expect(overview.recentActivities.map((activity: { startDateLocal: string }) => activity.startDateLocal.slice(0, 10)))
    .toEqual(["2026-12-21", "2026-12-19", "2026-12-18"]);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("preserves live errors when demo is disabled", async () => {
  vi.stubEnv("INTERVALS_API_KEY", "");
  vi.stubEnv("TRAINIQ_DEV_DEMO", "0");
  expect((await trainingOverviewResponse()).status).toBe(500);
  vi.stubEnv("INTERVALS_API_KEY", "configured-key");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await trainingOverviewResponse()).status).toBe(502);
});
