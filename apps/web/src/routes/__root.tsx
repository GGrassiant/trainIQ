import { createRootRouteWithContext, HeadContent, Scripts, useRouteContext } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { createI18n } from "../lib/i18n/i18n";
import { LanguageSelector } from "../lib/i18n/language-selector";
import type { LocaleContext } from "../lib/i18n/locale";
import stylesheet from "../styles.css?url";

function RootDocument({ children }: { children: ReactNode }) {
  const { locale, languagePreference } = useRouteContext({ from: "__root__" });
  const [i18n] = useState(() => createI18n(locale.language));

  return (
    <html lang={locale.tag}>
      <head>
        <HeadContent />
      </head>
      <body>
        <I18nextProvider i18n={i18n}>
          <header className="page-width site-header">
            <h1 className="wordmark" aria-label="TrainIQ">
              <span aria-hidden="true">trainiq<span className="wordmark-dot">.</span></span>
            </h1>
            <LanguageSelector preference={languagePreference} />
          </header>
          {children}
        </I18nextProvider>
        <Scripts />
      </body>
    </html>
  );
}

export const Route = createRootRouteWithContext<LocaleContext>()({
  headers: () => ({
    "Cache-Control": "private, no-store",
    Vary: "Accept-Language, Cookie",
  }),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "TrainIQ" },
    ],
    links: [
      { rel: "icon", href: "/favicon.ico" },
      { rel: "stylesheet", href: stylesheet },
    ],
  }),
  shellComponent: RootDocument,
});
