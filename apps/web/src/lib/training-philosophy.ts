import { z } from "zod";

export const trainingTargetsSchema = z.strictObject({
  activeDaysPerWeek: z.number().int(),
  cardioSessionsPerWeek: z.number().int(),
  strengthSessionsPerWeek: z.number().int(),
});

export type TrainingTargets = z.infer<typeof trainingTargetsSchema>;
export type TrainingPhilosophy = TrainingTargets & { restDaysPerWeek: number };
export type TargetField = keyof TrainingTargets;
export type PhilosophyRead = { status: "saved"; philosophy: TrainingPhilosophy } | { status: "unset" } | { status: "error" };
export type PhilosophySave =
  | { status: "saved"; philosophy: TrainingPhilosophy }
  | { status: "invalid"; fields: TargetField[] }
  | { status: "error" };
