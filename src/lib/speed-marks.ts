/**
 * Timing hooks any screen can call (speed pass, Phase 7). Tiny and import-free on purpose: this
 * is imported by the save paths, so it must add nothing to them.
 *
 * timeSave("Lineup save", promise) measures tap → confirmed by the server and hands the result to
 * the admin speed readout. It returns the same promise, so it can wrap a call in place. When the
 * readout is off (everyone but the site admin) it does nothing at all.
 */
export const SAVE_TIMED_EVENT = "bb:save-timed";
const READOUT_KEY = "bb-speed-readout";

export interface SaveTimed { label: string; ms: number; ok: boolean }

function watching(): boolean {
  try { return typeof window !== "undefined" && window.localStorage.getItem(READOUT_KEY) === "1"; } catch { return false; }
}

export function timeSave<T>(label: string, work: Promise<T>): Promise<T> {
  if (!watching()) return work;
  const t0 = performance.now();
  const done = (ok: boolean) => {
    try { window.dispatchEvent(new CustomEvent<SaveTimed>(SAVE_TIMED_EVENT, { detail: { label, ms: Math.round(performance.now() - t0), ok } })); } catch { /* ignore */ }
  };
  work.then(() => done(true), () => done(false));
  return work;
}

/**
 * Live delay (speed pass, Phase 9): how far behind the source a live update was when it reached
 * the screen. `sourceMs` = now minus the time the source says it happened (a play's own clock
 * time, a score row's update time, the moment the server said fresh fantasy numbers were ready).
 * `deliveryMs`, when known, is the part that was ours: from landing in our database to the screen.
 * Does nothing unless the admin readout is on.
 */
export const LIVE_LAG_EVENT = "bb:live-lag";
export type LiveLagKind = "play" | "score" | "fantasy";
export interface LiveLag { kind: LiveLagKind; sourceMs: number | null; deliveryMs: number | null }

export function noteLiveLag(kind: LiveLagKind, sourceAt: string | number | null | undefined, landedAt?: string | number | null): void {
  if (!watching()) return;
  const now = Date.now();
  const ms = (v: string | number | null | undefined) => {
    const t = typeof v === "number" ? v : v ? Date.parse(v) : NaN;
    const d = now - t;
    // A clock that disagrees with the phone's by more than a few seconds would make nonsense numbers.
    return Number.isFinite(d) && d > -2_000 && d < 10 * 60_000 ? Math.max(0, Math.round(d)) : null;
  };
  const detail: LiveLag = { kind, sourceMs: ms(sourceAt), deliveryMs: ms(landedAt) };
  if (detail.sourceMs === null && detail.deliveryMs === null) return;
  try { window.dispatchEvent(new CustomEvent<LiveLag>(LIVE_LAG_EVENT, { detail })); } catch { /* ignore */ }
}
