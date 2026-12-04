import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { reloadForNewBuild } from "@/lib/stale-build";

/**
 * Coming back to the app after a while should feel like a fresh open:
 * loading screen, then the start chooser (or the pinned default) — not
 * whatever screen was left behind. Short app switches keep their place.
 */
const AWAY_KEY = "bb-last-hidden";
const SEEN_KEY = "bb-launch-seen";
const AWAY_MS = 15 * 60_000;
const SKIP = ["/login", "/start", "/draft", "/mock-room", "/dynasty-mock", "/mock-draft", "/prospects", "/privacy", "/terms", "/support", "/reset-password", "/auth", "/live", "/lab", "/explore", "/join", "/ask", "/admin/creator"];

/** Short trips away still refresh what's on screen, if it's older than its own freshness window. */
const REFRESH_AFTER_MS = 60_000;
const HIDDEN_AT_KEY = "bb-hidden-at";

function awayTooLong() {
  const at = Number(localStorage.getItem(AWAY_KEY) ?? 0);
  return at > 0 && Date.now() - at >= AWAY_MS;
}

export function LaunchReset() {
  const router = useRouter();
  const qc = useQueryClient();
  useEffect(() => {
    // Back after a long time: go to the start screen inside the app (no full reload — the
    // screen cache, code and sign-in stay warm), and refresh whatever is showing.
    const restart = () => {
      const path = window.location.pathname;
      if (SKIP.some((p) => path.startsWith(p))) return false;
      sessionStorage.removeItem("bb-entry-asked");
      void router.navigate({ to: "/", replace: true });
      void qc.refetchQueries({ type: "active", stale: true });
      return true;
    };
    // Cold start that restored an old screen.
    if (!sessionStorage.getItem(SEEN_KEY)) {
      sessionStorage.setItem(SEEN_KEY, "1");
      // A cold navigation may be an explicit shared link. Never consume it.
      localStorage.removeItem(AWAY_KEY);
    }
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        localStorage.setItem(AWAY_KEY, String(Date.now()));
        sessionStorage.setItem(HIDDEN_AT_KEY, String(Date.now()));
      } else if (awayTooLong()) {
        localStorage.removeItem(AWAY_KEY);
        restart();
      } else {
        localStorage.removeItem(AWAY_KEY);
        // A real return to the app (not a keyboard or native pop-up closing): refresh stale screens.
        const at = Number(sessionStorage.getItem(HIDDEN_AT_KEY) ?? 0);
        if (at && Date.now() - at >= REFRESH_AFTER_MS) void qc.refetchQueries({ type: "active", stale: true });
      }
    };
    // Vite reports a screen file that's gone after a Publish: reload once instead of failing the screen.
    const onPreloadError = (e: Event) => { if (reloadForNewBuild()) e.preventDefault(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onVis);
      window.removeEventListener("vite:preloadError", onPreloadError);
    };
  }, [router, qc]);
  return null;
}
