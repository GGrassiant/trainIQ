import { createServerFn } from "@tanstack/react-start";
import { getTrainingOverview } from "./intervals.server";

export const loadTrainingOverview = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await getTrainingOverview();
  } catch {
    throw new Error("Unable to load training data.");
  }
});
