import { describe, expect, it } from "vitest";
import { resolveLocale } from "./locale.server";

describe("resolveLocale", () => {
  it.each([
    ["en-US;q=0.2, fr-CA;q=0.9", "fr", "fr-CA"],
    ["de-DE, EN-gb;q=0.8, fr-FR;q=0.7", "en", "en-GB"],
    ["fr-FR;q=0.8, en-US;q=0.8", "fr", "fr-FR"],
    ["fr-CA;q=0, en-GB;q=0.5", "en", "en-GB"],
    ["fr", "fr", "fr"],
    ["fr-INVALID-INVALID, fr-CH;q=0.5", "fr", "fr-CH"],
    ["fr-FR;q=0.5, es-MX", "es", "es-MX"],
    ["es-ES, en;q=0.5", "es", "es-ES"],
    ["en;q=0, fr;q=0, *;q=1", "es", "es-ES"],
    ["de-DE, it-IT;q=0.8", "en", "en-US"],
    ["en;q=0, *;q=1", "fr", "fr-FR"],
    ["*;q=1, fr;q=0.5", "en", "en-US"],
    ["*", "en", "en-US"],
    [undefined, "en", "en-US"],
  ])("resolves %s to %s (%s)", (header, language, tag) => {
    expect(resolveLocale(header)).toEqual({ language, tag });
  });
});
