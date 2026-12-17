import { en, es, fr } from '@trainiq/translations';
import { createInstance } from 'i18next';
import { getLocales } from 'react-native-localize';

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
    strictKeyChecks: true;
  }
}

const resources = {
  en: { translation: en },
  es: { translation: es },
  fr: { translation: fr },
};

type Language = keyof typeof resources;

export type LanguagePreference = Language | 'auto';

const defaultTags = { en: 'en-US', fr: 'fr-FR', es: 'es-ES' };

export function isSupportedLanguage(value: string | null): value is Language {
  return value !== null && Object.hasOwn(resources, value);
}

export function getDeviceLanguageTag(preference: LanguagePreference = 'auto') {
  const preferredLocale = getLocales().find(({ languageCode }) => {
    if (preference === 'auto') return isSupportedLanguage(languageCode);
    return languageCode === preference;
  });
  const fallbackTag =
    preference === 'auto' ? defaultTags.en : defaultTags[preference];

  // React Native Localize reports the Latin America region (419) as UN.
  return preferredLocale?.languageTag.replace(/-UN$/, '-419') ?? fallbackTag;
}

export const i18n = createInstance();

i18n.init({
  lng: getDeviceLanguageTag(),
  load: 'languageOnly',
  fallbackLng: 'en',
  resources,
  initAsync: false,
  interpolation: { escapeValue: false },
});
