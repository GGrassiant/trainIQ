import type { en } from "@trainiq/translations";

export type AppLocale = {
  language: "en" | "es" | "fr";
  tag: string;
};

export const defaultLocale: AppLocale = { language: "en", tag: "en-US" };

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
    strictKeyChecks: true;
  }
}
