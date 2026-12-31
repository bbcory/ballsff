import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useActiveLeague } from "@/lib/active-league";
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
      // (New look: a long call never throws him out of the game he is in; only that look marks its game screen.)
      if (document.querySelector("[data-game-screen]")) return false;
      sessionStorage.removeItem("bb-entry-asked");
      void router.navigate({ to: "/", replace: true });
      void qc.refetchQueries({ type: "active", stale: true });
      return true;
    };
    // This runs once per full page load. A full load is always somebody opening a specific screen:
    // a cold start, a shared link, or a tapped notification (the native app loads the notification's
    // screen as a fresh page). Never follow it with the "been away, back to the start screen" reset.
    // Before Dec 7, 2026 only the very first load of a session was protected, so a notification
    // tapped after 15 minutes away loaded its screen and was then sent straight to the start screen.
    sessionStorage.setItem(SEEN_KEY, "1");
    localStorage.removeItem(AWAY_KEY);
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

const LEAGUE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * A link that names its league (`?pl=<league id>`, added to notification links by
 * lib/notify-burst inLeague): switch to that league if the person is in it, then drop the
 * marker from the address. So a tap on "League record in jeopardy" opens that league's screen,
 * not the same screen in whichever league was open last. This covers push taps (a fresh page load); taps inside the app
 * switch league themselves through notification-style splitPath.
 */
/** Read as soon as the code loads, before the router can tidy the address. */
const OPENED_WITH = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("pl");

export function LinkLeague() {
  const router = useRouter();
  const { activeLeagueId, leagues, switchLeague } = useActiveLeague();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !OPENED_WITH || !LEAGUE_ID.test(OPENED_WITH)) return;
    // Wait for the person's leagues; signed out, nothing happens.
    if (!leagues.length) return;
    done.current = true;
    if (OPENED_WITH !== activeLeagueId && leagues.some((l) => l.id === OPENED_WITH)) switchLeague(OPENED_WITH);
    if (new URLSearchParams(window.location.search).has("pl")) {
      void router.navigate({ to: ".", search: ((prev: Record<string, unknown>) => { const { pl: _drop, ...rest } = prev; return rest; }) as never, replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leagues.length, activeLeagueId]);
  return null;
}
