import { useEffect } from "react";

/**
 * The native wrapper can keep an old copy of the app open for days, so new
 * features (like the Creator icon) never appear. When the app comes back to the
 * foreground, compare the loaded script bundle to the live site and reload once
 * if a newer version was published. Skipped on draft rooms so picks are never interrupted.
 */
const CHECK_EVERY_MS = 5 * 60_000;

function bundleIds(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLScriptElement>("script[src*='/assets/']")).map((s) => new URL(s.src, location.origin).pathname);
}

export function StaleAppReload() {
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const loaded = bundleIds(document);
    if (!loaded.length) return;
    let last = Date.now();
    let busy = false;
    async function check() {
      if (busy || document.visibilityState !== "visible" || Date.now() - last < CHECK_EVERY_MS) return;
      if (/\/draft|\/mock/.test(location.pathname)) return;
      busy = true;
      last = Date.now();
      try {
        const res = await fetch("/", { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) return;
        const doc = new DOMParser().parseFromString(await res.text(), "text/html");
        const live = bundleIds(doc);
        if (live.length && !live.some((id) => loaded.includes(id))) location.reload();
      } catch { /* Offline: keep the current copy. */ } finally { busy = false; }
    }
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => { document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, []);
  return null;
}
