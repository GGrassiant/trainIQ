import { createServerFn } from "@tanstack/react-start";
import { validateLanguagePreference, writeLanguagePreference } from "./locale.server";

export const saveLanguagePreference = createServerFn({ method: "POST" })
  .validator(validateLanguagePreference)
  .handler(({ data }) => writeLanguagePreference(data));
