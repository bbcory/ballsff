/**
 * Arcade football: the rules and every number of `PlayOptions.arcade` (docs/arcade-gameplay-football.md says how each
 * thing is played). Pure. The down itself lives in sim.ts, which only reads this file when the option is on.
 */
import type { PlayResult } from "./sim";

/** What a down starts with: how full each side's meter is (0 to 1), and whether that side is already on fire. */
export interface ArcadeStart {
  o: number;
  d: number;
  fireO?: boolean | undefined;
  fireD?: boolean | undefined;
  /** Online: seconds the down holds still at contact and as a ball lands, so the far player's press can arrive (graceFor), and which side he is on. */
  grace?: number | undefined;
  far?: "o" | "d" | undefined;
  /** Online: how late the host's own picture runs (seconds, SHARE). His presses get at least that long too. */
  near?: number | undefined;
}

/** How a tackler is coming: diving at the legs, squared up in front, or from the side (or behind). */
export type How = "low" | "square" | "side" | "wrap";
export type Move = "juke" | "spin" | "power" | "hurdle";
/** What a move is worth against each: 2 = the answer, 1 = helps, 0 = the wrong thing. (`wrap` is a person's own WRAP.) */
export const BEATS: Record<Move, Record<How, 0 | 1 | 2>> = {
  juke: { low: 1, square: 2, side: 0, wrap: 0 },
  spin: { low: 1, square: 1, side: 1, wrap: 1 },
  power: { low: 0, square: 1, side: 2, wrap: 2 },
  hurdle: { low: 2, square: 0, side: 0, wrap: 0 },
};
/** The answer to each, and the shape both the man and the button carry. */
export const SHAPE: Record<Exclude<How, "wrap">, { mark: string; word: string; move: Move }> = {
  low: { mark: "▲", word: "LOW", move: "hurdle" },
  square: { mark: "■", word: "SQUARE", move: "juke" },
  side: { mark: "●", word: "SIDE", move: "power" },
};

export const ARC = {
  /** Seconds before contact that a tackler shows how he is coming. */
  tell: 0.62,
  /** A press this close to contact is perfect; up to `active` seconds is good, after that he is running again. */
  perfect: 0.2,
  active: { juke: 0.36, spin: 0.42, power: 0.42, hurdle: 0.42 } as Record<Move, number>,
  /** What comes off the tackle: the right move timed and early, a helping move timed and early; and what the wrong one adds. */
  right: [0.42, 0.62] as const,
  help: [0.1, 0.22] as const,
  wrong: 0.05,
  /** Per rating point of the runner's move over the tackler. */
  edge: 0.007,
  /** Each move just made takes this share off the next one, the same move again this much more; and how fast it comes back a second. */
  tired: 0.4,
  again: 0.55,
  rest: 0.42,
  /** A move pressed this long before he has come down with a catch is kept for when he has. */
  early: 0.22,
  /** A tired move is worse than none: this much is added to the tackle as its worth goes to nothing; and what tired legs cost in speed. */
  spent: 0.2,
  legs: 0.035,
  /** Changing your mind: a different move this soon after the last is allowed once. */
  change: 0.12,
  /** Seconds before another move. */
  wait: 0.5,
  /** A tackle in the arcade game before anybody presses anything, against today's. */
  base: 0.03,
  /**
   * A play they have seen again and again (sim.keyed, 1 to 3): today they only sit on its first read. In the arcade game they
   * know all of it. Per step of keyed: what every other route loses at its break, how much sooner everybody breaks on the ball,
   * how much closer a zone matches, how many yards deeper the safeties play, and what a contested ball loses, over 18 yards and under.
   */
  known: { route: 0.75, react: 0.18, zone: 0.15, deep: 1.6, ball: 0.07, short: 0.075, pick: 0.03 },
  /** What a person's defender gives up on a tackle he never pressed for. */
  arm: 0.07,
  /** Turned over a man who was standing up: the ball comes loose this often. */
  flip: 0.06,
  /** A person's HIT: how far away it can start, and when it is timed (seconds to contact). */
  hitPerfect: 0.24,
  /** HIT: seconds he loads up before he leaves his feet. The runner sees it, and WRAP calls it off. */
  load: 0.2,
  /** WRAP: seconds he is squared up, and how much slower he is while he is. */
  wrap: 0.55,
  wrapSlow: 0.72,
  /** DODGE: seconds it lasts, and how close a free rusher has to be for the button to show (seconds away). */
  dodge: 0.34,
  dodgeSee: 0.62,
  /** After a clean one, how long the other rushers keep going to where he was. */
  fooled: 0.5,
} as const;

/** What the host has measured of the far phone's presses: how far behind they are (seconds there and back), and how much that varies. */
export interface Lag {
  avg: number;
  dev: number;
}
export const newLag = (): Lag => ({ avg: 0.15, dev: 0 });
export function hearLag(l: Lag, sample: number): Lag {
  if (!Number.isFinite(sample)) return l;
  return { avg: l.avg + (sample - l.avg) * 0.3, dev: l.dev + (Math.abs(sample - l.avg) - l.dev) * 0.2 };
}
/**
 * The hold a line needs: its delay there and back (seconds) and room for how uneven it is, never more than half a second. That long
 * only as a ball lands, where it ends as soon as his press is in; a contact holds HIT_MAX at most.
 */
