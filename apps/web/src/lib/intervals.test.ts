import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTrainingOverview } from "./intervals.server";

type IntervalsResponses = {
  athlete: unknown;
  wellness?: unknown;
  activities?: unknown;
};

function mockIntervals({ athlete, wellness = {}, activities = [] }: IntervalsResponses) {
  const fetchMock = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async (url) => {
    const { pathname } = new URL(url);
    if (pathname.includes("/wellness/")) {
      return Response.json(wellness);
    }
    if (pathname.endsWith("/activities")) {
      return Response.json(activities);
    }
    return Response.json(athlete);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function requestedPaths(fetchMock: ReturnType<typeof mockIntervals>): string[] {
  return fetchMock.mock.calls.map(([url]) => new URL(url).pathname);
}

describe("getTrainingOverview", () => {
  beforeEach(() => {
    vi.stubEnv("INTERVALS_API_KEY", "test-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends credentials only to the Intervals HTTPS origin and refuses redirects", async () => {
    const fetchMock = mockIntervals({ athlete: { timezone: "UTC" } });

    await getTrainingOverview();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [url, options] of fetchMock.mock.calls) {
      expect(new URL(url).origin).toBe("https://intervals.icu");
      expect(options.redirect).toBe("error");
      expect(options.headers).toEqual({
        Authorization: `Basic ${Buffer.from("API_KEY:test-key").toString("base64")}`,
      });
    }
  });

  it("requests the wellness record for the athlete's local day, not the server's", async () => {
    vi.stubEnv("TZ", "UTC");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-11T00:30:00Z"));
    const fetchMock = mockIntervals({ athlete: { timezone: "America/Toronto" } });

    await getTrainingOverview();

    expect(requestedPaths(fetchMock)).toContain("/api/v1/athlete/0/wellness/2026-10-10");
  });

  it.each([{}, { timezone: "Unknown/Zone" }])(
    "returns null without requesting wellness for athlete data %j",
    async (athlete) => {
      const fetchMock = mockIntervals({ athlete });

      await expect(getTrainingOverview()).resolves.toBeNull();
      expect(requestedPaths(fetchMock)).toEqual(["/api/v1/athlete/0"]);
    },
  );

  it("computes Form from unrounded CTL and ATL", async () => {
    mockIntervals({
      athlete: { timezone: "America/Toronto" },
      wellness: { ctl: 50.4, atl: 49.6 },
    });

    const overview = await getTrainingOverview();

    expect(overview?.trainingState).toEqual({ fitness: 50, fatigue: 50, form: 1 });
  });

  it("keeps a training load of 0", async () => {
    mockIntervals({
      athlete: { timezone: "America/Toronto" },
      activities: [{ id: "i1", icu_training_load: 0 }],
    });

    const overview = await getTrainingOverview();

    expect(overview?.recentActivities[0].trainingLoad).toBe(0);
  });

  it("preserves restricted and ordinary sparse activities without exposing provider fields", async () => {
    mockIntervals({
      athlete: { timezone: "America/Toronto" },
      wellness: { ctl: 0, atl: null },
      activities: [
        {
          id: "1",
          start_date_local: "2026-12-15T18:30:00",
          source: "STRAVA",
          _note: "Different provider wording",
        },
        { id: "i2", source: "STRAVA", name: null, moving_time: null },
        { id: "i3", source: "STRAVA", _note: "Another note", moving_time: 0, icu_training_load: 0 },
      ],
    });

    await expect(getTrainingOverview()).resolves.toEqual({
      trainingState: { fitness: 0, fatigue: null, form: null },
      recentActivities: [
        {
          id: "1",
          name: null,
          type: null,
          startDateLocal: "2026-12-15T18:30:00",
          movingTimeSeconds: null,
          trainingLoad: null,
          detailsRestricted: true,
        },
        {
          id: "i2",
          name: null,
          type: null,
          startDateLocal: null,
          movingTimeSeconds: null,
          trainingLoad: null,
        },
        {
          id: "i3",
          name: null,
          type: null,
          startDateLocal: null,
          movingTimeSeconds: 0,
          trainingLoad: 0,
        },
      ],
    });
  });

  it.each([
    { wellness: { ctl: "50" } },
    { activities: { id: "not-an-array" } },
    { activities: [{ id: "valid" }, { id: " " }] },
    { activities: [{ id: "invalid-date", start_date_local: "2026-02-29T12:00:00" }] },
    { activities: [{ id: "utc-date", start_date_local: "2026-12-15T18:30:00Z" }] },
    { activities: [{ id: "invalid-duration", moving_time: -1 }] },
    { activities: [{ id: "invalid-load", icu_training_load: "0" }] },
    { activities: [{ id: "restricted-without-date", source: "STRAVA", _note: "Unavailable" }] },
  ])("rejects the entire overview for malformed data %j", async (responses) => {
    mockIntervals({
      athlete: { timezone: "America/Toronto" },
      ...responses,
    });

    await expect(getTrainingOverview()).resolves.toBeNull();
  });

  it("returns null when the shared overview deadline aborts the upstream requests", async () => {
    const timeout = new AbortController();
    const createTimeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeout.signal);
    const fetchMock = vi.fn(async (url: string, { signal }: RequestInit) => {
      if (new URL(url).pathname.endsWith("/athlete/0")) {
        return Response.json({ timezone: "America/Toronto" });
      }

      return new Promise<Response>((_, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const overview = getTrainingOverview();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(createTimeout).toHaveBeenCalledExactlyOnceWith(10_000);
    fetchMock.mock.calls.forEach(([, init]) => {
      expect(init.signal).toBe(timeout.signal);
    });

    timeout.abort();

    await expect(overview).resolves.toBeNull();
  });

  it("logs only a fixed diagnostic when an upstream error contains sensitive data", async () => {
    const error = new Error(
      'apiKey=test-key; Authorization: Basic QVBJX0tFWTp0ZXN0LWtleQ==; response={"private":"synthetic-body"}',
    );
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));

    await expect(getTrainingOverview()).resolves.toBeNull();
    expect(console.error).toHaveBeenCalledExactlyOnceWith("Unable to load Intervals.icu data.");
  });

  it("rejects missing configuration before requesting Intervals.icu", async () => {
    vi.stubEnv("INTERVALS_API_KEY", undefined);
    const fetchMock = mockIntervals({ athlete: {} });

    await expect(getTrainingOverview()).rejects.toThrow("INTERVALS_API_KEY is required.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
