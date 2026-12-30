/**
 * Park · the Lot, somebody's first downs as the passer: the three things nobody tells him otherwise, and how often each is said.
 * (Read from the code, Dec 27: the play is picked and then the game waits for a tap on the field for ever; the field's own throw
 * tip never shows here; a sack says how far back and not why.) Kept on this phone only. Pure but for the store it is handed.
 */
type Store = Pick<Storage, "getItem" | "setItem">;

export type LotFirst = "snap" | "throw" | "sack";
/** How often each is said: until he has snapped twice, on his first three throws, after his first three sacks. */
export const LOT_FIRST: Readonly<Record<LotFirst, number>> = { snap: 2, throw: 3, sack: 3 };
export const LOT_SAYS = {
  snap: "Tap the field to snap",
  /** Under it, the first time the lights matter. */
  lights: "Two lights by the score. When both are out, somebody may come for you.",
  /** The field's own words (play-field.tsx), which never show here. */
  throw: "Right half: pull back and let go to throw. The left half moves you.",
  /** Two phones: a throw can still start anywhere on the grass. */
  throwAny: "Put a thumb down anywhere, pull back and let go to throw.",
  /** The same with a button for every man (throws.ts). */
  tap: "Tap a number to throw, hold it for a high ball. Green: he is open.",
  stick: "The stick moves you.",
} as const;
/** How long the throw tip stays, as the field's does. */
export const LOT_TIP_MS = 3200;

const KEY = "bb-lot-first";
function all(store: Store | null): Partial<Record<LotFirst, number>> {
  try {
    const got: unknown = JSON.parse(store?.getItem(KEY) ?? "null");
    return got && typeof got === "object" && !Array.isArray(got) ? (got as Partial<Record<LotFirst, number>>) : {};
  } catch {
    return {};
  }
}
const whole = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : 0);
/** How often it has happened on this phone. With no store to read (private mode) it counts as known: nothing is said for ever. */
export function lotFirstCount(store: Store | null, k: LotFirst): number {
  return store ? whole(all(store)[k]) : LOT_FIRST[k];
}
/** Is it still to be said? */
export const lotFirstNeeds = (store: Store | null, k: LotFirst): boolean => lotFirstCount(store, k) < LOT_FIRST[k];
/** It happened once more. */
export function lotFirstDid(store: Store | null, k: LotFirst): void {
  try {
    store?.setItem(KEY, JSON.stringify({ ...all(store), [k]: Math.min(99, whole(all(store)[k]) + 1) }));
  } catch {
    /* full or private: it is said again next time */
  }
}

/**
 * Why he was sacked, in one line. `dx`: where the man who got him was, across the field from the passer, in yards (the passer
 * faces the defense: less than him is his left). Close to straight on, no side is named.
 */
export function sackWhy(dx: number): string {
  const where = dx < -1.5 ? " on the left" : dx > 1.5 ? " on the right" : "";
  return `He came free${where}. Watch the lights.`;
}
