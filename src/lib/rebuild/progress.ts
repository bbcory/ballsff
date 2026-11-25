/**
 * Rebuild — yearly progression, regression and retirements. Pure, seeded.
 *
 * Once per offseason every player changes by: an age-curve base for his
 * position (up when young, flat at his peak, down after), a pull toward his
 * potential scaled by development speed, a small playing-time bonus, and a
 * random roll — mostly a couple of points, about 1 in 12 a breakout (+5…+9)
 * or a slump (−4…−7). Speed fades first with age; awareness and accuracy keep
 * rising into the 30s, so the attributes age the way real players do.
 */
import { coachDev } from "./staff";
import { makeRng, mixSeed, type Rng } from "../games/rng";
import { archetypeFor, clampRating, OVR_WEIGHTS, PHYSICAL, POS_ATTRS, STARTERS, weightedAvg, ovrFrom } from "./positions";
import type { RebuildSave } from "./season";
import type { AttrKey, Dev, Player, Pos } from "./types";

/** [grows until, peak ends] — declines start the year after the peak. */
export const AGE_CURVE: Record<Pos, [number, number]> = {
  QB: [27, 34],
  RB: [24, 27],
  WR: [26, 29],
  TE: [27, 30],
  OT: [27, 32],
  IOL: [27, 32],
  EDGE: [26, 30],
  IDL: [26, 30],
  LB: [26, 29],
  CB: [25, 28],
  S: [26, 30],
  K: [28, 38],
  P: [28, 38],
};

const DEV_MULT = [0.5, 0.8, 1.0, 1.3, 1.6];
const MENTAL: AttrKey[] = ["awr", "ths", "thm", "thd", "rte", "tup", "vis", "kac"];

export type ChangeTag = "breakout" | "slump" | "rise" | "fall" | "steady";

export interface Change {
  id: string;
  t: number;
  from: number;
  to: number;
  tag: ChangeTag;
  /** Development speed changed this year. */
  dev?: "up" | "down";
}

export interface ProgressReport {
  season: number;
  changes: Change[];
}

/** The overall change for one player this offseason (before it's applied). */
export function yearlyDelta(p: Player, started: boolean, rng: Rng): { delta: number; tag: ChangeTag } {
  const [grow, peak] = AGE_CURVE[p.p];
  const age = p.age;
  const gap = Math.max(0, p.pot - p.ovr);
  const dm = DEV_MULT[p.dev] ?? 1;
  let d: number;
  if (age < grow) d = (grow - age >= 3 ? 1.8 : 1.0) + gap * 0.15 * dm;
  else if (age <= peak) d = 0.1 + gap * 0.08 * dm;
  else d = -(1.2 + (age - peak - 1) * 0.9);
  if (started && age <= peak) d += 0.7;
  d += rng.normal() * 1.5;
  let tag: ChangeTag = "steady";
  if (rng.next() < 1 / 12) {
    const youngish = age <= peak && (gap >= 3 || age <= 25);
    if (youngish && rng.next() < 0.62) {
      d = Math.max(d, 0) + 5 + rng.int(5);
      tag = "breakout";
    } else {
      d = Math.min(d, 0) - (4 + rng.int(4));
      tag = "slump";
    }
  }
  // Growth stops at the ceiling (a breakout can push past it a little; the ceiling then rises).
  if (tag !== "breakout" && d > 0) d = Math.min(d, Math.max(0.5, gap));
  const delta = Math.round(d);
  if (tag === "steady") tag = delta >= 3 ? "rise" : delta <= -3 ? "fall" : "steady";
  return { delta, tag };
}

