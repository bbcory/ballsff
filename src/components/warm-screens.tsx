/**
 * Each screen's code is a separate download, fetched the first time you open
 * it. On a phone that first open could sit on the old screen for a beat while
 * the code arrived. Once the app has settled, quietly fetch the code for the
 * main screens (code only — no data reads), one at a time in idle moments, so
 * every first tap switches straight away. Skipped when the device asks to save data.
 */
import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

import { storedActiveLeagueId } from "@/lib/my-team-cache";
import { speedOn } from "@/lib/speed-switches";
import { tabsToWarm } from "@/lib/warm-tabs";

/** Route ids from routeTree.gen.ts, most-used first. */
const MAIN_SCREENS = [
  "/live/",
  "/cards",
  "/games",
  "/games/",
  "/live/$gameId",
  "/_league/",
  "/_league/scores/",
  "/_league/scores/$week/$home",
  "/_league/roster",
  "/_league/trades",
  "/_league/players",
  "/_league/standings",
  "/_league/waivers",
  "/_league/rosters/",
  "/lab",
  "/lab/",
  "/status",
  "/stubs",
  "/stubs/",
  "/predict/",
  "/live/team/$sport/$teamId",
  "/live/player/$sport/$playerId",
  "/live/event/$sport/$eventId",
] as const;

/** Remembered for the life of the app: "leagueId|tab" → when its data was last fetched ahead. */
const warmedTabs: Record<string, number> = {};

type ChunkRouter = {
  preloadRoute?: (opts: { to: string }) => Promise<unknown>;
  subscribe?: (event: "onResolved", fn: () => void) => () => void;
  routesById: Record<string, { options?: { component?: { preload?: () => Promise<unknown> } } } | undefined>;
  loadRouteChunk?: (route: unknown) => Promise<unknown>;
};

function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => resolve(), { timeout: 2_000 });
    else window.setTimeout(resolve, 300);
  });
}

export function WarmScreens() {
  const router = useRouter() as unknown as ChunkRouter;
  const qc = useQueryClient();

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    let cancelled = false;

    const run = async () => {
      for (const id of MAIN_SCREENS) {
        if (cancelled) return;
        const route = router.routesById[id];
        if (!route) continue;
        try {
          if (typeof router.loadRouteChunk === "function") await router.loadRouteChunk(route);
          else await route.options?.component?.preload?.();
        } catch {
          // A failed warm-up just means that screen downloads on first open, as before.
        }
        await whenIdle();
      }
    };

    // The first screen's own data comes first: wait until nothing is loading (checked twice, so a
    // gap between two requests isn't mistaken for "done"), 12 s at most, before fetching any code
    // for other screens. Before, this started on a fixed 2.5 s timer whether or not the first
    // screen was still loading, and on a weak signal the two competed.
    const settled = async () => {
      let quiet = 0;
      for (let i = 0; i < 48 && !cancelled && quiet < 2; i += 1) {
        await new Promise((r) => window.setTimeout(r, 250));
        quiet = qc.isFetching() === 0 ? quiet + 1 : 0;
      }
    };
    // Data for the other bottom tabs (speed switch "warmTabs"): after the screen on show has
    // settled, run each tab's own loader, one at a time. The loader asks for exactly what the tab
    // asks for when opened, so the first tap finds its data already there. Runs before the code
    // warm-up above for those tabs' sake, and again after each screen change (rate-limited).
    let warming = false;
    const warmTabData = async () => {
      if (cancelled || warming || !speedOn("warmTabs") || typeof router.preloadRoute !== "function") return;
      warming = true;
      try {
        await settled();
        const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        const leagueId = storedActiveLeagueId();
        for (const tab of tabsToWarm({ path: location.pathname, leagueId, net, done: warmedTabs, now: Date.now() })) {
          if (cancelled || document.visibilityState === "hidden") return;
          warmedTabs[`${leagueId}|${tab}`] = Date.now();
          try { await router.preloadRoute({ to: tab }); } catch { /* that tab just loads on tap, as before */ }
          await settled();
          await whenIdle();
        }
      } finally {
        warming = false;
      }
    };
    const stopNav = router.subscribe?.("onResolved", () => { void warmTabData(); });
    const start = window.setTimeout(() => void warmTabData().then(settled).then(whenIdle).then(run), 1_500);
    return () => {
      cancelled = true;
      stopNav?.();
      window.clearTimeout(start);
    };
  }, [router, qc]);

  return null;
}
