import { ColorSchemeScript, MantineProvider, mantineHtmlProps } from "@mantine/core";
import { createLink, createRootRouteWithContext, HeadContent, Outlet, Scripts, useMatches, useRouteContext, useRouter } from "@tanstack/react-router";
import Activity from "lucide-react/icons/activity";
import CalendarDays from "lucide-react/icons/calendar-days";
import LayoutDashboard from "lucide-react/icons/layout-dashboard";
import Repeat from "lucide-react/icons/repeat";
import Settings from "lucide-react/icons/settings";
import Target from "lucide-react/icons/target";
import { useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { createI18n } from "../lib/i18n/i18n";
import type { LocaleContext } from "../lib/i18n/locale";
import stylesheet from "../styles.css?url";
import { cssVariablesResolver, theme } from "../theme";

const destinations = [
  { to: "/", label: "dashboard", icon: LayoutDashboard },
  { to: "/week", label: "myWeek", icon: CalendarDays },
  { to: "/goals", label: "goals", icon: Target },
  { to: "/routines", label: "routines", icon: Repeat },
  { to: "/activities", label: "activities", icon: Activity },
  { to: "/settings", label: "settings", icon: Settings },
] as const;
const PortalLink = createLink(function PortalAnchor({
  current,
  ...props
}: ComponentPropsWithRef<"a"> & { current: boolean }) {
  return (
    <a
      {...props}
      aria-current={current ? "page" : undefined}
      data-status={current ? "active" : undefined}
    />
  );
});

function useCurrentRoute() {
  return useMatches({
    select: (matches) => {
      if (matches.some((match) => match._notFound || match.status === "notFound")) return undefined;
      return matches.at(-1)?.routeId;
    },
  });
}

function RootDocument({ children }: { children: ReactNode }) {
  const { locale } = useRouteContext({ from: "__root__" });
  const [i18n] = useState(() => createI18n(locale.language));
  const currentRoute = useCurrentRoute();
  const destination = destinations.find(({ to }) => to === currentRoute);
  const pageTitle = destination ? i18n.t(`navigation.${destination.label}`) : i18n.t("navigation.notFound");

  return (
    <html lang={locale.tag} {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
        <HeadContent />
        <title>{`${pageTitle} | TrainIQ`}</title>
      </head>
      <body>
        <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="auto">
          <I18nextProvider i18n={i18n}>
            {children}
          </I18nextProvider>
        </MantineProvider>
        <Scripts />
      </body>
    </html>
  );
}

function PortalShell() {
  const { t } = useTranslation();
  const router = useRouter();
  const currentRoute = useCurrentRoute();
  const main = useRef<HTMLElement>(null);

  useEffect(() => router.subscribe("onResolved", ({ fromLocation, toLocation, pathChanged }) => {
    if (fromLocation && pathChanged && !toLocation.hash) {
      main.current?.focus({ preventScroll: true });
    }
  }), [router]);

  return (
    <div className="portal-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.preventDefault();
          main.current?.focus({ preventScroll: true });
          main.current?.scrollIntoView();
        }}
      >
        {t("navigation.skipToContent")}
      </a>
      <header className="portal-sidebar">
        <div className="wordmark">
          <span className="visually-hidden">TrainIQ</span>
          <span aria-hidden="true">trainiq<span className="wordmark-dot">.</span></span>
        </div>
        <nav className="portal-nav" aria-label={t("navigation.main")}>
          <ul>
            {destinations.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <PortalLink to={to} current={to === currentRoute} activeProps={{}} preload={false}>
                  <Icon size={20} aria-hidden="true" />
                  {t(`navigation.${label}`)}
                </PortalLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main-content" className="portal-content" tabIndex={-1} ref={main}>
        <Outlet />
      </main>
    </div>
  );
}

function PortalNotFound() {
  const { t } = useTranslation();

  return (
    <div className="portal-page">
      <h1>{t("navigation.notFound")}</h1>
      <p className="portal-message">{t("navigation.notFoundMessage")}</p>
    </div>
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
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "alternate icon", href: "/favicon.ico" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "stylesheet", href: stylesheet },
    ],
  }),
  shellComponent: RootDocument,
  component: PortalShell,
  notFoundComponent: PortalNotFound,
});
