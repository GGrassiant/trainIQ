import { Await, createFileRoute, useLoaderData, useRouteContext, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../lib/i18n/language-selector";
import { loadTrainingPhilosophy } from "../lib/training-philosophy.functions";
import { TrainingPhilosophyPanel } from "./-training-philosophy-panel";

function Settings() {
  const { t } = useTranslation();
  const { languagePreference } = useRouteContext({ from: "__root__" });
  const { philosophy } = useLoaderData({ from: "/settings" });
  const router = useRouter();
  const [saving, setSaving] = useState<"language" | "philosophy" | null>(null);

  return (
    <div className="portal-page">
      <h1>{t("navigation.settings")}</h1>
      <div className="settings-panel">
        <LanguageSelector
          preference={languagePreference}
          isSaving={saving === "language"}
          disabled={saving === "philosophy"}
          onSavingChange={(pending) => setSaving(pending ? "language" : null)}
        />
      </div>
      <section className="settings-panel philosophy-panel" aria-labelledby="philosophy-heading">
        <h2 id="philosophy-heading">{t("philosophy.title")}</h2>
        <Await promise={philosophy} fallback={<p role="status">{t("philosophy.loading")}</p>}>
          {(result) => result.status === "error" ? (
            <div>
              <p role="alert">{t("philosophy.loadError")}</p>
              <button type="button" onClick={() => void router.invalidate({ filter: (match) => match.routeId === "/settings" })}>
                {t("philosophy.retry")}
              </button>
            </div>
          ) : (
            <TrainingPhilosophyPanel
              initial={result.status === "saved" ? result.philosophy : null}
              saving={saving === "philosophy"}
              disabled={saving === "language"}
              onSavingChange={(pending) => setSaving(pending ? "philosophy" : null)}
            />
          )}
        </Await>
      </section>
    </div>
  );
}

export const Route = createFileRoute("/settings")({
  loader: {
    // Use the new promise on return; only the philosophy panel waits for Rails.
    staleReloadMode: "blocking",
    handler: ({ abortController }) => ({
      philosophy: loadTrainingPhilosophy({ signal: abortController.signal })
        .catch(() => ({ status: "error" as const })),
    }),
  },
  component: Settings,
});
