/**
 * Rebuild NBA · Gameday — what a shot is worth before the ball leaves the hand.
 *
 * The make chance STARTS from the franchise engine's own numbers (engine.ts TUNE: rim, mid-range, three by the
 * shooter's rating), so a 90 shooter is the same 90 shooter whether the game is simulated or played. Three things
 * move it from there: how open he is, whether he is set, and the release timing.
 *
 * Timing is judged in steps of the game's own clock (60 a second), never in real time, so it is the same on any
 * phone and over any connection. A shot nobody times (a computer player, or the release left alone) is worth
 * exactly the rating's chance.
 */
import { TUNE } from "../engine";
import type { NAttrs } from "../types";
import type { Fine } from "./career";
import { clamp, CT, isThree, lerp, rimDist, smooth, spotOf, type Spot } from "./court";

export type ShotKind = "jumper" | "layup" | "dunk" | "ft";
export type Grade = "perfect" | "good" | "ok" | "early" | "late";

/** Steps from pressing SHOOT to the top of the jump (the perfect release), by kind of shot. */
export const IDEAL: Record<ShotKind, number> = { jumper: 38, layup: 25, dunk: 22, ft: 38 };
/** Steps of gather before the feet leave the floor. */
export const LIFT: Record<ShotKind, number> = { jumper: 12, layup: 8, dunk: 8, ft: 38 };
/**
 * Lay-ups with steps in them: a Euro step, a hop step, a spin. He is on the floor `FOOT_STEPS` longer before he goes up,
 * and the perfect release is that much later; everything after his feet leave the floor is an ordinary lay-up. They come
 * straight out of a dribble move, always the same one from the same move, so a thumb can learn it.
 */
export type Foot = "euro" | "hop" | "spin";
export const FEET: readonly Foot[] = ["euro", "hop", "spin"];
export const FOOT_STEPS = 12;
/** A lay-up within this many steps of the start of a dribble move has footwork: two seconds, a move that got him there. */
export const FOOT_WINDOW = 120;
export const FOOT_AFTER: Record<string, Foot | undefined> = { cross: "euro", between: "euro", behind: "euro", hesi: "hop", inout: "hop", burst: "hop", spin: "spin" };
/** Held this long past the top, the ball goes anyway. */
export const HOLD_MAX = 16;

export const SHOT = {
  /** Nobody near him adds this to a jumper; a hand in his face takes this away. */
  open: 0.05,
  tight: 0.1,
  /** At the rim a defender in the way matters more. */
  openRim: 0.1,
  tightRim: 0.2,
  /** Shooting on the move. */
  move: 0.05,
  /** Past this many feet a three gets harder by `deepDrop` a foot. */
  deepFrom: 25.5,
  deepDrop: 0.022,
  /** Long twos are a touch harder than short ones. */
  longTwo: 0.0025,
  /** Release timing: what a perfect and a good release add, and how fast a miss-timed one falls off a step. */
  perfect: [0.1, 0.14, 0.14] as readonly number[],
  good: [0.04, 0.05, 0.05] as readonly number[],
  off: 0.027,
  offMax: 0.26,
  /** Half-width of the perfect window in steps for a 50 and how it grows with the rating; good adds `goodPad`. */
  win50: 1.2,
  winPer: 1 / 14,
  winMax: 4.6,
  goodPad: 4.5,
  /** A dunk needs no touch. */
  dunk: 0.06,
} as const;

/** The rating that owns a shot from this far out. */
export function shotRating(a: NAttrs, spot: Spot, kind?: ShotKind, f?: Fine): number {
  return spot === 0 ? (f ? rimSkill(f, kind ?? "layup", 0) : a.ins) : spot === 1 ? a.mid : a.tp;
}

/**
 * A Career player's finishing is four skills. Which one a shot at the rim is: a dunk is his dunk, a lay-up on
 * the move his lay-up, and a shot from a standstill his close shot (his post control when he is working with a
 * man on his back). `post` 0…1 is how much of a post-up it is, `drive` 0…1 how much he is on the move.
 */
export function rimSkill(f: Fine, kind: ShotKind, post: number, drive = 1): number {
  if (kind === "dunk") return f.dnk;
  const still = lerp(f.cls, f.pst, clamp(post, 0, 1));
  return kind === "layup" ? lerp(still, f.lay, clamp(drive, 0, 1)) : still;
}

