// @vitest-environment happy-dom

import { MantineProvider } from "@mantine/core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import { createI18n } from "../lib/i18n/i18n";
import { saveTrainingPhilosophy } from "../lib/training-philosophy.functions";
import { theme } from "../theme";
import { TrainingPhilosophyPanel } from "./-training-philosophy-panel";

vi.mock("../lib/training-philosophy.functions", () => ({
  saveTrainingPhilosophy: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("does not turn empty inputs into zero and preserves a draft on failure", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(saveTrainingPhilosophy).mockResolvedValueOnce({ status: "error" }).mockResolvedValueOnce({
    status: "saved",
    philosophy: { activeDaysPerWeek: 0, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2, restDaysPerWeek: 7 },
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider theme={theme}>
          <TrainingPhilosophyPanel initial={null} saving={false} disabled={false} onSavingChange={() => {}} />
        </MantineProvider>
      </I18nextProvider>,
    ));
    const inputs = container.querySelectorAll("input");
    const form = container.querySelector("form");
    if (!form) throw new Error("Missing form");
    expect(inputs).toHaveLength(3);
    expect(inputs[0].value).toBe("");
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(saveTrainingPhilosophy).not.toHaveBeenCalled();
    expect(container.querySelector("[role=alert]")?.textContent).toContain("whole number");
    for (const [index, value] of ["-0", "3", "2"].entries()) {
      await act(async () => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        setter?.call(inputs[index], value);
        inputs[index].dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    expect(container.querySelector("output")?.textContent).toBe("7");
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(container.querySelector("[role=alert]")?.textContent).toContain("Could not save");
    expect(inputs[0].value).toBe("-0");
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(saveTrainingPhilosophy).toHaveBeenLastCalledWith({ data: {
      activeDaysPerWeek: -0, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2,
    } });
    expect(container.querySelector("[role=status]")?.textContent).toContain("saved");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it.each([
  ["en", "Rest days per week"],
  ["fr", "Jours de repos par semaine"],
  ["es", "Días de descanso por semana"],
] as const)("shows saved targets and labels rest days in %s", async (language, restDaysLabel) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <I18nextProvider i18n={createI18n(language)}>
        <MantineProvider theme={theme}>
          <TrainingPhilosophyPanel
            initial={{ activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2, restDaysPerWeek: 2 }}
            saving={false} disabled={false} onSavingChange={() => {}}
          />
        </MantineProvider>
      </I18nextProvider>,
    ));
    expect(container.querySelector("input")?.value).toBe("5");
    expect(container.querySelector("output")?.textContent).toBe("2");
    const output = container.querySelector("output");
    expect(output?.getAttribute("aria-labelledby")).toBe("philosophy-rest-days-label");
    expect(container.querySelector("#philosophy-rest-days-label")?.textContent).toBe(restDaysLabel);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("shows Rails field errors beside the affected field and retains the draft", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(saveTrainingPhilosophy).mockResolvedValue({ status: "invalid", fields: ["activeDaysPerWeek"] });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider theme={theme}>
          <TrainingPhilosophyPanel
            initial={{ activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2, restDaysPerWeek: 2 }}
            saving={false} disabled={false} onSavingChange={() => {}}
          />
        </MantineProvider>
      </I18nextProvider>,
    ));
    const input = container.querySelector<HTMLInputElement>("#philosophy-activeDaysPerWeek");
    const form = container.querySelector("form");
    if (!input || !form) throw new Error("Missing form");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "8");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(input.value).toBe("8");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("philosophy-activeDaysPerWeek-error");
    expect(container.querySelector("#philosophy-activeDaysPerWeek-error")?.textContent).toContain("outside");
    expect(container.querySelector("[role=alert]")?.textContent).toContain("highlighted");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("uses the saved rest value until active days are edited, and resets it after saving", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(saveTrainingPhilosophy).mockResolvedValueOnce({
    status: "saved",
    philosophy: { activeDaysPerWeek: 4, cardioSessionsPerWeek: 4, strengthSessionsPerWeek: 2, restDaysPerWeek: 1 },
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <I18nextProvider i18n={createI18n("en")}>
        <MantineProvider theme={theme}>
          <TrainingPhilosophyPanel initial={{ activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2, restDaysPerWeek: 1 }} saving={false} disabled={false} onSavingChange={() => {}} />
        </MantineProvider>
      </I18nextProvider>,
    ));
    const inputs = container.querySelectorAll("input");
    const form = container.querySelector("form");
    if (!form) throw new Error("Missing form");
    expect(container.querySelector("output")?.textContent).toBe("1");
    for (const [index, expected] of [[1, "1"], [0, "3"]] as const) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(inputs[index], "4");
        inputs[index].dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(container.querySelector("output")?.textContent).toBe(expected);
    }
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(container.querySelector("output")?.textContent).toBe("1");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
