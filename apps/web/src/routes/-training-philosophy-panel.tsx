import { Button, Group, TextInput } from "@mantine/core";
import { emptyDraft, parseDraft, previewRestDays, toDraft, type TargetField, type TrainingPhilosophy } from "@trainiq/training-philosophy";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { saveTrainingPhilosophy } from "../lib/training-philosophy.functions";
import type { PhilosophySave } from "../lib/training-philosophy";

type SaveFeedback = PhilosophySave | { status: "incomplete" };

const fields: TargetField[] = ["activeDaysPerWeek", "cardioSessionsPerWeek", "strengthSessionsPerWeek"];

export function TrainingPhilosophyPanel({ initial, saving, disabled, onSavingChange }: {
  initial: TrainingPhilosophy | null;
  saving: boolean;
  disabled: boolean;
  onSavingChange: (saving: boolean) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => initial ? toDraft(initial) : emptyDraft);
  const [hasSaved, setHasSaved] = useState(initial !== null);
  const [savedRestDays, setSavedRestDays] = useState(initial?.restDaysPerWeek ?? null);
  const [activeDaysEdited, setActiveDaysEdited] = useState(false);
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
        setSavedRestDays(response.philosophy.restDaysPerWeek);
        setActiveDaysEdited(false);
      }
      setFeedback(response);
    } finally {
      onSavingChange(false);
    }
  }

  function changeTarget(field: TargetField, value: string) {
    setDraft({ ...draft, [field]: value });
    if (field === "activeDaysPerWeek") setActiveDaysEdited(true);
    if (feedback?.status !== "invalid") {
      setFeedback(null);
      return;
    }
    const remaining = feedback.fields.filter((item) => item !== field);
    setFeedback(remaining.length ? { status: "invalid", fields: remaining } : null);
  }

  const invalidFields = feedback?.status === "invalid" ? feedback.fields : [];
  const restDays = activeDaysEdited ? previewRestDays(draft.activeDaysPerWeek) : savedRestDays;

  return (
    <form onSubmit={handleSubmit} noValidate>
      {!hasSaved && <p>{t("philosophy.unset")}</p>}
      <div className="philosophy-fields">
        {fields.map((field) => (
          <TextInput
            key={field}
            id={`philosophy-${field}`}
            label={t(`philosophy.${field}`)}
            type="number"
            inputMode="numeric"
            step="1"
            size="md"
            value={draft[field]}
            disabled={saving}
            error={invalidFields.includes(field) && t("philosophy.outOfRange")}
            onChange={(event) => changeTarget(field, event.currentTarget.value)}
          />
        ))}
        <div className="philosophy-rest">
          <span id="philosophy-rest-days-label">{t("philosophy.restDaysPerWeek")}</span>
          <output aria-labelledby="philosophy-rest-days-label">{restDays ?? "—"}</output>
        </div>
      </div>
      <Group gap="md">
        <Button type="submit" size="md" disabled={saving || disabled}>
          {saving ? t("philosophy.saving") : t("philosophy.save")}
        </Button>
        <span role="status">{saving ? t("philosophy.saving") : feedback?.status === "saved" ? t("philosophy.saved") : ""}</span>
      </Group>
      {feedback?.status === "error" && <p role="alert">{t("philosophy.saveError")}</p>}
      {feedback?.status === "incomplete" && <p role="alert">{t("philosophy.invalid")}</p>}
      {feedback?.status === "invalid" && <p role="alert">{t("philosophy.checkTargets")}</p>}
    </form>
  );
}
