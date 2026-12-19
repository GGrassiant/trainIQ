import { z } from "zod";
import type { PhilosophyRead, PhilosophySave, TargetField, TrainingPhilosophy, TrainingTargets } from "./training-philosophy";

const rawPhilosophySchema = z.object({
  active_days_per_week: z.number().int().min(0).max(7),
  rest_days_per_week: z.number().int().min(0).max(7),
  cardio_sessions_per_week: z.number().int().min(0).max(2_147_483_647),
  strength_sessions_per_week: z.number().int().min(0).max(2_147_483_647),
}).refine((value) => value.rest_days_per_week === 7 - value.active_days_per_week);
const notFoundSchema = z.object({ errors: z.tuple([z.object({ code: z.literal("not_found") })]) });
const fieldNames = {
  active_days_per_week: "activeDaysPerWeek",
  cardio_sessions_per_week: "cardioSessionsPerWeek",
  strength_sessions_per_week: "strengthSessionsPerWeek",
} as const;
const validationErrorsSchema = z.object({
  errors: z.array(z.object({
    code: z.literal("out_of_range"),
    field: z.enum(["active_days_per_week", "cardio_sessions_per_week", "strength_sessions_per_week"]),
  })).min(1),
});

function endpoint() {
  const base = z.url().parse(process.env.TRAINING_ENGINE_BASE_URL);
  const url = new URL(base);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Invalid Training Engine configuration");
  }
  const athlete = z.string().regex(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)
    .parse(process.env.TRAINING_ENGINE_ATHLETE_ID);
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/athletes/${athlete}/training_philosophy`;
  return url.toString();
}

function translatePhilosophy(raw: z.infer<typeof rawPhilosophySchema>): TrainingPhilosophy {
  return {
    activeDaysPerWeek: raw.active_days_per_week,
    restDaysPerWeek: raw.rest_days_per_week,
    cardioSessionsPerWeek: raw.cardio_sessions_per_week,
    strengthSessionsPerWeek: raw.strength_sessions_per_week,
  };
}

export async function readTrainingPhilosophy(): Promise<PhilosophyRead> {
  try {
    const response = await fetch(endpoint(), { signal: AbortSignal.timeout(5000) });
    const body: unknown = await response.json();
    if (response.status === 404 && notFoundSchema.safeParse(body).success) return { status: "unset" };
    if (response.status !== 200) return { status: "error" };
    return { status: "saved", philosophy: translatePhilosophy(rawPhilosophySchema.parse(body)) };
  } catch {
    return { status: "error" };
  }
}

export async function writeTrainingPhilosophy(targets: TrainingTargets): Promise<PhilosophySave> {
  try {
    const response = await fetch(endpoint(), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        active_days_per_week: targets.activeDaysPerWeek,
        cardio_sessions_per_week: targets.cardioSessionsPerWeek,
        strength_sessions_per_week: targets.strengthSessionsPerWeek,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const body: unknown = await response.json();
    if (response.status === 422) {
      const errors = validationErrorsSchema.parse(body);
      const fields: TargetField[] = errors.errors.map((error) => fieldNames[error.field]);
      return { status: "invalid", fields };
    }
    if (response.status !== 200 && response.status !== 201) return { status: "error" };
    return { status: "saved", philosophy: translatePhilosophy(rawPhilosophySchema.parse(body)) };
  } catch {
    return { status: "error" };
  }
}