export const GRACE_MAX = 0.5;
export const HIT_MAX = 0.34;
/** A landing ball waits this much longer than the line usually needs: it costs nothing when his press is already in. */
export const BALL_MORE = 0.09;
export const graceFor = (roundTrip: number, uneven = 0) => Math.max(0.05, Math.min(GRACE_MAX, (Number.isFinite(roundTrip) ? roundTrip : 0.15) + Math.max(0.035, uneven * 2.5)));

/**
 * The latest the host's own picture may run (seconds). THE number to change: 0.15 shares the whole delay of a line up to 150 ms there
 * and back, 0.075 is how it was before Dec 25, 2026. Set for testing; Cory decides after feeling it.
 */
export const HOST_LATE_MOST = 0.15;
/**
 * Online, the phone that runs the down (the host): it sees the game a little late too, so the far player isn't the only one.
 * `on: false` turns it off. Seconds there and back: none on a line better than `floor`, else `part` of the far phone's delay
 * (all of it at 0.15, half at 0.075),
 * never more than `most`. Arcade matches only.
 */
export const SHARE = { on: true, floor: 0.04, part: HOST_LATE_MOST / 0.15, most: HOST_LATE_MOST } as const;
/** Steps the host's picture runs late on the next down. Set between downs only, a step or two at a time, and a wobble of one step is ignored. */
export function nextLate(now: number, roundTrip: number): number {
  if (!SHARE.on || !Number.isFinite(roundTrip)) return 0;
  const want = roundTrip < SHARE.floor ? 0 : Math.round(Math.min(SHARE.most, roundTrip * SHARE.part) * 60);
  if (Math.abs(want - now) <= 1 && want > 0 && now > 0) return now;
  return now + Math.max(-2, Math.min(2, want - now));
}

/** What fills a meter. */
export const EARN = {
  beat: [0.12, 0.2] as const, // good, perfect
  dodge: 0.18,
  snag: 0.14,
  placed: 0.12,
  big: 0.14, // a gain of 15 or more
  td: 0.18,
  hit: [0.1, 0.24] as const,
  play: [0.1, 0.26] as const, // a swat that worked, early and timed
  take: 0.4, // an interception or a fumble
  sack: 0.24,
  rush: 0.06,
  jump: 0.14,
  stop: 0.07, // no gain
  /** What the side that gave it up loses. */
  lost: 0.35,
  scored: 0.15,
} as const;

/** What being on fire is worth. */
export const FIRE = { speed: 1.045, tackle: 0.09, move: 0.08, catch: 0.07, spray: 0.88, shed: 0.35, react: 0.82, hit: 0.07, rush: 0.5 } as const;

export const NO_HEAT = { o: 0, d: 0 } as const;
const clamp01 = (x: number) => Math.max(0, Math.min(1, Math.round(x * 1000) / 1000));

/** The meters after a down: what each side did during it (`o`, `d`: as the sim left them), plus how it ended. */
export function heatAfter(h: { o: number; d: number }, r: PlayResult): { o: number; d: number } {
  let { o, d } = h;
  const gain = r.kind === "run" || r.kind === "pass" ? r.yards : 0;
  if (r.td) (o += EARN.td, d -= EARN.scored);
  else if (gain >= 15) o += EARN.big;
  if (r.kind === "int" || r.kind === "fum") (d += EARN.take, o -= EARN.lost);
  else if (r.kind === "sack") d += EARN.sack;
  else if ((r.kind === "run" || r.kind === "pass") && gain <= 0) d += EARN.stop;
  return { o: clamp01(o), d: clamp01(d) };
}

/** Does the computer spend a full meter on this down? */
export const cpuFires = (heat: number, down: number, yl: number, defense = false) => heat >= 1 && (down >= 3 || yl >= 80 || (defense && down >= 2));

/** The two meters over a game, by side (0 and 1), with a down's worth of either side having the ball. */
export type Heat = [number, number];
export function startOf(heat: Heat, off: 0 | 1, cpu: 0 | 1 | null, down: number, yl: number): ArcadeStart {
  const [o, d] = [heat[off], heat[off === 0 ? 1 : 0]];
  return { o, d, ...(cpu === off && cpuFires(o, down, yl) ? { fireO: true } : {}), ...(cpu !== null && cpu !== off && cpuFires(d, down, yl, true) ? { fireD: true } : {}) };
}
export function bookHeat(off: 0 | 1, after: { o: number; d: number } | undefined, was: Heat): Heat {
  if (!after) return was;
  return off === 0 ? [after.o, after.d] : [after.d, after.o];
}
/** A meter read from a save or another phone: always two numbers from 0 to 1. */
export const cleanHeat = (h: unknown): Heat => {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? clamp01(v) : 0);
  return Array.isArray(h) ? [n(h[0]), n(h[1])] : [0, 0];
};