/** The engine's chance for this shooter from this spot against an ordinary defense, blended smoothly by distance. */
export function ratingChance(a: NAttrs, x: number, y: number, ins = a.ins): number {
  const d = rimDist(x, y);
  const rim = TUNE.rimBase + (ins - TUNE.rimCenter) * TUNE.rimSlope + (a.ath - 70) * TUNE.athO;
  const mid = TUNE.midBase + (a.mid - TUNE.midCenter) * TUNE.midSlope;
  if (isThree(x, y)) {
    const three = TUNE.threeBase + (a.tp - TUNE.threeCenter) * TUNE.threeSlope;
    return three - Math.max(0, d - SHOT.deepFrom) * SHOT.deepDrop;
  }
  // A floater from eight feet is neither a lay-up nor a jumper.
  const near = lerp(rim, mid, smooth((d - 3.5) / 6));
  return near - Math.max(0, d - 14) * SHOT.longTwo;
}

export interface ShotRead {
  spot: Spot;
  three: boolean;
  dist: number;
  kind: ShotKind;
  /** The chance before the release is judged. */
  base: number;
}

/** How far out a drive becomes a finish, in feet, and the extra steps it takes him to get there from `dist`. */
export const DRIVE = 12;
export const strideSteps = (dist: number) => Math.round(clamp((dist - 6) * 2.4, 0, 15));

/** How far out he can take off from and still throw it down, in feet (0 = he doesn't dunk). Legs first, then height. */
export function dunkReach(a: NAttrs, ht: number, f?: Fine): number {
  // A Career player's dunking is its own rating (with his vertical), so it counts for more than finishing did.
  const p = f ? f.vrt - 60 + (ht - 74) * 2.2 + (f.dnk - 70) * 0.4 : a.ath - 60 + (ht - 74) * 2.2 + (a.ins - 70) * 0.2;
  return p < 4 ? 0 : clamp(3 + p * 0.1, 0, 7.8);
}

/**
 * Read a shot before it goes up. `lob` = he is catching it at the rim: it is a dunk whatever else is true.
 * `open` runs −1 (smothered) … 0 (ordinary defense) … 1 (nobody near), `speed` is
 * the shooter's speed in feet a second when he gathered. `arc` > 0 is the arcade game: more feet to dunk from, and
 * anybody going at the rim from inside `DRIVE` is finishing.
 */
export function readShot(a: NAttrs, ht: number, x: number, y: number, open: number, speed: number, toward: number, lob = false, f?: Fine, arc = 0): ShotRead {
  const dist = rimDist(x, y);
  // Close in and going to the basket it is a lay-up; a big athlete throws it down.
  // (`arc`: the arcade game's extra feet, for anybody with the legs to dunk at all.)
  const legs = dunkReach(a, ht, f);
  const reach = legs > 0 ? legs + arc : 0;
  // On the move he takes off from further out; standing under it only a big man goes straight up.
  // A Career player going downhill at the rim is finishing, not pulling up: two steps and he is there, so from anywhere
  // inside `DRIVE` it is a lay-up, or a dunk if he has one. (Let off the stick first and it's a pull-up.)
  const drive = (!!f || arc > 0) && dist <= DRIVE && toward > 0.72 && speed > 7.5;
  const body = 0.55 + reach * 0.05 + (f ? clamp((f.dnk - 72) * 0.012, 0, 0.3) : 0);
  const jam = lob || (drive && reach >= 5.3 && open > -body) || (dist <= reach && (toward > 0.3 ? open > -body && (dist <= 4.6 || speed > 7) : dist < 4 && ht >= 79 && open > 0.1));
  const kind: ShotKind = jam ? "dunk" : drive || dist <= 5.2 || (dist <= 7.5 && toward > 0.75 && speed > 9) ? "layup" : "jumper";
  const spot = kind === "dunk" || drive ? 0 : spotOf(x, y);
  // A dunk is a dunk wherever he left the floor: it is worth what a shot at the rim is worth.
  // A man on his back, close in and not going anywhere: that is a post move.
  const post = f && kind !== "dunk" && dist < 13 ? clamp(-open * 1.6, 0, 1) * clamp(1 - speed / 6, 0, 1) : 0;
  const ins = f ? rimSkill(f, kind, post, speed / 7) : a.ins;
  let base = kind === "dunk" ? ratingChance(a, CT.rimX, CT.rimY + 3, ins) : ratingChance(a, drive ? CT.rimX : x, drive ? CT.rimY + 4.5 : y, ins);
  // Strength finishes through a body at the rim.
  if (f && spot === 0 && open < 0) base += -open * (f.str - 70) * 0.0012;
  // At the rim there is nearly always a body close by, so "ordinary" sits further in than it does for a jumper.
  const o = spot === 0 ? clamp(open + 0.42, -1, 1) : open;
  if (spot === 0) base += o >= 0 ? o * SHOT.openRim : o * SHOT.tightRim;
  else base += open >= 0 ? open * SHOT.open : open * SHOT.tight;
  if (kind === "jumper") base -= clamp(speed / 14, 0, 1) * SHOT.move * (1 - clamp((a.hnd + a.mid - 150) / 60, 0, 0.6));
  if (kind === "dunk") base += SHOT.dunk;
  return { spot, three: spot === 2, dist, kind, base: clamp(base, 0.01, 0.985) };
}

