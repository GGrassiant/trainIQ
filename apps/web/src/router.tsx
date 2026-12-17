import { createRouter } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import { defaultLocale, type LocaleContext } from "./lib/i18n/locale";
import { languageCookie, readLanguagePreference, resolveLocale } from "./lib/i18n/locale.server";
import { routeTree } from "./routeTree.gen";

const getLocaleContext = createIsomorphicFn()
  .server((): LocaleContext => {
    const languagePreference = readLanguagePreference(getCookie(languageCookie));
    return {
      languagePreference,
      locale: resolveLocale(getRequestHeader("accept-language"), languagePreference),
    };
  })
  .client((): LocaleContext => ({ languagePreference: "auto", locale: defaultLocale }));

export function getRouter() {
  const context = getLocaleContext();
  const router = createRouter({
    routeTree,
    context,
    dehydrate: () => context,
    hydrate: (serverContext) => {
      router.update({ context: serverContext });
    },
  });
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
