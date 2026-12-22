import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { Route } from "../../routes/index";
import { formatTrainingOverview } from "../formatters/training-overview";
import { createI18n } from "./i18n";

const activities = [
  { id: "1", name: "activityTypes.Run", type: "Ride" },
  { id: "2", name: "Indoor ride", type: "VirtualRide" },
  { id: "3", name: "Morning run", type: "Run" },
  { id: "4", name: "Gym", type: "WeightTraining" },
  { id: "5", name: "Lunch session", type: "CustomSport" },
];

describe("activity translations", () => {
  it.each([true, false])("renders the demo label only for marked data: %s", async (demo) => {
    const overview = formatTrainingOverview({
      ...(demo ? { demo: true as const } : {}),
      trainingState: { fitness: 48, fatigue: 55, form: -7 },
      recentActivities: [],
    }, "en-US");
    const rootRoute = createRootRoute();
    const indexRoute = createRoute({
      getParentRoute: () => rootRoute, path: "/", loader: () => overview, component: Route.options.component,
    });
    const router = createRouter({ history: createMemoryHistory({ initialEntries: ["/"] }), routeTree: rootRoute.addChildren([indexRoute]) });
    await router.load();
    const html = renderToStaticMarkup(<I18nextProvider i18n={createI18n("en")}><RouterProvider router={router} /></I18nextProvider>);
    expect(html.includes("Demo data")).toBe(demo);
  });
  it.each([
    ["en", "en-US", ["Ride", "Virtual ride", "Run", "Weight training"]],
    ["fr", "fr-FR", ["Vélo", "Vélo virtuel", "Course à pied", "Musculation"]],
    ["es", "es-MX", ["Ciclismo", "Ciclismo virtual", "Carrera a pie", "Entrenamiento de fuerza"]],
  ] as const)("translates known types in %s and preserves names and unknown types", async (language, tag, labels) => {
    const overview = formatTrainingOverview({
      trainingState: { fitness: null, fatigue: null, form: null },
      recentActivities: activities.map((activity) => ({
        ...activity,
        startDateLocal: null,
        movingTimeSeconds: null,
        trainingLoad: null,
      })),
    }, tag);
    const rootRoute = createRootRoute();
    const indexRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/",
      loader: () => overview,
      component: Route.options.component,
    });
    const router = createRouter({
      history: createMemoryHistory({ initialEntries: ["/"] }),
      routeTree: rootRoute.addChildren([indexRoute]),
    });
    await router.load();

    const html = renderToStaticMarkup(
      <I18nextProvider i18n={createI18n(language)}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );

    const [ride, virtualRide, run, weightTraining] = labels;
    expect(html).toContain(`<td>activityTypes.Run</td><td>${ride}</td>`);
    expect(html).toContain(`<td>Indoor ride</td><td>${virtualRide}</td>`);
    expect(html).toContain(`<td>Morning run</td><td>${run}</td>`);
    expect(html).toContain(`<td>Gym</td><td>${weightTraining}</td>`);
    expect(html).toContain("<td>Lunch session</td><td>CustomSport</td>");
  });
});
