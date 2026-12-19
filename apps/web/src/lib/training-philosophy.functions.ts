import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readTrainingPhilosophy, writeTrainingPhilosophy } from "./training-philosophy.server";
import { trainingTargetsSchema } from "./training-philosophy";

export const loadTrainingPhilosophy = createServerFn({ method: "GET" })
  .handler(() => {
    setResponseHeader("Cache-Control", "private, no-store");
    return readTrainingPhilosophy();
  });

export const saveTrainingPhilosophy = createServerFn({ method: "POST" })
  .validator(trainingTargetsSchema)
  .handler(({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    return writeTrainingPhilosophy(data);
  });
