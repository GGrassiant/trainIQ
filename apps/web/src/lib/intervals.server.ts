import "@tanstack/react-start/server-only";
import { tz } from "@date-fns/tz";
import { format } from "date-fns";
import { z } from "zod";

// Athlete id 0 means "the athlete who owns the API key".
const ATHLETE_URL = "https://intervals.icu/api/v1/athlete/0";
const OVERVIEW_TIMEOUT_MS = 10_000;

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

const athleteSchema = z.object({
  timezone: z.string().refine(isValidTimezone),
});

const wellnessSchema = z.object({
  ctl: z.number().nullish(),
  atl: z.number().nullish(),
});

const activitySchema = z.object({
  id: z.string().regex(/\S/),
  name: z.string().nullish(),
  type: z.string().nullish(),
  // Zod's local option also accepts UTC timestamps.
  start_date_local: z.iso.datetime({ local: true })
    .refine((timestamp) => !timestamp.endsWith("Z"))
    .nullish(),
  moving_time: z.number().nonnegative().nullish(),
  icu_training_load: z.number().nullish(),
  source: z.string().nullish(),
  _note: z.string().nullish(),
});

type IntervalsWellness = z.infer<typeof wellnessSchema>;
type IntervalsActivity = z.infer<typeof activitySchema>;

function isRestrictedActivity(activity: IntervalsActivity): boolean {
  return activity.source === "STRAVA"
    && Boolean(activity._note?.trim())
    && activity.name == null
    && activity.type == null
    && activity.moving_time == null
    && activity.icu_training_load == null;
}

const activitiesSchema = z.array(activitySchema.refine(
  (activity) => !isRestrictedActivity(activity) || activity.start_date_local != null,
));

export type TrainingState = {
  fitness: number | null;
  fatigue: number | null;
  form: number | null;
};

export type Activity = {
  id: string;
  name: string | null;
  type: string | null;
  startDateLocal: string | null;
  movingTimeSeconds: number | null;
  trainingLoad: number | null;
  detailsRestricted?: true;
};

export type TrainingOverview = {
  demo?: true;
  trainingState: TrainingState;
  recentActivities: Activity[];
};

async function fetchIntervals(apiKey: string, path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${ATHLETE_URL}${path}`, {
    signal,
    redirect: "error",
    headers: {
      // Intervals uses Basic auth with the literal username "API_KEY".
      Authorization: `Basic ${Buffer.from(`API_KEY:${apiKey}`).toString("base64")}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Intervals.icu responded ${response.status} for ${path || "/"}`);
  }

  return response.json();
}

function toTrainingState(wellness: IntervalsWellness): TrainingState {
  const ctl = wellness.ctl ?? null;
  const atl = wellness.atl ?? null;

  let form: number | null = null;
  if (ctl !== null && atl !== null) {
    form = Math.round(ctl - atl);
  }

  return {
    fitness: ctl === null ? null : Math.round(ctl),
    fatigue: atl === null ? null : Math.round(atl),
    form,
  };
}

function toActivity(activity: IntervalsActivity): Activity {
  return {
    id: activity.id,
    name: activity.name ?? null,
    type: activity.type ?? null,
    startDateLocal: activity.start_date_local ?? null,
    movingTimeSeconds: activity.moving_time ?? null,
    trainingLoad: activity.icu_training_load ?? null,
    ...(isRestrictedActivity(activity) ? { detailsRestricted: true } : {}),
  };
}

export async function getTrainingOverview(): Promise<TrainingOverview | null> {
  const apiKey = process.env.INTERVALS_API_KEY;
  if (!apiKey) {
    throw new Error("INTERVALS_API_KEY is required.");
  }

  try {
    const signal = AbortSignal.timeout(OVERVIEW_TIMEOUT_MS);
    const athlete = athleteSchema.parse(await fetchIntervals(apiKey, "", signal));
    const today = format(new Date(), "yyyy-MM-dd", { in: tz(athlete.timezone) });

    const [wellness, activities] = await Promise.all([
      fetchIntervals(apiKey, `/wellness/${today}`, signal),
      fetchIntervals(
        apiKey,
        "/activities?oldest=1970-01-01&limit=5",
        signal,
      ),
    ]);

    return {
      trainingState: toTrainingState(wellnessSchema.parse(wellness)),
      recentActivities: activitiesSchema.parse(activities).map(toActivity),
    };
  } catch {
    console.error("Unable to load Intervals.icu data.");
    return null;
  }
}
