import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { Window } from "happy-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { defaultLocale, type LocaleContext } from "./lib/i18n/locale";
import { routeTree } from "./routeTree.gen";

vi.mock("./styles.css?url", () => ({ default: "/assets/styles.css" }));
vi.mock("./lib/training-philosophy.functions", () => ({
  loadTrainingPhilosophy: async () => ({ status: "unset" }),
  saveTrainingPhilosophy: vi.fn(),
}));

const defaultContext: LocaleContext = { locale: defaultLocale, languagePreference: "auto" };
const routes = [
  ["/week", "My Week", "Weekly planning coming soon."],
  ["/goals", "Goals", "This page is coming soon."],
  ["/routines", "Routines", "This page is coming soon."],
  ["/activities", "Activities", "This page is coming soon."],
  ["/settings", "Settings", null],
] as const;

async function loadPortal(path: string, context = defaultContext) {
  const router = createRouter({
    routeTree,
    context,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  return router;
}

function renderPortal(router: Awaited<ReturnType<typeof loadPortal>>) {
  const html = renderToStaticMarkup(<RouterProvider router={router} />);
  const window = new Window();
  return new window.DOMParser().parseFromString(html, "text/html");
}

it("advertises the brand icons in the document head", async () => {
  const document = renderPortal(await loadPortal("/week"));

  expect(document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.getAttribute("href")).toBe("/favicon.svg");
  expect(document.querySelector('link[rel="alternate icon"]')?.getAttribute("href")).toBe("/favicon.ico");
  expect(document.querySelector('link[rel="apple-touch-icon"][sizes="180x180"]')?.getAttribute("href")).toBe("/apple-touch-icon.png");
});

it.each(routes)("renders the portal on direct access to %s", async (path, title, placeholder) => {
  const document = renderPortal(await loadPortal(path));
  const links = document.querySelectorAll("nav a");
  const activeLinks = document.querySelectorAll('nav a[aria-current="page"]');

  expect(Array.from(links, (link) => link.getAttribute("href"))).toEqual([
    "/", "/week", "/goals", "/routines", "/activities", "/settings",
  ]);
  expect(activeLinks).toHaveLength(1);
  expect(activeLinks[0]?.getAttribute("href")).toBe(path);
  expect(document.title).toBe(`${title} | TrainIQ`);
  expect(document.querySelector("main h1")?.textContent).toBe(title);
  if (placeholder !== null) {
    expect(document.querySelector("main p")?.textContent).toBe(placeholder);
  }
  expect(document.querySelectorAll("select")).toHaveLength(path === "/settings" ? 1 : 0);
  expect(Boolean(document.querySelector("main select"))).toBe(path === "/settings");
});

it.each([
  ["fr", "fr-FR", "Navigation principale", "Paramètres",
    ["Tableau de bord", "Ma semaine", "Objectifs", "Routines", "Activités", "Paramètres"]],
  ["es", "es-MX", "Navegación principal", "Ajustes",
    ["Panel de control", "Mi semana", "Objetivos", "Rutinas", "Actividades", "Ajustes"]],
] as const)("renders localized navigation and the saved preference in %s", async (language, tag, landmark, title, labels) => {
  const router = await loadPortal("/settings", {
    locale: { language, tag },
    languagePreference: language,
  });
  const document = renderPortal(router);

  expect(document.documentElement.lang).toBe(tag);
  expect(document.title).toBe(`${title} | TrainIQ`);
  expect(document.querySelector("nav")?.getAttribute("aria-label")).toBe(landmark);
  expect(Array.from(document.querySelectorAll("nav a"), (link) => link.textContent)).toEqual(labels);
  expect(document.querySelector("main h1")?.textContent).toBe(title);
  expect(document.querySelector("main select option[selected]")?.getAttribute("value")).toBe(language);
});

it("keeps the current destination when the URL has search parameters", async () => {
  const document = renderPortal(await loadPortal("/goals?view=all"));
  const activeLinks = document.querySelectorAll('nav a[aria-current="page"]');

  expect(activeLinks).toHaveLength(1);
  expect(activeLinks[0]?.getAttribute("href")).toBe("/goals");
});

it.each(["/missing-page", "/goals/missing"])("renders a localized 404 for %s without marking a destination current", async (path) => {
  const document = renderPortal(await loadPortal(path, {
    locale: { language: "fr", tag: "fr-FR" },
    languagePreference: "auto",
  }));

  expect(document.title).toBe("Page introuvable | TrainIQ");
  expect(document.querySelector("main h1")?.textContent).toBe("Page introuvable");
  expect(document.querySelector('nav a[href="/settings"]')).not.toBeNull();
  expect(document.querySelector("nav [aria-current]")).toBeNull();
});
