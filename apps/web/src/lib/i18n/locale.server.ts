import { deleteCookie, getRequestUrl, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import Negotiator from "negotiator";
import { z } from "zod";
import { defaultLocale, isSupportedLanguage, supportedLanguages, type AppLocale, type LanguagePreference } from "./locale";

export const languageCookie = "trainiq_language";

const defaultTags = { en: defaultLocale.tag, fr: "fr-FR", es: "es-ES" };
const preferenceSchema = z.enum(["auto", ...supportedLanguages]);

export function validateLanguagePreference(input: unknown): LanguagePreference {
  const result = preferenceSchema.safeParse(input);
  if (!result.success) {
    throw new Response(null, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  return result.data;
}

export function writeLanguagePreference(preference: LanguagePreference) {
  setResponseHeader("Cache-Control", "private, no-store");
  const options = {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: getRequestUrl().protocol === "https:",
  };

  if (preference === "auto") {
    deleteCookie(languageCookie, options);
  } else {
    setCookie(languageCookie, preference, { ...options, maxAge: 60 * 60 * 24 * 365 });
  }
}

export function readLanguagePreference(cookie: string | undefined): LanguagePreference {
  return isSupportedLanguage(cookie) ? cookie : "auto";
}

export function resolveLocale(
  acceptLanguage: string | undefined,
  preference: LanguagePreference = "auto",
): AppLocale {
  const negotiator = new Negotiator({ headers: { "accept-language": acceptLanguage } });
  const available = new Map<string, AppLocale>();

  if (preference === "auto") {
    supportedLanguages.forEach((language) => {
      const tag = defaultTags[language];
      available.set(tag, { language, tag });
    });
  }

  negotiator.languages().forEach((tag) => {
    try {
      const locale = new Intl.Locale(tag);
      const { language, region } = locale;
      if (isSupportedLanguage(language) && (preference === "auto" || (language === preference && region))) {
        available.set(tag, { language, tag: locale.toString() });
      }
    } catch {
      // Ignore malformed language tags and continue with the next preference.
    }
  });

  const [preferred] = negotiator.languages([...available.keys()]);
  const fallback = preference === "auto" ? defaultLocale : { language: preference, tag: defaultTags[preference] };
  return available.get(preferred) ?? fallback;
}
