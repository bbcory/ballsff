import { useEffect } from "react";

import { pingScoreGame } from "./sports-scores.functions";
import type { SportKey } from "./sports-config";
import { LIVE_WATCH_MINUTES } from "./points";

/** The viewer whose ping refreshed the game keeps the 1 s pace. */
const LEAD_MS = 1_000;
/** Everyone else checks in less often: realtime already delivers the updates. */
const FOLLOW_MS = 4_000;

/**
 * While a live game page is open and visible, send a light heartbeat. The
 * server pulls the game (shared by every viewer) and new plays and scores
 * arrive through realtime. Only one viewer per game needs to drive the 1 s
 * pull; when the server says someone else already did, this page backs off,
 * so cost grows with watched games instead of with viewers.
 */
export function useLivePulse(sport: SportKey, gameId: string, competition: string, live: boolean) {
  useEffect(() => {
    if (!live) return;
    let stopped = false;
    let timer: number | undefined;
    const schedule = (ms: number) => {
      if (stopped) return;
      // A little jitter keeps many viewers from pinging in lockstep.
      timer = window.setTimeout(tick, ms + Math.floor(Math.random() * 250));
    };
    const tick = () => {
      if (stopped) return;
      if (document.visibilityState !== "visible") return schedule(FOLLOW_MS);
      pingScoreGame({ data: { sport, gameId, competition } })
        .then((res) => {
          if (res && "live" in res && res.live === false) return; // game over: stop pinging
          schedule(res && "pulled" in res && res.pulled ? LEAD_MS : FOLLOW_MS);
        })
        .catch(() => schedule(FOLLOW_MS));
    };
    schedule(0);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [sport, gameId, competition, live]);
}

/**
 * BB Points for following a live game: after LIVE_WATCH_MINUTES of the page
 * being visible while the game is live, ask the server once. The server
 * checks the game really is live and pays at most 3 games a day.
 */
export function useLiveWatchReward(sport: SportKey, gameId: string, competition: string, live: boolean, signedIn: boolean) {
  useEffect(() => {
    if (!live || !signedIn) return;
    const key = `bb-live-watch-${sport}-${gameId}`;
    try { if (sessionStorage.getItem(key)) return; } catch { /* fine */ }
    let seen = 0;
    let last = Date.now();
    let done = false;
    // Start the server's clock; the claim later is only paid once the server agrees the minutes have passed.
    void import("./points.functions").then(({ startLiveWatch }) => startLiveWatch({ data: { sport, gameId } })).catch(() => undefined);
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === "visible") seen += now - last;
      last = now;
      if (done || seen < LIVE_WATCH_MINUTES * 60_000) return;
      done = true;
      window.clearInterval(timer);
      try { sessionStorage.setItem(key, "1"); } catch { /* fine */ }
      void import("./points.functions").then(({ claimLiveWatch }) => claimLiveWatch({ data: { sport, gameId, competition } }))
        .then(async (r) => {
          if (!r?.amount) return;
          const { toast } = await import("sonner");
          toast.success(`+${r.amount} BB Points`, { description: "Followed a live game" });
        })
        .catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [sport, gameId, competition, live, signedIn]);
}
