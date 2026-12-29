import { AppIntroGate } from "@/components/walkthrough/gate";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
  ScriptOnce,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { lazy, Suspense, type ReactNode, useEffect, useState } from "react";

import { BRAND_APPLE_ICON } from "@/lib/brand";
import { fontUrl, PRELOAD_FONTS } from "@/lib/app-fonts";
import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ArcadeGate } from "@/components/admin/arcade-switch";
import { holdLateEvents } from "@/lib/late-events";
import { speedOn } from "@/lib/speed-switches";
import { ScreenCache } from "@/components/screen-cache";
import { FantasyPulse, PerfNavStamp } from "@/components/fantasy-pulse";
import { MedianNative } from "@/components/median-native";
import { AppError } from "@/components/app-error";
import { ProfileAppearance } from "@/components/profile-appearance";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/appearance";
import { SwipeBackNavigator } from "@/components/swipe-back";
import { LaunchReset, LinkLeague } from "@/components/launch-reset";
import { DesignMode } from "@/components/design-mode";
import { StaleAppReload } from "@/components/stale-app-reload";
import { AppWorker } from "@/components/app-worker";
import { NavProgress, SplashHandoff } from "@/components/loading";
import { PageTransition } from "@/components/page-transition";
import { ConfirmHost } from "@/components/confirm-host";
import { RatePromptHost } from "@/components/rate-prompt-host";
import { NativeFeel } from "@/components/native-feel";
import { InviteRefCapture, TimeZoneSync } from "@/components/time-zone-sync";
import { ActiveLeagueProvider } from "@/lib/active-league";
import { DesktopRail, RAIL_PAD, useRailShown } from "@/components/desktop-rail";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <AppError error={error} reset={reset} boundary="tanstack_root_error_component" />
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#08080A" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // Fonts are served by the app itself (public/fonts, declared in styles.css): no outside
      // stylesheet holding up the first paint. The two the first screen always uses start early.
      ...PRELOAD_FONTS.map((file) => ({ rel: "preload", as: "font", type: "font/woff2", href: fontUrl(file), crossOrigin: "anonymous" as const })),
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: BRAND_APPLE_ICON },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <ScriptOnce>{APPEARANCE_BOOT_SCRIPT}</ScriptOnce>
        {/* The browser only remembers timings for 250 files unless told otherwise; the app loads about that many,
            so the speed readout's counts were being cut off. */}
        <ScriptOnce>{"try{performance.setResourceTimingBufferSize(3000)}catch(e){}"}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Sends uncaught browser errors to the admin's daily error summary. */
function ErrorReporter() {
  useEffect(() => {
    void import("@/lib/client-error-report").then((m) => m.installClientErrorReporting());
  }, []);
  return null;
}

/** On a computer, shifts every screen right of the left rail. Phones and the app: no wrapper change. */
function RailFrame({ children }: { children: ReactNode }) {
  const rail = useRailShown();
  return <div className={rail ? RAIL_PAD : undefined}>{children}</div>;
}

/**
 * Pop-ups, watchers and closed hosts (components/root-late.tsx): one separate file, so none of it
 * is in the code a launch has to download and run before the first screen.
 * With the `lateStartup` speed switch on it loads once sign-in is back, the first screen has
 * painted and the phone is idle. With the switch off it loads straight away, as close to the old
 * timing as a separate file allows. Open-requests fired before it arrives are held and replayed
 * (lib/late-events.ts).
 */
const RootLateParts = lazy(() => import("@/components/root-late"));
holdLateEvents();

function RootLate() {
  const { ready } = useAuth();
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (go) return;
    if (!speedOn("lateStartup")) { setGo(true); return; }
    if (!ready) return;
    let cancelled = false;
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    // Two frames = the first screen is on the glass; then wait for a quiet moment (1.2 s at most).
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const start = () => { if (!cancelled) setGo(true); };
      if (idle) idle(start, { timeout: 1200 });
      else setTimeout(start, 200);
    }));
    return () => { cancelled = true; };
  }, [ready, go]);
  return go ? <Suspense fallback={null}><RootLateParts /></Suspense> : null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <ActiveLeagueProvider>
        <ArcadeGate />
        <ScreenCache />
        <FantasyPulse />
        <PerfNavStamp />
        <ProfileAppearance />
        <DesignMode />
        <MedianNative />
        <SwipeBackNavigator />
        <LaunchReset />
        <LinkLeague />
        <StaleAppReload />
        <AppWorker />
        <NavProgress />
        <SplashHandoff />
        <ConfirmHost />
        <RatePromptHost />
        <NativeFeel />
        <TimeZoneSync />
        <InviteRefCapture />
        <ErrorReporter />
        <DesktopRail />
        <RailFrame><PageTransition scope="root"><Outlet /></PageTransition></RailFrame>
        <RootLate />
        <AppIntroGate />
        {/* Offset below the notch/status bar so native-app toasts are never
            clipped by the top of the screen (Median full-screen WebView). */}
        <Toaster
          theme="dark"
          position="top-center"
          offset={{ top: "calc(var(--safe-top, 0px) + 12px)" }}
          mobileOffset={{ top: "calc(var(--safe-top, 0px) + 12px)", left: 12, right: 12 }}
        />
      </ActiveLeagueProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
