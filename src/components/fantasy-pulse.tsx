import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { useAuth } from "@/lib/auth";
import { storedActiveLeagueId } from "@/lib/my-team-cache";
import { markNavigation } from "@/lib/perf-client";
import { pulsePingMs, warmGapMs } from "@/lib/fantasy-push";
import { speedOn } from "@/lib/speed-switches";
import { sectionOf } from "@/lib/nav-history";

/* While games are on: one ping every 8 s from a visible app (6 s on fantasy screens with the fastLive switch): fantasy-push.ts pulsePingMs. */
/** No games on: check back this often (picks up a kickoff). */
const IDLE_MS = 5 * 60_000;
const ERROR_MS = 60_000;

/**
 * Keep your current league's matchup and both teams' weeks loaded on the phone
 * (docs/fantasy-speed-plan.md, Phase 5), so opening "my matchup" from any
 * screen shows current numbers at once. They come from shared copies, so this
 * is cheap for the server.
 */
async function warmMyMatchup(qc: QueryClient, staleTime: number) {
  const leagueId = storedActiveLeagueId();
  if (!leagueId) return;
  const { myMatchupQuery, teamWeekQuery } = await import("@/lib/engine-queries");
  const mm = await qc.fetchQuery({ ...myMatchupQuery(leagueId), staleTime }).catch(() => null);
  const game = (mm as { game?: { home?: { id?: string }; away?: { id?: string } } | null; week?: number } | null)?.game;
  const week = (mm as { week?: number } | null)?.week;
  if (!game || !week) return;
  for (const id of [game.home?.id, game.away?.id]) {
    if (id) void qc.prefetchQuery({ ...teamWeekQuery(leagueId, id, week), staleTime });
  }
}

/**
 * Mounted once for the whole app. While signed in and the app is on screen,
 * pings the server so live fantasy points keep updating in storage for
 * everyone (fantasy-pulse.server.ts), and keeps your own matchup loaded.
 * Nothing on screen changes; fantasy screens just find fresh numbers waiting.
 */
/** Stamps each navigation for the phone stopwatch (perf-client.ts). */
export function PerfNavStamp() {
  const router = useRouter();
  useEffect(() => router.subscribe("onBeforeNavigate", () => markNavigation()), [router]);
  return null;
}

export function FantasyPulse() {
  const { ready, user } = useAuth();
  const qc = useQueryClient();
  const signedIn = ready && Boolean(user);
  useEffect(() => {
    if (!signedIn) return;
    let stopped = false;
    let first = true;
    let lastWarm = 0;
    let timer: number | undefined;
    const schedule = (ms: number) => {
      if (stopped) return;
      if (timer !== undefined) window.clearTimeout(timer);
      // A little jitter so many open apps don't ping in lockstep.
      timer = window.setTimeout(tick, ms + Math.floor(Math.random() * 1_000));
    };
    const tick = async () => {
      if (stopped || document.visibilityState !== "visible") return; // resumes on return
      try {
        const { pulseFantasy } = await import("@/lib/fantasy-pulse.functions");
        const res = await pulseFantasy();
        // The ping keeps live points updating for everyone and stays at full pace. Re-loading YOUR
        // matchup in the background is only kept warm on fantasy screens; on Scores, Cards, chat
        // and the rest it was three requests every 8 seconds for a screen you weren't on, so there
        // it runs every 90 seconds (the matchup screen's own load takes over the moment you open it).
        const gap = warmGapMs(sectionOf(window.location.pathname) === "fantasy");
        if (first || (res?.active && Date.now() - lastWarm >= gap)) {
          lastWarm = Date.now();
          void warmMyMatchup(qc, first ? 5_000 : gap - 1_000).catch(() => null);
        }
        first = false;
        schedule(res?.active ? pulsePingMs(speedOn("fastLive"), sectionOf(window.location.pathname) === "fantasy") : IDLE_MS);
      } catch {
        schedule(ERROR_MS);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") schedule(0);
      else if (timer !== undefined) window.clearTimeout(timer);
    };
    document.addEventListener("visibilitychange", onVisibility);
    schedule(1_500);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [signedIn, qc]);
  return null;
}
