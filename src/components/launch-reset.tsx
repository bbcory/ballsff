import { useEffect } from "react";

/**
 * Coming back to the app after a while should feel like a fresh open:
 * loading screen, then the start chooser (or the pinned default) — not
 * whatever screen was left behind. Short app switches keep their place.
 */
const AWAY_KEY = "bb-last-hidden";
const SEEN_KEY = "bb-launch-seen";
const AWAY_MS = 15 * 60_000;
const SKIP = ["/login", "/start", "/draft", "/privacy", "/terms", "/support", "/reset-password", "/auth", "/live", "/lab", "/explore", "/join", "/ask", "/admin/creator"];

function restart() {
  const path = window.location.pathname;
  if (SKIP.some((p) => path.startsWith(p))) return false;
  sessionStorage.removeItem("bb-entry-asked");
  window.location.replace("/");
  return true;
}

function awayTooLong() {
  const at = Number(localStorage.getItem(AWAY_KEY) ?? 0);
  return at > 0 && Date.now() - at >= AWAY_MS;
}

export function LaunchReset() {
  useEffect(() => {
    // Cold start that restored an old screen.
    if (!sessionStorage.getItem(SEEN_KEY)) {
      sessionStorage.setItem(SEEN_KEY, "1");
      // A cold navigation may be an explicit shared link. Never consume it.
      localStorage.removeItem(AWAY_KEY);
    }
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        localStorage.setItem(AWAY_KEY, String(Date.now()));
      } else if (awayTooLong()) {
        localStorage.removeItem(AWAY_KEY);
        restart();
      } else {
        localStorage.removeItem(AWAY_KEY);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onVis);
    };
  }, []);
  return null;
}