/** Move a player's attributes so his overall changes by `delta`, aging body and mind differently. */
export function applyChange(p: Player, delta: number) {
  const keys = POS_ATTRS[p.p];
  const target = clampRating(p.ovr + delta);
  const a = { ...p.a };
  const phys = p.age >= 29 ? -(p.age - 28) * 0.7 : p.age <= 24 ? 0.8 : 0;
  const ment = p.age <= 31 ? 0.6 : 0;
  for (const k of keys) {
    if (PHYSICAL.includes(k)) a[k] = (a[k] ?? 60) + phys;
    else if (MENTAL.includes(k)) a[k] = (a[k] ?? 60) + ment;
  }
  const w = OVR_WEIGHTS[p.p];
  const adjustable = keys.filter((k) => (w[k] ?? 0) > 0 && !(PHYSICAL.includes(k) && phys < 0 && delta > 0));
  for (let pass = 0; pass < 8; pass++) {
    const gap = target - weightedAvg(p.p, a);
    if (Math.abs(gap) < 0.25) break;
    const wAdj = adjustable.reduce((t, k) => t + (w[k] ?? 0), 0) || 1;
    for (const k of adjustable) a[k] = Math.max(25, Math.min(99, (a[k] ?? 60) + gap / wAdj));
  }
  for (const k of keys) a[k] = clampRating(a[k] ?? 60);
  p.a = a;
  p.ovr = ovrFrom(p.p, a);
  p.arch = archetypeFor(p.p, a);
}

/** Who started for his team this season (games played as a top-of-depth player). */
function startersOf(save: RebuildSave): Set<string> {
  const out = new Set<string>();
  for (let t = 0; t < save.teams.length; t++) {
    const d = save.depth[t];
    if (!d) continue;
    for (const pos of Object.keys(STARTERS) as Pos[]) for (const id of (d[pos] ?? []).slice(0, STARTERS[pos])) out.add(id);
  }
  return out;
}

/** Run the yearly progression for every active and free-agent player. */
export function progressLeague(save: RebuildSave): ProgressReport {
  const rng = makeRng(mixSeed(save.seed, `progress:${save.season}`));
  const starters = startersOf(save);
  const changes: Change[] = [];
  const next = save.season + 1;
  for (const p of save.players) {
    if (!p.rh) p.rh = [[save.season, p.ovr]];
    const from = p.ovr;
    const gp = save.stats[p.id]?.gp ?? 0;
    const { delta, tag } = yearlyDelta(p, starters.has(p.id) && gp >= 8, rng);
    // A season-ending injury can take some burst for good.
    let extra = 0;
    if (p.inj && p.inj.w >= 99 && p.inj.at > 0) {
      p.a.spd = clampRating((p.a.spd ?? 70) - 2 - rng.int(3));
      p.a.acc = clampRating((p.a.acc ?? 70) - 1 - rng.int(2));
      if (rng.next() < 0.3) p.fr = 1;
      extra = -1;
    }
    // Workload wear for backs.
    if (p.p === "RB" && (save.stats[p.id]?.ra ?? 0) >= 300 && p.age >= 26) extra -= 1;
    applyChange(p, delta + extra + coachDev(save, p, rng));
    // Potential drifts; at or past the peak the ceiling is wherever he is now.
    const [, peak] = AGE_CURVE[p.p];
    if (p.age >= peak) p.pot = Math.max(p.ovr, Math.min(p.pot, p.ovr + 1));
    // Most players don't reach every bit of their ceiling: it slips about a point a year.
    else p.pot = clampRating(Math.max(p.ovr + 1, p.pot + Math.round(rng.normal() * 1.5 - 0.8) + (tag === "breakout" ? 3 : tag === "slump" ? -3 : 0)));
    // Development speed: a breakout can lift a tier; two bad years drop one.
    let dev: Change["dev"];
    const last = p.rh[p.rh.length - 1];
    const prevDrop = p.rh.length >= 2 && last && (p.rh[p.rh.length - 2]?.[1] ?? 0) - last[1] >= 3;
    if (tag === "breakout" && p.dev < 4 && p.age <= 27) {
      p.dev = (p.dev + 1) as Dev;
      dev = "up";
    } else if (p.ovr - from <= -3 && prevDrop && p.dev > 0) {
      p.dev = (p.dev - 1) as Dev;
      dev = "down";
    } else if (p.age >= 31 && p.dev > 1) {
      p.dev = 1;
    }
    p.rh.push([next, p.ovr]);
    if (p.rh.length > 25) p.rh.splice(0, p.rh.length - 25);
    if (p.t >= 0 || p.ovr - from !== 0) {
      const c: Change = { id: p.id, t: p.t, from, to: p.ovr, tag };
      if (dev) c.dev = dev;
      if (p.t >= 0) changes.push(c);
    }
  }
  anchorLeague(save);
  for (const c of changes) {
    const p = save.players.find((x) => x.id === c.id);
    if (p) c.to = p.ovr;
  }
  return { season: save.season, changes };
}

