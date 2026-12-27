/** TWO ON TWO: touchdowns in a row, now and at best, and whether his first drive is behind him. On this phone only. (As the Cage keeps its row; a drive he walks out of counts for nothing.) */
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "bb.park.two";
export interface TwoKept {
  row: number;
  best: number;
  /** He has played a drive to its end. */
  played: boolean;
}
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
const whole = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 1e5 ? v : 0);
export function keptTwo(s: Store | null = store()): TwoKept {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<TwoKept> | null;
    const row = whole(v?.row);
    return { row, best: Math.max(row, whole(v?.best)), played: v?.played === true };
  } catch {
    return { row: 0, best: 0, played: false };
  }
}
/** A drive is over. Gives back what is kept now. */
export function countTwo(touchdown: boolean, s: Store | null = store()): TwoKept {
  const was = keptTwo(s), row = touchdown ? was.row + 1 : 0, now = { row, best: Math.max(was.best, row), played: true };
  try {
    s?.setItem(KEY, JSON.stringify(now));
  } catch {
    // (Nothing kept: this visit's only.)
  }
  return now;
}
