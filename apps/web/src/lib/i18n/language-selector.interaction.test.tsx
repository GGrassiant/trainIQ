// @vitest-environment happy-dom

import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import { createI18n } from "./i18n";
import { saveLanguagePreference } from "./language-preference.functions";
import { LanguageSelector } from "./language-selector";

vi.mock("./language-preference.functions", () => ({
  saveLanguagePreference: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function LanguageSettings() {
  const [isSaving, setIsSaving] = useState(false);
  return <LanguageSelector preference="fr" isSaving={isSaving} onSavingChange={setIsSaving} />;
}

it("keeps Settings open during a delayed save, recovers from failure, and reloads after retry", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const initialSave = Promise.withResolvers<void>();
  const save = vi.mocked(saveLanguagePreference);
  save.mockReturnValueOnce(initialSave.promise).mockResolvedValueOnce(undefined);
  const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const history = createMemoryHistory({ initialEntries: ["/settings"] });
  const rootRoute = createRootRoute();
  const settingsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/settings",
  });
  const goalsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/goals",
  });
  const router = createRouter({ history, routeTree: rootRoute.addChildren([settingsRoute, goalsRoute]) });

  try {
    await act(async () => {
      root.render(
        <I18nextProvider i18n={createI18n("fr")}>
          <RouterContextProvider router={router}>
            <LanguageSettings />
          </RouterContextProvider>
        </I18nextProvider>,
      );
    });

    const select = container.querySelector("select");
    const apply = container.querySelector("button");
    if (!select || !apply) throw new Error("Expected language selector and Apply button");

    expect(select.value).toBe("fr");
    expect(apply.disabled).toBe(true);

    await act(async () => {
      select.value = "es";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(select.value).toBe("es");
    expect(apply.disabled).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();

    await act(async () => apply.click());
    expect(save).toHaveBeenCalledExactlyOnceWith({ data: "es" });
    expect(apply.disabled).toBe(true);
    expect(container.querySelector("[role=status]")?.textContent).toBe("Enregistrement…");
    expect(reload).not.toHaveBeenCalled();

    await act(async () => history.push("/SETTINGS/?section=language#main-content"));
    expect(history.location.hash).toBe("#main-content");

    await act(async () => history.push("/settings/missing"));
    expect(history.location.pathname).toBe("/SETTINGS/");

    await act(async () => history.push("/goals"));
    expect(history.location.pathname).toBe("/SETTINGS/");
    expect(container.querySelector("select")).toBe(select);
    expect(apply.disabled).toBe(true);

    await act(async () => initialSave.reject(new Error("Request failed")));
    expect(container.querySelector("[role=alert]")?.textContent).toContain(
      "Impossible d’enregistrer votre préférence de langue.",
    );
    expect(apply.textContent).toBe("Appliquer");
    expect(select.value).toBe("es");
    expect(apply.disabled).toBe(false);
    expect(reload).not.toHaveBeenCalled();

    await act(async () => apply.click());
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ data: "es" });
    expect(reload).toHaveBeenCalledOnce();
    expect(container.querySelector("[role=alert]")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
