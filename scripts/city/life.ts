/**
 * City · the small stories of Coral Street, as numbers: where the man with the hand truck is at a moment, how much of the chalk picture is there, and what
 * of it all is heard. Each has a beginning and an end, and then a while nothing. Pure: time goes in. Feet and seconds; the sea toward -z.
 */
import type { Life } from "./corner-sound";

/** He comes round the corner of Gull Lane and up along the kerb to the side of Lou's stand. (Mrs. Pell and her dog have the road beside him.) */
export const ROUTE: readonly (readonly [number, number])[] = [[44, -71], [11.2, -71], [11.2, -9.6]];
/** Where he sets them down: on the pavement, at the back of the stand. */
export const DROP = { x: 13.1, y: 0.5, z: -8.2 } as const;
export const DELIVERY = { every: 84, first: 6, pace: 5.2, down: 4.5 } as const;
/** The pavements are half a foot up. */
const up = (x: number, z: number) => (x > 26 && z < -66 && z > -74 ? 0.5 : 0);
const LONG = ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - ROUTE[i]![0], p[1] - ROUTE[i]![1]));
const ALL = LONG.reduce((a, b) => a + b, 0);

export interface Porter {
  x: number;
  y: number;
  z: number;
  /** The way he looks (0 = toward +z). */
  turn: number;
  /** How far he has come (feet), for his steps, and how big they are (0 to 1). */
  gone: number;
  how: number;
  /** How far the truck is tipped back toward him (0 = it stands). */
  tip: number;
  /** The crates: on the truck, on the pavement. */
  on: boolean;
  set: boolean;
}
/** `d` feet along the way. */
function along(d: number): [number, number] {
  let left = Math.max(0, Math.min(ALL, d));
  for (let i = 0; i < LONG.length; i++) {
    const [a, b] = [ROUTE[i]!, ROUTE[i + 1]!];
    if (left <= LONG[i]! || i === LONG.length - 1) {
      const k = left / LONG[i]!;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    left -= LONG[i]!;
  }
  return [0, 0];
}
/** Which way it goes there: round a corner over a few feet, not on the spot. */
function heading(d: number): number {
  const [a, b] = [along(Math.max(0, Math.min(ALL - 0.5, d - 2.5))), along(Math.max(0.5, Math.min(ALL, d + 2.5)))];
  return Math.atan2(b[0] - a[0], b[1] - a[1]);
}
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** Where he is, or null while he is somewhere else. */
export function porterAt(t: number): Porter | null {
  const { every, first, pace, down } = DELIVERY, s = mod(t - first, every), there = ALL / pace, back = there + down;
  if (t < first || s > back + there) return null;
  const goes = s < there, stands = !goes && s < back, d = goes ? s * pace : stands ? ALL : ALL - (s - back) * pace;
  const [x, z] = along(d), h = heading(d);
  // (And at the end he turns about while he stands.)
  const turn = goes ? h : stands ? h + Math.PI * Math.max(0, Math.min(1, (s - back + 1.1) / 1)) : h + Math.PI;
  const still = Math.min(1, Math.abs(goes ? there - s : stands ? 0 : s - back) / 0.35);
  // (Tipped to roll, stood up to unload.)
  const tip = stands ? Math.max(0, 1 - (s - there) / 0.5, (s - back + 0.5) / 0.5) : 1;
  return { x, y: up(x, z), z, turn, gone: goes ? d : ALL + (s - back) * pace, how: still, tip: Math.min(1, tip), on: s < there + 1.6, set: s >= there + 1.6 };
}

/** The chalk picture: `drawn` of it is there (0 to 1), and how strong it still is. They draw, sit back and look, and it is walked away. */
export const CHALK = { every: 120, draws: 80, stays: 30 } as const;
export function chalkAt(t: number): { drawn: number; strong: number } {
  // (There is some of it from the start: nobody waits for a minute to see what it is.)
  const s = mod(t + 34, CHALK.every);
  return { drawn: Math.min(1, s / CHALK.draws), strong: s < CHALK.draws + CHALK.stays ? 1 : Math.max(0, 1 - (s - CHALK.draws - CHALK.stays) / (CHALK.every - CHALK.draws - CHALK.stays)) };
}
/** Where they sit and where it is on the road. */
export const PICTURE = { x: 5.6, z: 8.2, size: 7.4 } as const;
/** The lid in the road that steams after dark. */
export const LID = { x: -2.6, z: -17 } as const;

/** What of it is heard between two moments, from where (−1 left to 1 right) and how far off (0 to 1). */
export function heard(from: number, to: number, night: boolean): { what: Life; pan: number; far: number }[] {
  const out: { what: Life; pan: number; far: number }[] = [];
  const beat = (every: number, at: number) => Math.floor((to - at) / every) > Math.floor((from - at) / every);
  const say = (what: Life, x: number, z: number) => out.push({ what, pan: Math.max(-1, Math.min(1, x / 26)), far: Math.max(0, Math.min(1, (30 - z) / 230)) });
  if (night) {
    if (beat(11, 3)) say("steam", LID.x, LID.z);
  } else {
    const [a, b] = [porterAt(from), porterAt(to)];
    // (The wheels go on for as long as they turn; each of the three crates is set down.)
    if (b && b.how > 0.5 && beat(2.6, 0)) say("truck", b.x, b.z);
    const s = mod(to - DELIVERY.first, DELIVERY.every) - ALL / DELIVERY.pace;
    if (a && b) for (const k of [0.6, 1.1, 1.6]) if (s >= k && s - (to - from) < k) say("box", DROP.x, DROP.z);
    const c = chalkAt(to);
    if (c.drawn < 1 && beat(3.4, 1.2)) say("chalk", PICTURE.x, PICTURE.z);
    if (beat(37, 15)) say("dog", 9.4, -22);
  }
  if (beat(night ? 21 : 29, 9)) say("busker", -15, -60.7);
  return out;
}
