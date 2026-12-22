import { createServerFn } from "@tanstack/react-start";
import { getTrainingOverview } from "./training-overview.server";

export const loadTrainingOverview = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await getTrainingOverview();
  } catch {
    throw new Error("Unable to load training data.");
  }
});
