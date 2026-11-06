/**
 * The app worker (public/sw.js) keeps the app's code on the device so launches
 * don't re-download it, and also carries web push. There is one worker for the
 * whole site, so push setup and app start-up must register the exact same URL —
 * a different URL would replace the other's registration.
 */

/** Flip to false and Publish to switch the device cache off everywhere (push keeps working). */
// Off since 2026-11-05: the device cache could serve a page from an older Publish
// and the app stopped loading. public/sw.js is in pass-through mode too.
export const APP_CACHE_ENABLED = false;

export type FirebaseWorkerConfig = Record<string, string | undefined>;

/** Worker URL, with the Firebase config in the query when push is configured. */
export function appWorkerUrl(config: FirebaseWorkerConfig): string {
  const entries = Object.entries(config).filter((e): e is [string, string] => Boolean(e[1]));
  if (!entries.some(([k]) => k === "apiKey") || !entries.some(([k]) => k === "projectId")) return "/sw.js";
  return `/sw.js?${new URLSearchParams(entries).toString()}`;
}

/** Register only on the real site: not in dev, previews in an editor frame, or local hosts. */
export function shouldRegisterAppWorker(opts: { dev: boolean; inFrame: boolean; hostname: string; supported: boolean }): boolean {
  if (opts.dev || opts.inFrame || !opts.supported) return false;
  const host = opts.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost")) return false;
  if (host.includes("lovableproject.com") || host.startsWith("id-preview--") || host.startsWith("preview--")) return false;
  return true;
}

/** Code files the page already loaded — handed to the worker to keep for next launch. */
export function loadedAssetUrls(entries: Array<{ name: string }>, origin: string): string[] {
  const out = new Set<string>();
  for (const e of entries) {
    try {
      const url = new URL(e.name, origin);
      if (url.origin === origin && url.pathname.startsWith("/assets/")) out.add(url.origin + url.pathname);
    } catch {
      /* ignore */
    }
  }
  return [...out];
}
