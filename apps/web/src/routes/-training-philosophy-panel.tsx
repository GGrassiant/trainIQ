import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { saveTrainingPhilosophy } from "../lib/training-philosophy.functions";
import type { PhilosophySave, TargetField, TrainingPhilosophy, TrainingTargets } from "../lib/training-philosophy";

type Draft = Record<TargetField, string>;
type SaveFeedback = PhilosophySave | { status: "incomplete" };

const fields: TargetField[] = ["activeDaysPerWeek", "cardioSessionsPerWeek", "strengthSessionsPerWeek"];
const emptyDraft: Draft = { activeDaysPerWeek: "", cardioSessionsPerWeek: "", strengthSessionsPerWeek: "" };

function toDraft(philosophy: TrainingPhilosophy): Draft {
  return {
    activeDaysPerWeek: String(philosophy.activeDaysPerWeek),
    cardioSessionsPerWeek: String(philosophy.cardioSessionsPerWeek),
    strengthSessionsPerWeek: String(philosophy.strengthSessionsPerWeek),
  };
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const number = Number(trimmed);
  return Number.isSafeInteger(number) ? number : null;
}

function parseDraft(draft: Draft): TrainingTargets | null {
  const activeDaysPerWeek = parseInteger(draft.activeDaysPerWeek);
  const cardioSessionsPerWeek = parseInteger(draft.cardioSessionsPerWeek);
  const strengthSessionsPerWeek = parseInteger(draft.strengthSessionsPerWeek);
  if (activeDaysPerWeek === null || cardioSessionsPerWeek === null || strengthSessionsPerWeek === null) return null;
  return { activeDaysPerWeek, cardioSessionsPerWeek, strengthSessionsPerWeek };
}

export function TrainingPhilosophyPanel({ initial, saving, disabled, onSavingChange }: {
  initial: TrainingPhilosophy | null;
  saving: boolean;
  disabled: boolean;
  onSavingChange: (saving: boolean) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => initial ? toDraft(initial) : emptyDraft);
  const [hasSaved, setHasSaved] = useState(initial !== null);
  const [feedback, setFeedback] = useState<SaveFeedback | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || disabled) return;
    const targets = parseDraft(draft);
    if (!targets) {
      setFeedback({ status: "incomplete" });
      return;
    }
    onSavingChange(true);
    setFeedback(null);
    try {
      const response = await saveTrainingPhilosophy({ data: targets })
        .catch(() => ({ status: "error" as const }));
      if (response.status === "saved") {
        setHasSaved(true);
        setDraft(toDraft(response.philosophy));
      }
      setFeedback(response);
    } finally {
      onSavingChange(false);
    }
  }

  function changeTarget(field: TargetField, value: string) {
    setDraft({ ...draft, [field]: value });
    if (feedback?.status !== "invalid") {
      setFeedback(null);
      return;
    }
    const remaining = feedback.fields.filter((item) => item !== field);
    setFeedback(remaining.length ? { status: "invalid", fields: remaining } : null);
  }

  const invalidFields = feedback?.status === "invalid" ? feedback.fields : [];
  const activeDays = parseInteger(draft.activeDaysPerWeek);
  const restDays = activeDays !== null && activeDays >= 0 && activeDays <= 7 ? 7 - activeDays : null;

  return (
    <form onSubmit={handleSubmit} noValidate>
      {!hasSaved && <p>{t("philosophy.unset")}</p>}
      <div className="philosophy-fields">
        {fields.map((field) => (
          <div key={field}>
            <label htmlFor={`philosophy-${field}`}>{t(`philosophy.${field}`)}</label>
            <input
              id={`philosophy-${field}`}
              type="number"
              inputMode="numeric"
              step="1"
              value={draft[field]}
              disabled={saving}
              aria-invalid={invalidFields.includes(field)}
              aria-describedby={invalidFields.includes(field) ? `philosophy-${field}-error` : undefined}
              onChange={(event) => changeTarget(field, event.currentTarget.value)}
            />
            {invalidFields.includes(field) && <span id={`philosophy-${field}-error`}>{t("philosophy.outOfRange")}</span>}
          </div>
        ))}
        <div className="philosophy-rest">
          <span id="philosophy-rest-days-label">{t("philosophy.restDaysPerWeek")}</span>
          <output aria-labelledby="philosophy-rest-days-label">{restDays ?? "—"}</output>
        </div>
      </div>
      <button type="submit" disabled={saving || disabled}>{saving ? t("philosophy.saving") : t("philosophy.save")}</button>
      <span role="status">{saving ? t("philosophy.saving") : feedback?.status === "saved" ? t("philosophy.saved") : ""}</span>
      {feedback?.status === "error" && <p role="alert">{t("philosophy.saveError")}</p>}
      {feedback?.status === "incomplete" && <p role="alert">{t("philosophy.invalid")}</p>}
      {feedback?.status === "invalid" && <p role="alert">{t("philosophy.checkTargets")}</p>}
    </form>
  );
}
