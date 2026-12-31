import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * The native wrapper can keep an old copy of the app open for days, so new
 * features (like the Creator icon) never appear. When the app comes back to the
 * foreground after at least a minute away, compare the loaded script bundle to
 * the live site and reload once if a newer version was published. Skipped on draft rooms so picks are never interrupted.
 */
const CHECK_EVERY_MS = 5 * 60_000;

function bundleIds(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLScriptElement>("script[src*='/assets/']")).map((s) => new URL(s.src, location.origin).pathname);
}

/** Only check after the app was really in the background, not a pop-up or keyboard blip. */
const AWAY_BEFORE_CHECK_MS = 60_000;

/** Never reload under someone mid-action: typing, or with a sheet/dialog open. */
function busyOnScreen() {
  const el = document.activeElement;
  if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable)) return true;
  // (And never under a game: the new look marks its game screen.)
  return Boolean(document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [aria-modal="true"], [data-game-screen]'));
}

export function StaleAppReload() {
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const loaded = bundleIds(document);
    if (!loaded.length) return;
    let last = Date.now();
    let hiddenAt = 0;
    let busy = false;
    async function check() {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (busy || away < AWAY_BEFORE_CHECK_MS || Date.now() - last < CHECK_EVERY_MS) return;
      // The league draft room keeps everything on the server, so it may reload to a new
      // version (people stuck on an old build mid-draft saw a different room). Mocks don't.
      if (/\/mock|\/dynasty-mock/.test(location.pathname) || busyOnScreen()) return;
      busy = true;
      last = Date.now();
      try {
        const res = await fetch("/", { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) return;
        const doc = new DOMParser().parseFromString(await res.text(), "text/html");
        const live = bundleIds(doc);
        if (live.length && !live.some((id) => loaded.includes(id)) && !busyOnScreen()) {
          // Coming back to the foreground also renews the login in the background.
          // Reloading in the middle of that renewal throws away the new login, and
          // the server then rejects the old one and signs the person out. getSession
          // waits for any renewal in flight to finish and be saved before we reload.
          try { await Promise.race([supabase.auth.getSession(), new Promise((r) => setTimeout(r, 8000))]); } catch { /* reload anyway */ }
          location.reload();
        }
      } catch { /* Offline: keep the current copy. */ } finally { busy = false; }
    }
    // Visibility only: window "focus" also fires when a native pop-up or the keyboard closes,
    // which reloaded the app mid-purchase or mid-search.
    document.addEventListener("visibilitychange", check);
    return () => { document.removeEventListener("visibilitychange", check); };
  }, []);
  return null;
}
