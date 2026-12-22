import "@tanstack/react-start/server-only";
import { format, subDays } from "date-fns";
import { getTrainingOverview as getLiveTrainingOverview, type TrainingOverview } from "./intervals.server";

declare const __TRAINIQ_DEV_SERVER__: boolean;

const activities = [
  { id: "demo-run", name: "Easy run", type: "Run", daysAgo: 1, time: "07:30:00", movingTimeSeconds: 2700, trainingLoad: 38 },
  { id: "demo-ride", name: "Endurance ride", type: "Ride", daysAgo: 3, time: "09:00:00", movingTimeSeconds: 5400, trainingLoad: 62 },
  { id: "demo-strength", name: "Strength session", type: "WeightTraining", daysAgo: 4, time: "18:00:00", movingTimeSeconds: 2400, trainingLoad: 24 },
];

export async function getTrainingOverview(): Promise<TrainingOverview | null> {
  if (__TRAINIQ_DEV_SERVER__ && process.env.TRAINIQ_DEV_DEMO === "1") {
    const today = new Date();
    return {
      demo: true,
      trainingState: { fitness: 48, fatigue: 55, form: -7 },
      recentActivities: activities.map(({ daysAgo, time, ...activity }) => ({
        ...activity,
        startDateLocal: `${format(subDays(today, daysAgo), "yyyy-MM-dd")}T${time}`,
      })),
    };
  }
  return getLiveTrainingOverview();
}
