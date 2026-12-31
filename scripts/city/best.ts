/**
 * City · the best anybody has done at the games in the street: makes in a row at the basket, catches in a row with the kid, and the longest line on the
 * skateboard (hops, flips and edges strung together). Kept on this phone only: a new phone starts at none. They pay nothing and better nobody.
 */
import { phone } from "@/lib/park/kept";

export type Game = "basket" | "catch" | "board";
const KEY = "bb.city.best";
type Kept = Partial<Record<Game, number>>;

const all = (store = phone()): Kept => {
  try {
    const k = JSON.parse(store?.getItem(KEY) ?? "null") as unknown;
    return k && typeof k === "object" ? (k as Kept) : {};
  } catch {
    return {};
  }
};

export function best(game: Game, store = phone()): number {
  const n = all(store)[game];
  return typeof n === "number" && n > 0 ? Math.floor(n) : 0;
}

/** True: more than ever before, and it is kept. (A phone that keeps nothing never breaks the game.) */
export function beat(game: Game, n: number, store = phone()): boolean {
  if (!(n > best(game, store))) return false;
  try {
    store?.setItem(KEY, JSON.stringify({ ...all(store), [game]: n }));
  } catch {
    return false;
  }
  return true;
}
