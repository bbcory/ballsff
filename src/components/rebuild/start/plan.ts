/**
 * A game's start, the numbers (GAME-START.md): where each team stands before and after the phone is turned, how big they may be, how long each part takes.
 * Half of an upright phone is all but the same shape as half of one on its side. So each team keeps its half of the glass and turns on the spot; in the hand
 * it looks as if the two of them stay level while the phone goes round behind them.
 */
export type Way = 1 | -1;
/** Milliseconds. */
export const T = { in: 420, turn: 560, open: 500, fade: 200 } as const;
/** The first few times he is asked and shown; after that it only turns. */
export const LEARN = 3;
/** Nobody waits for him for ever: the first times it turns by itself after this. */
export const WAIT = 3200;
/** A game that never comes: the scene goes all the same, and what is under it says what is wrong. */
export const CAP = 25000;

export interface Room {
  w: number;
  h: number;
}
export interface Spot {
  /** Middle of it, in pixels of the glass. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}
/** What the words need of the side the game has on top and below (pixels): the head line, and the stake with the bar and the tip. */
export const WORDS = { top: 30, bottom: 74, upTop: 46, upBottom: 46 } as const;
/** Lying, there is room for a bigger helmet or ball: so many times its size, growing from its foot, over a name that stays. And how far above the middle all of it stands (pixels). */
export const BIG = 1.32;
export const FOOT = 0.94;
const UP = 6;

export const wideOf = (r: Room) => r.w >= r.h;

/** The square a team is drawn in: it has to fit its half both ways round, clear of the words. */
export function sizeOf(r: Room): number {
  const [short, long] = [Math.min(r.w, r.h), Math.max(r.w, r.h)];
  return Math.floor(Math.min(short - WORDS.top - WORDS.bottom, long / 2 - 28, 340));
}

/** Where a team stands. `first`: the upper one (sideways: the left one, or the right one when the phone is turned the other way). */
export function spotOf(r: Room, first: boolean, turned: boolean, way: Way): Spot {
  const up = UP;
  if (wideOf(r)) return { x: r.w * (first ? 0.25 : 0.75), y: r.h / 2 - up, turn: 0 };
  // (Sideways the words below need more than the one above: both teams a little toward the game's top, which is the glass's right side, or its left.)
  if (turned) return { x: r.w / 2 + up * way, y: r.h * (first ? 0.25 : 0.75), turn: 90 * way };
  const s = sizeOf(r), free = r.h / 2 - s, gap = Math.min(free / 2, 34);
  return { x: r.w / 2, y: first ? r.h / 2 - gap - s / 2 : r.h / 2 + gap + s / 2, turn: 0 };
}

/** Of the helmet or ball itself, `k` of the way round: its middle and half its width, as drawn (the picture has a rim of air). */
export function objectAt(r: Room, first: boolean, way: Way, k: number): { x: number; y: number; half: number } {
  const a = spotOf(r, first, false, way), b = spotOf(r, first, true, way), s = sizeOf(r), t = ((a.turn + (b.turn - a.turn) * k) * Math.PI) / 180, big = wideOf(r) ? BIG : 1 + (BIG - 1) * k;
  // (Upright its foot is about a quarter of the team's square under the middle.)
  const half = 0.33 * s * big, up = half - 0.245 * s;
  return { x: a.x + (b.x - a.x) * k + Math.sin(t) * up, y: a.y + (b.y - a.y) * k - Math.cos(t) * up, half };
}

/** The corners of what is drawn of a team, at `k` of the way round (0 upright, 1 sideways), blown up by `grow`. For the test: they never leave the glass. */
export function cornersAt(r: Room, first: boolean, way: Way, k: number, grow = 1): [number, number][] {
  const a = spotOf(r, first, false, way), b = spotOf(r, first, true, way), s = (sizeOf(r) / 2) * grow, t = ((a.turn + (b.turn - a.turn) * k) * Math.PI) / 180;
  const [x, y] = [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k];
  // (What is drawn is round-ish, a helmet over a name: an eight-cornered shape, not the bare square.)
  return Array.from({ length: 8 }, (_, i) => {
    const q = ((i + 0.5) * Math.PI) / 4 + t, d = s * 1.05;
    return [x + Math.cos(q) * d, y + Math.sin(q) * d];
  });
}

/** A school's letters in its badge: what stands there (a player without a team has only his name: its first three), and how big, in tenths of the team's square. Its frame leaves 4.9. */
export function lettersOf(ab: string): { text: string; size: number } {
  const text = ab.length > 7 ? ab.slice(0, 3) : ab;
  return { text, size: Math.round(Math.min(2.5, 4.6 / (Math.max(1, text.length) * 0.6)) * 100) / 100 };
}

const KEY = "bb.start.v1";
export function startsSeen(): number {
  try {
    return Number(window.localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}
export function sawStart() {
  try {
    window.localStorage.setItem(KEY, String(Math.min(99, startsSeen() + 1)));
  } catch {
    /* private mode */
  }
}
