import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import { createI18n } from "./i18n";
import { LanguageSelector } from "./language-selector";

it("labels the selector in the current language and selects the saved preference", () => {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  const html = renderToStaticMarkup(
    <I18nextProvider i18n={createI18n("fr")}>
      <RouterContextProvider router={router}>
        <LanguageSelector preference="fr" isSaving={false} onSavingChange={() => {}} />
      </RouterContextProvider>
    </I18nextProvider>,
  );

  expect(html).toContain("<label>Langue <select>");
  expect(html).toContain('<option value="auto">Automatique (système)</option>');
  expect(html).toContain('<option value="en" lang="en">English</option>');
  expect(html).toContain('<option value="fr" lang="fr" selected="">Français</option>');
  expect(html).toContain('<option value="es" lang="es">Español</option>');
  expect(html).toContain('<button type="submit" disabled="">Appliquer</button>');
});
