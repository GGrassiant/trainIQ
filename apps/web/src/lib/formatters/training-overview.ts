import type { TrainingOverview } from "../intervals.server";
import { formatLocalActivityDate } from "./date";
import { formatActivityDuration } from "./duration";

const MISSING = "—";

export function formatTrainingOverview(overview: TrainingOverview, locale: string) {
  const numberFormat = new Intl.NumberFormat(locale);
  const formatNumber = (value: number | null) => value === null ? MISSING : numberFormat.format(value);

  return {
    ...(overview.demo ? { demo: true as const } : {}),
    trainingState: {
      fitness: formatNumber(overview.trainingState.fitness),
      fatigue: formatNumber(overview.trainingState.fatigue),
      form: formatNumber(overview.trainingState.form),
    },
    recentActivities: overview.recentActivities.map((activity) => ({
      id: activity.id,
      name: activity.name ?? MISSING,
      type: activity.type,
      detailsRestricted: activity.detailsRestricted,
      date: activity.startDateLocal === null ? MISSING : formatLocalActivityDate(activity.startDateLocal, locale),
      duration: activity.movingTimeSeconds === null ? MISSING : formatActivityDuration(activity.movingTimeSeconds, locale),
      load: formatNumber(activity.trainingLoad),
    })),
  };
}
