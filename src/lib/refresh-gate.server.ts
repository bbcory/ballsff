/**
 * Viewer-driven refresh gate.
 *
 * Many phones watching one live game must not each hit the upstream feed.
 * Every refresh goes through here: concurrent callers share one in-flight
 * request, and a key refreshed within `minMs` is skipped outright. Upstream
 * load then scales with live games, not with viewers.
 */
const inflight = new Map<string, Promise<unknown>>();
const lastRun = new Map<string, number>();

export async function gated(key: string, minMs: number, fn: () => Promise<unknown>): Promise<void> {
  const running = inflight.get(key);
  if (running) {
    await running.catch(() => null);
    return;
  }
  const at = lastRun.get(key) ?? 0;
  if (Date.now() - at < minMs) return;
  lastRun.set(key, Date.now());
  if (lastRun.size > 2000) lastRun.clear();
  const p = fn().catch(() => null).finally(() => inflight.delete(key));
  inflight.set(key, p);
  await p;
}
