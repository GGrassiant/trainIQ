import { createRouter } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { defaultLocale } from "./lib/i18n/locale";
import { resolveLocale } from "./lib/i18n/locale.server";
import { routeTree } from "./routeTree.gen";

const getInitialLocale = createIsomorphicFn()
  .server(() => resolveLocale(getRequestHeader("accept-language")))
  .client(() => defaultLocale);

export function getRouter() {
  const locale = getInitialLocale();
  const router = createRouter({
    routeTree,
    context: { locale },
    dehydrate: () => locale,
    hydrate: (locale) => {
      router.update({ context: { locale } });
    },
  });
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
