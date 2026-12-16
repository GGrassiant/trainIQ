import Negotiator from "negotiator";
import { defaultLocale, type AppLocale } from "./locale";

export function resolveLocale(acceptLanguage: string | undefined): AppLocale {
  const negotiator = new Negotiator({ headers: { "accept-language": acceptLanguage } });
  const available = new Map<string, AppLocale>([
    [defaultLocale.tag, defaultLocale],
    ["fr-FR", { language: "fr", tag: "fr-FR" }],
    ["es-ES", { language: "es", tag: "es-ES" }],
  ]);

  for (const preference of negotiator.languages()) {
    try {
      const locale = new Intl.Locale(preference);
      if (locale.language === "en" || locale.language === "es" || locale.language === "fr") {
        available.set(preference, { language: locale.language, tag: locale.toString() });
      }
    } catch {
      // Ignore malformed language tags and continue with the next preference.
    }
  }

  const preferred = negotiator.language([...available.keys()]);
  return preferred ? available.get(preferred) ?? defaultLocale : defaultLocale;
}
