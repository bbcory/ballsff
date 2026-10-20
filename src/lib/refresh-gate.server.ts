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

/**
 * Hot games: live games someone is watching right now. A game stays hot for
 * WATCH_MS after its last heartbeat, and at most MAX_HOT games get the
 * near-constant refresh at once (most-watched first); the rest fall back to
 * the normal pace.
 */
const WATCH_MS = 20_000;
export const MAX_HOT = 30;
const watch = new Map<string, { last: number; beats: number }>();

export function heartbeat(gameKey: string, now = Date.now()) {
  const w = watch.get(gameKey);
  watch.set(gameKey, { last: now, beats: (w && now - w.last < WATCH_MS ? w.beats : 0) + 1 });
  for (const [k, v] of watch) if (now - v.last > WATCH_MS) watch.delete(k);
}

/** True when this game is among the MAX_HOT most-watched live games. */
export function isHot(gameKey: string, now = Date.now(), max = MAX_HOT): boolean {
  const me = watch.get(gameKey);
  if (!me || now - me.last > WATCH_MS) return false;
  let ahead = 0;
  for (const [k, v] of watch) {
    if (k === gameKey || now - v.last > WATCH_MS) continue;
    if (v.beats > me.beats || (v.beats === me.beats && k < gameKey)) ahead += 1;
    if (ahead >= max) return false;
  }
  return true;
}
