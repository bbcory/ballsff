/** TWO ON TWO, he covers: stops in a row, kept on this phone. And the one switch: off, there is no door to it; turning it on is this one line, once Cory is to play it. */
export const YOU_COVER = { on: false };
/** (Pages on this PC can look at it early with ?cover=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("cover=1");
export const youCoverOn = (): boolean => YOU_COVER.on || early();

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "bb.park.two.cover";
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
const whole = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 1e5 ? v : 0);
export function keptStops(s: Store | null = store()): { row: number; best: number } {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? "null") as { row?: unknown; best?: unknown } | null, row = whole(v?.row);
    return { row, best: Math.max(row, whole(v?.best)) };
  } catch {
    return { row: 0, best: 0 };
  }
}
/** A drive of theirs is over: kept out, or not. */
export function countStop(kept: boolean, s: Store | null = store()): { row: number; best: number } {
  const was = keptStops(s), row = kept ? was.row + 1 : 0, now = { row, best: Math.max(was.best, row) };
  try {
    s?.setItem(KEY, JSON.stringify(now));
  } catch {
    // (Nothing kept: this visit's only.)
  }
  return now;
}
