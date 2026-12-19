import { trimPathRight, useBlocker } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { saveLanguagePreference } from "./language-preference.functions";
import { isSupportedLanguage, type LanguagePreference } from "./locale";

export function LanguageSelector({ preference, isSaving, disabled = false, onSavingChange }: {
  preference: LanguagePreference;
  isSaving: boolean;
  disabled?: boolean;
  onSavingChange: (saving: boolean) => void;
}) {
  const { t } = useTranslation();
  const [pendingPreference, setPendingPreference] = useState(preference);
  const [saveFailed, setSaveFailed] = useState(false);
  const canApply = pendingPreference !== preference && !isSaving && !disabled;

  useBlocker({
    shouldBlockFn: ({ current, next }) =>
      trimPathRight(current.pathname).toLowerCase() !== trimPathRight(next.pathname).toLowerCase(),
    disabled: !isSaving,
    enableBeforeUnload: false,
  });

  function changePreference(value: string) {
    if (value === "auto" || isSupportedLanguage(value)) {
      setPendingPreference(value);
      setSaveFailed(false);
    }
  }

  async function applyPreference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canApply) return;

    onSavingChange(true);
    setSaveFailed(false);

    try {
      await saveLanguagePreference({ data: pendingPreference });
      window.location.reload();
    } catch {
      setSaveFailed(true);
      onSavingChange(false);
    }
  }

  return (
    <form className="language-selector" onSubmit={applyPreference}>
      <label>
        {t("language.label")}{" "}
        <select
          value={pendingPreference}
          disabled={isSaving}
          onChange={(event) => changePreference(event.currentTarget.value)}
        >
          <option value="auto">{t("language.automatic")}</option>
          <option value="en" lang="en">English</option>
          <option value="fr" lang="fr">Français</option>
          <option value="es" lang="es">Español</option>
        </select>
      </label>
      {" "}
      <button type="submit" disabled={!canApply}>
        {isSaving ? t("language.saving") : t("language.apply")}
      </button>
      <span role="status" className="visually-hidden">{isSaving ? t("language.saving") : ""}</span>
      {saveFailed && <p role="alert">{t("language.saveError")}</p>}
    </form>
  );
}
