/**
 * City · coming in: he faces the way to the games, and on the first two visits the camera has a slow look that way before he walks (about three
 * seconds; a tap ends it). Coral Street has shops only: the games are up it, past the arch with the two boards.
 */
import { between } from "./street-tale";

type Shot = { from: [number, number, number]; to: [number, number, number]; deg: number };
/** The arch's boards (ends.ts): where one looks from Coral Street to find the games. */
export const GAMES_FROM_CORAL: [number, number] = [0, 32.6];
export const headingTo = (x: number, z: number, [tx, tz]: [number, number]): number => Math.atan2(tx - x, tz - z);

const KEY = "bb-city-looks", TIMES = 2;
/** Whether this visit gets the look, counted as it is given. */
export function takesALook(store: Pick<Storage, "getItem" | "setItem"> | null): boolean {
  try {
    const n = Number(store?.getItem(KEY) ?? 0);
    if (!store || n >= TIMES) return false;
    store.setItem(KEY, String(n + 1));
    return true;
  } catch {
    return false;
  }
}

/** Out to the first board, across to the other, and back behind him: seconds. */
const OUT = 1.1, ACROSS = 1.1, BACK = 1;
export const LOOK_SECONDS = OUT + ACROSS + BACK;
const FOOTBALL: Shot = { from: [-1.5, 11, 17], to: [-4.7, 10, 32.6], deg: 40 };
const HOOPS: Shot = { from: [1.5, 11, 17], to: [4.7, 10, 32.6], deg: 40 };
/** The camera `t` seconds into the look, `behind` being where it would be behind him. Null: it is over. */
export function arriveLook(t: number, behind: Shot): Shot | null {
  const turn = (a: Shot, b: Shot, k: number) => between(a, b, k * k * (3 - 2 * k)) as Shot;
  if (t >= LOOK_SECONDS) return null;
  if (t < OUT) return turn(behind, FOOTBALL, t / OUT);
  if (t < OUT + ACROSS) return turn(FOOTBALL, HOOPS, (t - OUT) / ACROSS);
  return turn(HOOPS, behind, (t - OUT - ACROSS) / BACK);
}
