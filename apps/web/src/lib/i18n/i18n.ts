import { en, es, fr } from "@trainiq/translations";
import { createInstance } from "i18next";
import type { AppLocale } from "./locale";

export function createI18n(language: AppLocale["language"]) {
  const i18n = createInstance();
  i18n.init({
    lng: language,
    fallbackLng: "en",
    resources: {
      en: { translation: en },
      es: { translation: es },
      fr: { translation: fr },
    },
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return i18n;
}

export function isKnownActivityType(type: string): type is keyof typeof en.activityTypes {
  return Object.hasOwn(en.activityTypes, type);
}
