import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

function MyWeek() {
  const { t } = useTranslation();

  return (
    <div className="portal-page">
      <h1>{t("navigation.myWeek")}</h1>
      <p className="portal-message">{t("navigation.weekPlaceholder")}</p>
    </div>
  );
}

export const Route = createFileRoute("/week")({ component: MyWeek });
