import type { en } from "@trainiq/translations";

export const supportedLanguages = ["en", "fr", "es"] as const;

export type AppLocale = {
  language: (typeof supportedLanguages)[number];
  tag: string;
};

export type LanguagePreference = AppLocale["language"] | "auto";

export type LocaleContext = {
  locale: AppLocale;
  languagePreference: LanguagePreference;
};

export const defaultLocale: AppLocale = { language: "en", tag: "en-US" };

export function isSupportedLanguage(value: unknown): value is AppLocale["language"] {
  return supportedLanguages.some((language) => language === value);
}

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
    strictKeyChecks: true;
  }
}
