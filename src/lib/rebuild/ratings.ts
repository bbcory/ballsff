/**
 * Rebuild — how a player's ratings are made. Pure; used offline by
 * scripts/rebuild-data/build.ts to rate every real NFL player from public data,
 * and later by generated draft classes.
 *
 * Steps: (1) the build ranks each position by a quality score from production,
 * playing time and draft capital; (2) rankToOvr turns the rank into a target
 * overall on a fixed league-wide scale; (3) buildAttrs spreads that overall over
 * the position's attributes using the player's own signals (fast players get
 * high speed, sure-handed ones high catching) so the attributes add back up to
 * the target.
 */
import type { AttrKey, Attrs, Dev, Pos } from "./types";
import { OVR_WEIGHTS, PHYSICAL, POS_ATTRS, STARTERS, clampRating, ovrFrom, weightedAvg } from "./positions";

/** Simple seeded generator so the build is reproducible (same input → same ratings). */
export function seeded(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(1e-12, next());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  };
  return { next, normal };
}

export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * League-wide overall scale by rank within a position. `rank` is 0-based among
 * every rated player at the position; the curve is set by how many starters the
 * league has there (32 × starters), so the 32nd-best QB and the 96th-best WR
 * both land around 74 (a solid starter).
 */
export function rankToOvr(pos: Pos, rank: number): number {
  const n = 32 * STARTERS[pos];
  const top = pos === "QB" ? 98 : pos === "K" || pos === "P" ? 92 : 96;
  // Anchor points: (fraction of starter count, overall).
  const pts: [number, number][] = [
    [0, top],
    // Quarterbacks are flatter at the top: the best four or five are all elite.
    [0.1, top - (pos === "QB" ? 4 : 6)],
    [0.5, 82],
    [1, 74],
    [1.6, 67],
    [2.5, 60],
    [4, 52],
    [8, 45],
  ];
  const x = rank / n;
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i] as [number, number];
    const [x0, y0] = pts[i - 1] as [number, number];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 45;
}

/** 40-yard dash → speed rating (4.25 → 99, 4.5 → 88, 4.8 → 75, 5.3 → 53). */
export function speedFromForty(forty: number): number {
  return clampRating(99 - (forty - 4.25) * 44);
}

/** Typical speed by position when there's no combine time. */
export const DEFAULT_SPEED: Record<Pos, number> = {
  QB: 74,
  RB: 87,
  WR: 88,
  TE: 79,
  OT: 60,
  IOL: 58,
  EDGE: 80,
  IDL: 68,
  LB: 81,
  CB: 89,
  S: 86,
  K: 50,
  P: 50,
};

export interface RatingSignals {
  /** Fixed values for physical attributes (from combine numbers, adjusted for age). */
  fixed?: Partial<Record<AttrKey, number>>;
  /** Per-attribute leanings in standard deviations (−2 … 2) from the player's stats. */
  lean?: Partial<Record<AttrKey, number>>;
}

/**
 * Spread a target overall over a position's attributes. Physical values given in
 * `fixed` are kept; skill attributes start at the target plus 6 points per unit
 * of lean plus a little noise, then all skill attributes shift together until
 * the overall equals the target.
 */
export function buildAttrs(pos: Pos, target: number, sig: RatingSignals, seed: number): Attrs {
  const rng = seeded(seed);
  const keys = POS_ATTRS[pos];
  const a: Attrs = {};
  const fixed = sig.fixed ?? {};
  const lean = sig.lean ?? {};
  for (const k of keys) {
    if (fixed[k] != null) a[k] = clampRating(fixed[k] as number);
    else a[k] = target + 6 * (lean[k] ?? 0) + rng.normal() * 2.2;
  }
  // Physical attributes nobody measured follow the target loosely.
  for (const k of PHYSICAL) if (keys.includes(k) && fixed[k] == null && lean[k] == null) a[k] = (a[k] ?? target) - 2 + rng.normal() * 3;
  const adjustable = keys.filter((k) => fixed[k] == null && (OVR_WEIGHTS[pos][k] ?? 0) > 0);
  for (let pass = 0; pass < 6; pass++) {
    const gap = target - weightedAvg(pos, a);
    if (Math.abs(gap) < 0.25) break;
    const wAdj = adjustable.reduce((t, k) => t + (OVR_WEIGHTS[pos][k] ?? 0), 0) || 1;
    for (const k of adjustable) a[k] = (a[k] ?? target) + gap / wAdj;
  }
  for (const k of keys) a[k] = clampRating(a[k] ?? target);
  return a;
}

/**
 * True potential and development speed from age, overall and draft capital.
 * Young players get headroom (more for high picks), players at 27+ are at their
 * ceiling. Seeded per player so a rebuild of the data gives the same answer.
 */
export function potentialFor(ovr: number, age: number, draftPick: number, seed: number): { pot: number; dev: Dev } {
  const rng = seeded(seed ^ 0x51ed);
  const capital = draftPick > 0 ? Math.max(0, 1 - Math.log(draftPick) / Math.log(262)) : 0;
  const yearsLeft = Math.max(0, 27 - age);
  const room = yearsLeft * (1.6 + 2.4 * capital) + rng.normal() * 2.5 * Math.min(1, yearsLeft / 2);
  const pot = clampRating(Math.max(ovr, ovr + room));
  const gap = pot - ovr;
  let dev: Dev = 1;
  if (age <= 25 && gap >= 14 && pot >= 88) dev = 4;
  else if (age <= 26 && gap >= 9 && pot >= 84) dev = 3;
  else if (age <= 27 && gap >= 5) dev = 2;
  else if (age >= 31) dev = 0;
  // Elite veterans keep a Star label (they develop well in their peak years).
  if (ovr >= 90 && dev < 3 && age <= 30) dev = 3;
  return { pot, dev };
}

/** Recompute overall from attributes (after progression or an edit). */
export const overallOf = ovrFrom;
