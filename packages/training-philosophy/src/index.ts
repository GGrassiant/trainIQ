export type TrainingTargets = {
  activeDaysPerWeek: number;
  cardioSessionsPerWeek: number;
  strengthSessionsPerWeek: number;
};

export type TargetField = keyof TrainingTargets;
export type TrainingPhilosophy = TrainingTargets & { restDaysPerWeek: number };
export type SavedPhilosophy = {
  status: "saved";
  philosophy: TrainingPhilosophy;
};
export type PhilosophyRead = SavedPhilosophy | { status: "unset" };
export type PhilosophySave =
  | SavedPhilosophy
  | { status: "invalid"; fields: TargetField[] };
export type TrainingTargetsDraft = Record<TargetField, string>;

export const emptyDraft: TrainingTargetsDraft = {
  activeDaysPerWeek: "",
  cardioSessionsPerWeek: "",
  strengthSessionsPerWeek: "",
};

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const number = Number(trimmed);
  return Number.isSafeInteger(number) ? number : null;
}

export function toDraft(targets: TrainingTargets): TrainingTargetsDraft {
  return {
    activeDaysPerWeek: String(targets.activeDaysPerWeek),
    cardioSessionsPerWeek: String(targets.cardioSessionsPerWeek),
    strengthSessionsPerWeek: String(targets.strengthSessionsPerWeek),
  };
}

export function parseDraft(draft: TrainingTargetsDraft): TrainingTargets | null {
  const activeDaysPerWeek = parseInteger(draft.activeDaysPerWeek);
  const cardioSessionsPerWeek = parseInteger(draft.cardioSessionsPerWeek);
  const strengthSessionsPerWeek = parseInteger(draft.strengthSessionsPerWeek);
  if (activeDaysPerWeek === null || cardioSessionsPerWeek === null || strengthSessionsPerWeek === null) return null;
  return { activeDaysPerWeek, cardioSessionsPerWeek, strengthSessionsPerWeek };
}

export function previewRestDays(activeDaysDraft: string): number | null {
  const activeDays = parseInteger(activeDaysDraft);
  return activeDays !== null && activeDays >= 0 && activeDays <= 7 ? 7 - activeDays : null;
}
