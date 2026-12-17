// @vitest-environment happy-dom

import { act } from "react";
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

it("waits for Apply, preserves the current language on failure, and reloads after a successful retry", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const initialSave = Promise.withResolvers<void>();
  const save = vi.mocked(saveLanguagePreference);
  save.mockReturnValueOnce(initialSave.promise).mockResolvedValueOnce(undefined);
  const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        <I18nextProvider i18n={createI18n("fr")}>
          <LanguageSelector preference="fr" />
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
    expect(reload).not.toHaveBeenCalled();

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
