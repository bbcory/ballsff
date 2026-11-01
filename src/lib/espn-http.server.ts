/**
 * Shared request helper for the public sports feeds.
 *
 * The provider rejects browser-style user agents coming from data centres with
 * a 403, which is why team and player pages silently failed while the
 * scoreboard (which has a second mirror) kept working. Requests go out with a
 * plain tool agent first and fall back to the older agent only if that fails.
 */
const AGENTS = ["curl/8.5.0", "Mozilla/5.0 (compatible; BBFantasy/1.0)"];
import { englishSportsUrl } from "./sports-language";

export type EspnFetchInit = { timeoutMs?: number; accept?: string };

/** Fetch one URL, trying each request identity until one is accepted. */
export async function espnFetch(url: string, init: EspnFetchInit = {}): Promise<Response | null> {
  const { timeoutMs = 9_000, accept = "application/json" } = init;
  let lastError: unknown = null;
  for (const agent of AGENTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(englishSportsUrl(url), {
        signal: controller.signal,
        headers: { accept, "user-agent": agent, "accept-language": "en-US,en;q=0.9" },
      });
      if (res.ok) return res;
      lastError = new Error(`HTTP ${res.status}`);
      // Only an access refusal is worth a second identity.
      if (res.status !== 403 && res.status !== 401) break;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastError) {
    console.error("[espn] feed failed", url, lastError instanceof Error ? lastError.message : lastError);
  }
  return null;
}

/** Fetch one URL and parse it as JSON, or null when the feed is unavailable. */
export async function espnJson<T>(url: string, init: EspnFetchInit = {}): Promise<T | null> {
  const res = await espnFetch(url, init);
  if (!res) return null;
  try {
    return (await res.json()) as T;
  } catch (err) {
    console.error("[espn] bad JSON", url, err instanceof Error ? err.message : err);
    return null;
  }
}

/** Try several mirrors of the same resource in order. */
export async function espnJsonAny<T>(urls: string[], init: EspnFetchInit = {}): Promise<T | null> {
  for (const url of urls) {
    const json = await espnJson<T>(url, init);
    if (json) return json;
  }
  return null;
}
