import { useEffect } from "react";

import { useAuth } from "@/lib/auth";

/** While NFL games are on: one ping this often from a visible app. */
const LIVE_MS = 8_000;
/** No games on: check back this often (picks up a kickoff). */
const IDLE_MS = 5 * 60_000;
const ERROR_MS = 60_000;

/**
 * Mounted once for the whole app. While signed in and the app is on screen,
 * pings the server so live fantasy points keep updating in storage for
 * everyone (fantasy-pulse.server.ts). Nothing on screen changes; it only
 * means fantasy screens find fresh numbers waiting when they open.
 */
export function FantasyPulse() {
  const { ready, user } = useAuth();
  const signedIn = ready && Boolean(user);
  useEffect(() => {
    if (!signedIn) return;
    let stopped = false;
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
        schedule(res?.active ? LIVE_MS : IDLE_MS);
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
  }, [signedIn]);
  return null;
}
