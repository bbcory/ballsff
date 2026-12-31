import { purgeAppCache } from "./app-worker";
import { arcadeOn } from "./rebuild/arcade";

/**
 * After a Publish, an app that was already open still runs the old build. The
 * first time it opens a screen it hasn't loaded yet, it asks for that screen's
 * old file, which no longer exists, and the screen fails ("Importing a module
 * script failed"). Reloading picks up the new build. At most one automatic
 * reload a minute, so a real outage can't loop.
 */
const STALE = [/dynamically imported module/i, /Importing a module script failed/i, /ChunkLoadError/i, /Loading chunk [\w-]+ failed/i, /error loading dynamically imported/i];
const KEY = "bb-stale-build-reload";

export function isStaleBuildError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return STALE.some((re) => re.test(text));
}

/** Reload once to pick up the new build. Returns false if it already tried in the last minute. */
export function reloadForNewBuild(now = Date.now()): boolean {
  // (New look: with no signal a reload only leaves the app, and what is on the phone with it. The screen says it didn't open, and he stays.)
  if (arcadeOn() && typeof navigator !== "undefined" && navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (last && now - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(now));
  } catch { /* storage blocked: still reload once */ }
  // If the app worker kept code files, drop them first so the reload fetches everything fresh.
  purgeAppCache();
  window.location.reload();
  return true;
}
