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

export function getDeviceLanguageTag() {
  const preferredLocale = getLocales().find(({ languageCode }) =>
    Object.hasOwn(resources, languageCode),
  );
  // React Native Localize reports the Latin America region (419) as UN.
  return preferredLocale?.languageTag.replace(/-UN$/, '-419') ?? 'en-US';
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