/**
 * Keep the league's rating shape steady from year to year. The save remembers
 * the starting league's ratings by rank at each position (best, 2nd best…);
 * after progression, the player at each rank is nudged halfway back toward
 * the rating that rank had (at most 2 points). Stars stay as rare as they
 * started, while who the stars are keeps changing. Rookies are left alone.
 */
function anchorLeague(save: RebuildSave) {
  for (const pos of Object.keys(STARTERS) as Pos[]) {
    const curve = save.normDist?.[pos];
    if (!curve?.length) continue;
    const ranked = save.players.filter((p) => p.p === pos && p.t >= 0).sort((a, b) => b.ovr - a.ovr);
    ranked.forEach((p, i) => {
      if (p.exp < 1 || i >= curve.length) return;
      const step = Math.max(-2, Math.min(2, Math.round(((curve[i] as number) - p.ovr) * 0.5)));
      if (!step) return;
      applyChange(p, step);
      if (p.rh?.length) (p.rh[p.rh.length - 1] as [number, number])[1] = p.ovr;
      p.pot = Math.max(p.pot + step, p.ovr);
    });
  }
}

/** Ratings by rank at a position (best first), for the anchor. */
export function ratingCurve(save: RebuildSave, pos: Pos): number[] {
  return save.players
    .filter((p) => p.p === pos && p.t >= 0)
    .map((p) => p.ovr)
    .sort((a, b) => b - a)
    .slice(0, 32 * STARTERS[pos] * 2);
}

// ---------------------------------------------------------------- retirements

export interface Retired {
  id: string;
  n: string;
  p: Pos;
  age: number;
  ovr: number;
  /** Last team (−1 = free agent). */
  t: number;
  /** League year he retired after. */
  s: number;
  /** Seasons played. */
  exp: number;
  /** Best overall he ever had. */
  best: number;
}

/** Retirement chance for a player after this season. */
export function retireChance(p: Player): number {
  const shift = p.p === "K" || p.p === "P" ? 6 : p.p === "QB" ? 3 : p.p === "RB" ? -2 : 0;
  const age = p.age - shift;
  let c = age < 30 ? 0.004 : age < 32 ? 0.04 : age < 34 ? 0.14 : age < 36 ? 0.36 : age < 38 ? 0.62 : 0.88;
  if (p.ovr >= 85) c *= 0.5;
  else if (p.ovr < 65) c *= 1.6;
  if (p.t < 0) c *= p.age >= 30 ? 2.2 : 1.4;
  if (p.inj && p.inj.w >= 99 && p.age >= 31) c *= 1.5;
  // Fringe young players leave football when nobody wants them.
  if (p.t < 0 && p.age >= 25 && p.ovr < 54) c = Math.max(c, 0.5);
  return Math.min(0.97, c);
}

export function retirePlayers(save: RebuildSave): Retired[] {
  const rng = makeRng(mixSeed(save.seed, `retire:${save.season}`));
  const out: Retired[] = [];
  const keep: Player[] = [];
  for (const p of save.players) {
    if (rng.next() < retireChance(p)) {
      out.push({ id: p.id, n: p.n, p: p.p, age: p.age, ovr: p.ovr, t: p.t, s: save.season, exp: p.exp, best: Math.max(p.ovr, ...(p.rh ?? []).map((x) => x[1])) });
    } else keep.push(p);
  }
  save.players = keep;
  const gone = new Set(out.map((r) => r.id));
  save.depth = save.depth.map((d) => Object.fromEntries(Object.entries(d ?? {}).map(([k, ids]) => [k, (ids ?? []).filter((id) => !gone.has(id))])));
  save.retired.push(...out.filter((r) => r.best >= 78 || r.t >= 0));
  if (save.retired.length > 3000) save.retired.splice(0, save.retired.length - 3000);
  return out;
}
