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
import { type ReactNode, useEffect } from "react";

import { BRAND_APPLE_ICON } from "@/lib/brand";
import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";
import { ScreenCache } from "@/components/screen-cache";
import { FantasyPulse, PerfNavStamp } from "@/components/fantasy-pulse";
import { MedianNative } from "@/components/median-native";
import { ActivityTracker } from "@/lib/activity";
import { AppError } from "@/components/app-error";
import { ProfileAppearance } from "@/components/profile-appearance";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/appearance";
import { SwipeBackNavigator } from "@/components/swipe-back";
import { LaunchReset, LinkLeague } from "@/components/launch-reset";
import { WhatsNewPopup } from "@/components/whats-new/whats-new-popup";
import { CardsIntroGate } from "@/components/cards/cards-intro-gate";
import { DesignMode } from "@/components/design-mode";
import { GetAppBanner } from "@/components/get-app-banner";
import { StaleAppReload } from "@/components/stale-app-reload";
import { AppWorker } from "@/components/app-worker";
import { SpeedSwitchSync } from "@/components/speed-switch-sync";
import { NavProgress, SplashHandoff } from "@/components/loading";
import { PageTransition } from "@/components/page-transition";
import { WarmScreens } from "@/components/warm-screens";
import { ShareHost } from "@/components/chat/share-sheet";
import { AdminFindHost } from "@/components/admin/admin-find";
import { CelebrationHost } from "@/components/celebration";
import { ConfirmHost } from "@/components/confirm-host";
import { InviteRefCapture, TimeZoneSync } from "@/components/time-zone-sync";
import { SeasonFinalePrompt } from "@/components/finale/finale-banner";
import { BracketPrompt } from "@/components/brackets/brackets-promo";
import { ActiveLeagueProvider } from "@/lib/active-league";
import { DraftJoinWatcher } from "@/components/draft/draft-join-watcher";
import { DraftNightPrompt } from "@/components/draft-night/draft-prompts";
import { GiftBoxPopup } from "@/components/cards/gift-box-popup";
import { LaunchPopup } from "@/components/launch/launch-popup";
import { NotificationBanner } from "@/components/notifications/notification-banner";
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
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bangers&family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700&family=Bebas+Neue&family=JetBrains+Mono:wght@500;600&display=swap",
      },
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

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <ActiveLeagueProvider>
        <ScreenCache />
        <FantasyPulse />
        <PerfNavStamp />
        <ProfileAppearance />
        <DesignMode />
        <MedianNative />
        <SwipeBackNavigator />
        <ActivityTracker />
        <LaunchReset />
        <LinkLeague />
        <StaleAppReload />
        <DraftJoinWatcher />
        <DraftNightPrompt />
        <GiftBoxPopup />
        <LaunchPopup />
        <NotificationBanner />
        <AppWorker />
        <SpeedSwitchSync />
        <NavProgress />
        <WarmScreens />
        <SplashHandoff />
        <CelebrationHost />
        <ShareHost />
        <AdminFindHost />
        <ConfirmHost />
        <TimeZoneSync />
        <InviteRefCapture />
        <SeasonFinalePrompt />
        <BracketPrompt />
        <GetAppBanner />
        <ErrorReporter />
        <DesktopRail />
        <RailFrame><PageTransition scope="root"><Outlet /></PageTransition></RailFrame>
        <WhatsNewPopup />
        <CardsIntroGate />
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
