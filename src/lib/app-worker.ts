/**
 * The app worker (public/sw.js) keeps the app's code on the device so launches
 * don't re-download it, and also carries web push. There is one worker for the
 * whole site, so push setup and app start-up must register the exact same URL —
 * a different URL would replace the other's registration.
 */

/**
 * Master switch in code: false + Publish turns the device cache off for everyone, whatever the
 * admin switch says (push keeps working). Day to day it is controlled by the admin speed switch
 * "Speed: keep app code on the phone (app worker)" (speed-switches.ts, name appCache).
 *
 * History: switched off 2026-11-05 because the worker could hand a phone the page from an older
 * Publish and the app stopped loading. Reworked 2026-12-14: the worker no longer saves or serves
 * pages at all, only code files whose names change with every Publish (see public/sw.js and
 * tests/app-worker-sw.test.ts).
 */
export const APP_CACHE_ENABLED = true;

/** What the page tells the worker at launch. */
export function appCacheMessage(opts: { enabled: boolean; switchOn: boolean }): "on" | "off" {
  return opts.enabled && opts.switchOn ? "on" : "off";
}

/** One word for the admin speed readout. */
export function workerStatus(opts: { supported: boolean; controlled: boolean; caching: boolean }): "n/a" | "off" | "idle" | "on" {
  if (!opts.supported) return "n/a";
  if (!opts.controlled) return "off";
  return opts.caching ? "on" : "idle";
}

/** Ask the worker (if there is one) to drop the code it kept. Used before a "new build" reload. Never throws. */
export function purgeAppCache(): void {
  try { navigator.serviceWorker?.controller?.postMessage({ type: "purge" }); } catch { /* no worker here */ }
}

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
