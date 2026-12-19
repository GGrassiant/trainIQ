import { Button, Paper, Title } from "@mantine/core";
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
      <Paper
        component="section"
        className="philosophy-panel"
        aria-labelledby="philosophy-heading"
        radius="lg"
        p="clamp(var(--space-lg), 3vw, var(--space-section))"
        bg="var(--surface)"
        withBorder
      >
        <Title order={2} id="philosophy-heading" fz="1.5rem">{t("philosophy.title")}</Title>
        <Await promise={philosophy} fallback={<p role="status">{t("philosophy.loading")}</p>}>
          {(result) => result.status === "error" ? (
            <div>
              <p role="alert">{t("philosophy.loadError")}</p>
              <Button type="button" size="md" onClick={() => void router.invalidate({ filter: (match) => match.routeId === "/settings" })}>
                {t("philosophy.retry")}
              </Button>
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
      </Paper>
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
