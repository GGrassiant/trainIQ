import { describe, expect, it } from "vitest";
import type { TrainingOverview } from "../intervals.server";
import { formatTrainingOverview } from "./training-overview";

const overview: TrainingOverview = {
  trainingState: { fitness: 1234, fatigue: 0, form: null },
  recentActivities: [{
    id: "activity-1",
    name: "Morning ride",
    type: "Ride",
    startDateLocal: "2026-12-15T23:30:00",
    movingTimeSeconds: 0,
    trainingLoad: 12.5,
  }],
};

describe("formatTrainingOverview", () => {
  it("formats dates and numbers regionally, preserving zero and missing values", () => {
    const french = formatTrainingOverview(overview, "fr-CA");
    expect(french.trainingState).toEqual({ fitness: "1\u00a0234", fatigue: "0", form: "—" });
    expect(french.recentActivities[0]).toMatchObject({
      name: "Morning ride",
      date: "15 déc.",
      duration: "0\u00a0min",
      load: "12,5",
    });

    const english = formatTrainingOverview(overview, "en-US");
    expect(english.trainingState.fitness).toBe("1,234");
    expect(english.recentActivities[0]).toMatchObject({
      date: "Dec 15",
      load: "12.5",
    });
  });
});