/** Half-width of the perfect window, in steps. `press` 0…1 is how hard he is contested, `ease` is the difficulty. */
export function perfectHalf(rating: number, kind: ShotKind, press = 0, ease = 0): number {
  const w = clamp(SHOT.win50 + (rating - 50) * SHOT.winPer, 0.8, SHOT.winMax) * (kind === "layup" ? 1.5 : 1);
  return Math.max(0.6, w * (1 - 0.45 * clamp(press, 0, 1)) + ease);
}

export interface Timing {
  grade: Grade;
  /** What it adds to (or takes from) the make chance. */
  delta: number;
  /** Steps off the top of the jump (negative = early). */
  err: number;
}

/** Judge a release `err` steps from the top of the jump. */
export function judge(err: number, rating: number, read: ShotRead, press = 0, ease = 0, half?: number): Timing {
  if (read.kind === "dunk") return { grade: "ok", delta: 0, err };
  const p = half ?? perfectHalf(rating, read.kind, press, ease);
  const g = p + SHOT.goodPad;
  const e = Math.abs(err);
  // A free throw has less to gain: nobody is guarding it.
  const k = read.kind === "ft" ? 0.5 : 1;
  // Touch is the shooter's, not the thumb's: the same perfect release is worth twice as much from a 90 as from a
  // 60, and a mistimed one costs a poor shooter more.
  const touch = read.kind === "ft" ? 1 : clamp(0.35 + (rating - 50) * 0.022, 0.3, 1.3);
  if (e <= p) return { grade: "perfect", delta: SHOT.perfect[read.spot]! * k * touch, err };
  if (e <= g) return { grade: "good", delta: SHOT.good[read.spot]! * k * touch, err };
  return { grade: err < 0 ? "early" : "late", delta: -Math.min(SHOT.offMax, (e - g) * SHOT.off * (1.5 - touch * 0.5)), err };
}

/** How far off an ordinary thumb lets go, in steps (a bell curve): about a twentieth of a second. */
export const ORDINARY_THUMB = 3.5;
/**
 * Free throws by hand, from his free-throw rating (`byFt`): what an ordinary thumb adds on average with a perfect window
 * of `half` steps. Taken off, so that thumb shoots the man's real percentage, a better one more and a worse one less.
 */
export function ordinaryFt(half: number): number {
  const read: ShotRead = { spot: 1, three: false, dist: 15, kind: "ft", base: 0 };
  let sum = 0;
  let all = 0;
  for (let err = -20; err <= 20; err += 0.25) {
    const w = Math.exp(-0.5 * (err / ORDINARY_THUMB) ** 2);
    sum += w * judge(err, 70, read, 0, 0, half).delta;
    all += w;
  }
  return sum / all;
}

/** A free throw: the engine's own map from the rating, before the release is judged. */
export function readFt(a: NAttrs): ShotRead {
  return { spot: 1, three: false, dist: CT.ftY - CT.rimY, kind: "ft", base: clamp(0.462 + (a.ft - 35) * 0.00746 + TUNE.ftLift, 0.3, 0.97) };
}

/** Seconds the ball is in the air from this far out. */
export const flightSteps = (dist: number, kind: ShotKind) => (kind === "dunk" ? 6 : kind === "layup" ? 24 : Math.round(44 + dist * 1.15));
export { CT };
