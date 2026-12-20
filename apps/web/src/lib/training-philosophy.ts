import { z } from "zod";
import type { PhilosophyRead as CommonRead, PhilosophySave as CommonSave, TrainingTargets } from "@trainiq/training-philosophy";

export type { TargetField, TrainingPhilosophy, TrainingTargets } from "@trainiq/training-philosophy";

export const trainingTargetsSchema = z.strictObject({
  activeDaysPerWeek: z.number().int(),
  cardioSessionsPerWeek: z.number().int(),
  strengthSessionsPerWeek: z.number().int(),
}) satisfies z.ZodType<TrainingTargets>;

export type PhilosophyRead = CommonRead | { status: "error" };
export type PhilosophySave = CommonSave | { status: "error" };
