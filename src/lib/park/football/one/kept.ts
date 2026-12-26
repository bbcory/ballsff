/** ONE ON ONE's best score, kept on the phone. A phone that keeps nothing: the best is this visit's. */
const KEY = "bb.park.one.best", COVER = "bb.park.one.cover";
/** The two sides of it each have a best of their own. */
const keyOf = (cover: boolean) => (cover ? COVER : KEY);
type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
/** Whatever is kept there read as a score: a whole number from 0 up, anything else 0. */
export const readBest = (raw: unknown): number => {
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
export function bestOne(s: Store | null = store(), cover = false): number {
  try {
    return readBest(s?.getItem(keyOf(cover)));
  } catch {
    return 0;
  }
}
/** Keeps it if it is more than what is kept. Gives back the best there is now. */
export function keepOne(score: number, s: Store | null = store(), cover = false): number {
  const was = bestOne(s, cover), now = Math.max(was, readBest(score));
  try {
    if (now > was) s?.setItem(keyOf(cover), String(now));
  } catch {
    // (Nothing kept: the best is this visit's.)
  }
  return now;
}
