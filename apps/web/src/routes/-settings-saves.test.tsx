// @vitest-environment happy-dom

import { MantineProvider } from "@mantine/core";
import { createMemoryHistory, createRouter, RouterContextProvider, useLoaderData } from "@tanstack/react-router";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import { createI18n } from "../lib/i18n/i18n";
import { saveLanguagePreference } from "../lib/i18n/language-preference.functions";
import { defaultLocale } from "../lib/i18n/locale";
import { loadTrainingPhilosophy, saveTrainingPhilosophy } from "../lib/training-philosophy.functions";
import { routeTree } from "../routeTree.gen";
import { theme } from "../theme";
import { Route } from "./settings";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  useRouteContext: () => ({ languagePreference: "auto" }),
  useLoaderData: vi.fn(),
}));
vi.mock("../styles.css?url", () => ({ default: "/assets/styles.css" }));
vi.mock("../lib/i18n/language-preference.functions", () => ({ saveLanguagePreference: vi.fn() }));
vi.mock("../lib/training-philosophy.functions", () => ({
  loadTrainingPhilosophy: vi.fn(),
  saveTrainingPhilosophy: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("uses a fresh philosophy read when returning to Settings without waiting for Rails to respond", async () => {
  const freshRead = Promise.withResolvers<Awaited<ReturnType<typeof loadTrainingPhilosophy>>>();
  vi.mocked(loadTrainingPhilosophy)
    .mockResolvedValueOnce({ status: "unset" })
    .mockReturnValueOnce(freshRead.promise);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/settings"] }),
    context: { locale: defaultLocale, languagePreference: "auto" },
  });
  await router.load();
  const firstRead = router.state.matches.find((match) => match.routeId === "/settings")?.loaderData?.philosophy;
  await expect(firstRead).resolves.toEqual({ status: "unset" });

  await router.navigate({ to: "/week" });
  await router.navigate({ to: "/settings" });
  const returnRead = router.state.matches.find((match) => match.routeId === "/settings")?.loaderData?.philosophy;
  expect(returnRead).toBeDefined();
  expect(returnRead).not.toBe(firstRead);
  const saved = { activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2, restDaysPerWeek: 2 };
  freshRead.resolve({ status: "saved", philosophy: saved });
  await expect(returnRead).resolves.toEqual({ status: "saved", philosophy: saved });
});

it("prevents either save from overtaking the other and re-enables it after failure", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const philosophyLoad = Promise.withResolvers<Awaited<ReturnType<typeof loadTrainingPhilosophy>>>();
  const philosophySave = Promise.withResolvers<Awaited<ReturnType<typeof saveTrainingPhilosophy>>>();
  const languageSave = Promise.withResolvers<void>();
  vi.mocked(loadTrainingPhilosophy).mockReturnValue(philosophyLoad.promise);
  vi.mocked(saveTrainingPhilosophy).mockReturnValue(philosophySave.promise);
  vi.mocked(saveLanguagePreference).mockReturnValue(languageSave.promise);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/settings"] }),
    context: { locale: defaultLocale, languagePreference: "auto" },
  });
  try {
    await router.load();
    vi.mocked(useLoaderData).mockReturnValue(router.state.matches.find((match) => match.routeId === "/settings")?.loaderData);
    const Settings = Route.options.component;
    if (!Settings) throw new Error("Missing settings component");
    await act(async () => root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider theme={theme}>
          <RouterContextProvider router={router}><Settings /></RouterContextProvider>
        </MantineProvider>
      </I18nextProvider>,
    ));
    expect(container.querySelector(".philosophy-panel [role=status]")?.textContent).toBe("Loading training targets…");
    expect(container.querySelector("select")?.disabled).toBe(false);
    await act(async () => philosophyLoad.resolve({
      status: "saved",
      philosophy: { activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2, restDaysPerWeek: 2 },
    }));
    const languageForm = container.querySelector<HTMLFormElement>(".language-selector");
    const philosophyForm = container.querySelector<HTMLFormElement>(".philosophy-panel form");
    const select = languageForm?.querySelector("select");
    const languageButton = languageForm?.querySelector("button");
    const philosophyButton = philosophyForm?.querySelector("button");
    if (!languageForm || !philosophyForm || !select || !languageButton || !philosophyButton) throw new Error("Missing settings controls");
    await act(async () => {
      select.value = "fr";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(languageButton.disabled).toBe(false);
    await act(async () => philosophyForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(languageButton.disabled).toBe(true);
    await act(async () => languageForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(saveLanguagePreference).not.toHaveBeenCalled();
    await act(async () => philosophySave.resolve({ status: "error" }));
    expect(languageButton.disabled).toBe(false);
    await act(async () => languageForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(philosophyButton.disabled).toBe(true);
    await act(async () => philosophyForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(saveTrainingPhilosophy).toHaveBeenCalledTimes(1);
    await act(async () => languageSave.reject(new Error("Failed")));
    expect(philosophyButton.disabled).toBe(false);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
