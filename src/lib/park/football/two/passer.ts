/** TWO ON TWO: which of the four quarterbacks throws for him. His choice, kept on this phone. */
import { PASSERS, type PasserId } from "@/lib/park/football/lot-looks";
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "bb.park.two.qb";
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
/** Null: he has never chosen. */
export function keptPasser(s: Store | null = store()): PasserId | null {
  try {
    const v = s?.getItem(KEY);
    return PASSERS.find((p) => p.id === v)?.id ?? null;
  } catch {
    return null;
  }
}
export function keepPasser(id: PasserId, s: Store | null = store()) {
  try {
    s?.setItem(KEY, id);
  } catch {
    // (Nothing kept: this visit's only.)
  }
}
/** He chose to throw it himself (the fifth face). Kept beside the four, so the one he had before is still there when he hands it back. */
const ME = "bb.park.two.me";
export function keptMe(s: Store | null = store()): boolean {
  try {
    return s?.getItem(ME) === "1";
  } catch {
    return false;
  }
}
export function keepMe(on: boolean, s: Store | null = store()) {
  try {
    s?.setItem(ME, on ? "1" : "0");
  } catch {
    // (Nothing kept: this visit's only.)
  }
}
