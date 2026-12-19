import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

function Routines() {
  const { t } = useTranslation();

  return (
    <div className="portal-page">
      <h1>{t("navigation.routines")}</h1>
      <p className="portal-message">{t("navigation.pagePlaceholder")}</p>
    </div>
  );
}

export const Route = createFileRoute("/routines")({ component: Routines });
