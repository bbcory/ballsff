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
