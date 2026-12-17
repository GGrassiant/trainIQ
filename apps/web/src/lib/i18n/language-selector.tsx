import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { saveLanguagePreference } from "./language-preference.functions";
import { isSupportedLanguage, type LanguagePreference } from "./locale";

export function LanguageSelector({ preference }: { preference: LanguagePreference }) {
  const { t } = useTranslation();
  const [pendingPreference, setPendingPreference] = useState(preference);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const canApply = pendingPreference !== preference && !isSaving;

  function changePreference(value: string) {
    if (value === "auto" || isSupportedLanguage(value)) {
      setPendingPreference(value);
      setSaveFailed(false);
    }
  }

  async function applyPreference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canApply) return;

    setIsSaving(true);
    setSaveFailed(false);

    try {
      await saveLanguagePreference({ data: pendingPreference });
      window.location.reload();
    } catch {
      setSaveFailed(true);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={applyPreference} style={{ fontFamily: "sans-serif", padding: "1rem 2rem 0" }}>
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
      <button type="submit" disabled={!canApply}>{t("language.apply")}</button>
      {saveFailed && <p role="alert">{t("language.saveError")}</p>}
    </form>
  );
}
