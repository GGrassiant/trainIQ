import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../lib/i18n/language-selector";

function Settings() {
  const { t } = useTranslation();
  const { languagePreference } = useRouteContext({ from: "__root__" });

  return (
    <div className="portal-page">
      <h1>{t("navigation.settings")}</h1>
      <div className="settings-panel">
        <LanguageSelector preference={languagePreference} />
      </div>
    </div>
  );
}

export const Route = createFileRoute("/settings")({ component: Settings });
