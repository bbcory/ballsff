/**
 * Rebuild — progression, regression and retirements. Pure, seeded.
 *
 * Once per offseason every player changes by: an age-curve base for his
 * position (up when young, flat at his peak, down after), a pull toward his
 * ceiling scaled by his development trait (traits.ts), what he did with the
 * season (full-time starter, rotation, sat, a big year), his coaches, and a
 * random roll: mostly a couple of points, about 1 in 12 a breakout (+5…+9)
 * or a slump (−4…−7). Speed fades first with age; awareness and accuracy keep
 * rising into the 30s, so the attributes age the way real players do.
 *
 * Growth also happens during the season: at three checkpoints young players
 * who are developing can gain a point and players past their peak can lose
 * one. Those points are taken out of the offseason change, so a year adds up
 * to the same total and only the timing moves.
 *
 * Traits are earned and lost here too: a breakout or an All-Pro season can
 * lift a player a tier; two bad years, age or a major injury can drop him one.
 */
import { defScore, offScore } from "./awards";
import { coachDev, staffOf } from "./staff";
import { makeRng, mixSeed, type Rng } from "../games/rng";
import { AGE_CURVE, archetypeFor, clampRating, OVR_WEIGHTS, PHYSICAL, POS_ATTRS, STARTERS, weightedAvg, ovrFrom } from "./positions";
import type { RebuildSave } from "./season";
import { credit, hasSignature, hasSpotlight, PEAK_BONUS, traitOf, type DevEvent, type Trait } from "./traits";
import type { AttrKey, Dev, Player, Pos } from "./types";

export { AGE_CURVE };

/** How hard each trait pulls a player toward his ceiling. */
const GROWTH = [0.75, 1.05, 1.35, 1.7] as const;
/** How fast each trait declines after the peak (1 = normal). */
const DECLINE = [1, 1, 0.9, 0.8] as const;
/** Yearly drift of a young player's ceiling, by trait: most players never reach all of it, the rare ones grow into more. */
const POT_DRIFT = [-0.9, -0.4, 0.3, 1.0] as const;
/** Chance a breakout lifts the trait a tier, by the tier he's leaving. */
const BREAKOUT_UP: readonly number[] = [0.3, 0.12, 0.06];
/** Chance an All-Pro season lifts the trait a tier. */
const ALLPRO_UP: readonly number[] = [0.6, 0.25, 0.12];
/** Chance per year past his peak that the trait drops a tier. */
const AGE_DOWN = [0, 0.6, 0.45, 0.35] as const;
/** Weeks with a development checkpoint (after that week's games). */
export const DEV_WEEKS = [6, 12, 18];
/** Chance of a point at a checkpoint for a growing player, by trait (before his role). */
const MIDSEASON_UP = [0.07, 0.13, 0.2, 0.28] as const;

const MENTAL: AttrKey[] = ["awr", "ths", "thm", "thd", "rte", "tup", "vis", "kac"];

export type ChangeTag = "breakout" | "slump" | "rise" | "fall" | "steady";

/** Why a rating moved, most important first. */
export type Why = "breakout" | "slump" | "young" | "prime" | "aging" | "trait" | "starter" | "rotation" | "sat" | "bigYear" | "coach" | "injury" | "workload" | "ceiling" | "midseason";

export const WHY_TEXT: Record<Why, string> = {
  breakout: "Breakout year",
  slump: "Lost season",
  young: "Still growing",
  prime: "In his prime",
  aging: "Past his peak",
  trait: "Develops fast",
  starter: "Started all year",
  rotation: "Played a part-time role",
  sat: "Barely played",
  bigYear: "Big season",
  coach: "Coaching",
  injury: "Major injury",
  workload: "Heavy workload",
  ceiling: "At his ceiling",
  midseason: "Some of it came during the season",
};

export interface Change {
  id: string;
  t: number;
  from: number;
  to: number;
  tag: ChangeTag;
  /** Older saves: development speed changed this year. */
  dev?: "up" | "down";
  /** His trait moved a tier, and what it is now. */
  trait?: "up" | "down";
  tr?: Trait;
  /** Why the rating moved. */
  why?: Why[];
  /** Points already gained (+) or lost (−) during the season. */
  mid?: number;
  /** Camp settled what his trait is. */
  reveal?: 1;
  /** A signature ability or Spotlight gained or lost with the trait. */
  ab?: "gain" | "loss";
}

export interface ProgressReport {
  season: number;
  changes: Change[];
}

/** What a player did with the season. */
export interface YearCtx {
  started: boolean;
  /** Games played. */
  gp: number;
  /** Among the most productive at his position. */
  big: boolean;
}

/** The last age he plays at his peak: the position's, plus what his trait adds. */
export const peakAge = (p: Player) => AGE_CURVE[p.p][1] + PEAK_BONUS[traitOf(p)];

/** The overall change for one player this offseason (before it's applied). */
export function yearlyDelta(p: Player, year: boolean | YearCtx, rng: Rng): { delta: number; tag: ChangeTag; why: Why[] } {
  const c: YearCtx = typeof year === "boolean" ? { started: year, gp: year ? 17 : 0, big: false } : year;
  const [grow] = AGE_CURVE[p.p];
  const peak = peakAge(p);
  const t = traitOf(p);
  const age = p.age;
  const gap = Math.max(0, p.pot - p.ovr);
  const why: Why[] = [];
  let d: number;
  if (age < grow) {
    d = (grow - age >= 3 ? 1.8 : 1.0) + gap * 0.15 * GROWTH[t];
    why.push("young");
    if (t >= 2 && gap >= 3) why.push("trait");
  } else if (age <= peak) {
    d = 0.1 + gap * 0.08 * GROWTH[t];
    why.push("prime");
  } else {
    d = -(1.2 + (age - peak - 1) * 0.9) * DECLINE[t];
    why.push("aging");
  }
  if (age <= peak) {
    if (c.started && c.gp >= 12) {
      d += 0.8;
      why.push("starter");
    } else if (c.gp >= 6) {
      d += 0.35;
      why.push("rotation");
    } else if (age < grow && c.gp === 0 && p.p !== "QB") {
      // A young quarterback can sit and learn; everyone else needs snaps.
      d -= 0.3;
      why.push("sat");
    }
    if (c.big) {
      d += 0.6;
      why.push("bigYear");
    }
  }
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
  if (tag !== "breakout" && d > 0 && d > Math.max(0.5, gap)) {
    d = Math.max(0.5, gap);
    if (age <= peak) why.push("ceiling");
  }
  const delta = Math.round(d);
  if (tag === "steady") tag = delta >= 3 ? "rise" : delta <= -3 ? "fall" : "steady";
  if (tag === "breakout" || tag === "slump") why.unshift(tag);
  return { delta, tag, why };
}

/**
 * Move a player's attributes so his overall changes by `delta`. With `aging`
 * (the once-a-year change) body and mind also age differently; in-season
 * points and the league anchor move the rating only.
 */
export function applyChange(p: Player, delta: number, aging = true) {
  const keys = POS_ATTRS[p.p];
  const target = clampRating(p.ovr + delta);
  const a = { ...p.a };
  const phys = !aging ? 0 : p.age >= 29 ? -(p.age - 28) * 0.7 : p.age <= 24 ? 0.8 : 0;
  const ment = aging && p.age <= 31 ? 0.6 : 0;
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

/** The offseason change once the points that already moved during the season are taken out (never past zero). */
export function netOfMidseason(move: number, mid: number): number {
  if (mid > 0 && move > 0) return Math.max(0, move - mid);
  if (mid < 0 && move < 0) return Math.min(0, move - mid);
  return move;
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

/** The most productive 15% at each position this season (10+ games, real production). */
export function bigYears(save: RebuildSave): Set<string> {
  const by = new Map<Pos, { id: string; v: number }[]>();
  for (const p of save.players) {
    const l = save.stats[p.id];
    if (!l || (l.gp ?? 0) < 10 || p.t < 0) continue;
    const v = Math.max(offScore(l), defScore(l));
    if (v <= 0) continue;
    const list = by.get(p.p) ?? [];
    list.push({ id: p.id, v });
    by.set(p.p, list);
  }
  const out = new Set<string>();
  for (const list of by.values()) {
    list.sort((a, b) => b.v - a.v);
    for (const x of list.slice(0, Math.max(1, Math.round(list.length * 0.15)))) out.add(x.id);
  }
  return out;
}

/** His coaches develop young players (their strength), so checkpoints hit a little more often. */
function teachers(save: RebuildSave, p: Player): boolean {
  if (p.t < 0 || !save.staff) return false;
  const { hc, oc, dc } = staffOf(save, p.t);
  return !!(hc?.str.includes("dev") || oc?.str.includes("dev") || dc?.str.includes("dev"));
}

/**
 * After a week's games: practice builds knowledge of every rostered player's
 * trait, and at the checkpoint weeks ratings can move a point.
 */
export function developWeek(save: RebuildSave, week: number): DevEvent[] {
  const ev: DevEvent[] = [];
  for (const p of save.players) if (p.t >= 0) credit(p, p.st === "ps" ? 1 : 1.5, 0, ev);
  if (!DEV_WEEKS.includes(week)) return ev;
  const rng = makeRng(mixSeed(save.seed, `dev:${save.season}:${week}`));
  const starters = startersOf(save);
  for (const p of save.players) {
    if (p.t < 0 || p.p === "K" || p.p === "P") continue;
    const roll = rng.next();
    const [grow] = AGE_CURVE[p.p];
    const t = traitOf(p);
    const hurt = !!p.inj && p.inj.w >= 4;
    let step = 0;
    if (p.age < grow && p.pot > p.ovr && !hurt) {
      const gp = save.stats[p.id]?.gp ?? 0;
      const role = starters.has(p.id) && gp > 0 ? 1.3 : gp > 0 ? 1 : 0.6;
      if (roll < MIDSEASON_UP[t] * role * (teachers(save, p) ? 1.2 : 1)) step = 1;
    } else if (p.age > peakAge(p)) {
      if (roll < Math.min(0.3, 0.06 * (p.age - peakAge(p)))) step = -1;
    }
    if (!step) continue;
    const from = p.ovr;
    applyChange(p, step, false);
    if (p.ovr === from) continue;
    p.ig = (p.ig ?? 0) + (p.ovr - from);
    ev.push({ id: p.id, kind: step > 0 ? "rise" : "dip", trait: t, from, to: p.ovr });
  }
  return ev;
}

/** Run the yearly progression for every active and free-agent player. */
export function progressLeague(save: RebuildSave): ProgressReport {
  const rng = makeRng(mixSeed(save.seed, `progress:${save.season}`));
  const starters = startersOf(save);
  const big = bigYears(save);
  const allPro = new Set((save.awards ?? []).filter((a) => a.s === save.season && (a.k === "ap1" || a.k === "mvp" || a.k === "opoy" || a.k === "dpoy")).map((a) => a.id));
  const changes: Change[] = [];
  const next = save.season + 1;
  for (const p of save.players) {
    if (!p.rh) p.rh = [[save.season, p.ovr]];
    const from = p.ovr;
    const t0 = traitOf(p);
    const had = hasSignature(p) || hasSpotlight(p);
    const gp = save.stats[p.id]?.gp ?? 0;
    const { delta, tag, why } = yearlyDelta(p, { started: starters.has(p.id), gp, big: big.has(p.id) }, rng);
    // A season-ending injury can take some burst for good.
    let extra = 0;
    const majorInjury = !!p.inj && p.inj.w >= 99 && p.inj.at > 0;
    if (majorInjury) {
      p.a.spd = clampRating((p.a.spd ?? 70) - 2 - rng.int(3));
      p.a.acc = clampRating((p.a.acc ?? 70) - 1 - rng.int(2));
      if (rng.next() < 0.3) p.fr = 1;
      extra = -1;
      why.push("injury");
    }
    // Workload wear for backs.
    if (p.p === "RB" && (save.stats[p.id]?.ra ?? 0) >= 300 && p.age >= 26) {
      extra -= 1;
      why.push("workload");
    }
    const coach = coachDev(save, p, rng);
    if (coach > 0) why.push("coach");
    // Points that already came (or went) during the season are not paid twice.
    const mid = p.ig ?? 0;
    delete p.ig;
    const move = netOfMidseason(delta + extra + coach, mid);
    if (mid !== 0) why.push("midseason");
    applyChange(p, move);
    const peak = peakAge(p);
    // Potential drifts; at or past the peak the ceiling is wherever he is now.
    if (p.age >= peak) p.pot = Math.max(p.ovr, Math.min(p.pot, p.ovr + 1));
    // Most players don't reach every bit of their ceiling; the rare traits grow into more.
    else p.pot = clampRating(Math.max(p.ovr + 1, p.pot + Math.round(rng.normal() * 1.5 + POT_DRIFT[t0]) + (tag === "breakout" ? 3 : tag === "slump" ? -3 : 0)));
    // The trait itself: earned by a breakout or an All-Pro year, lost to two bad years, age or a major injury.
    let trait: Change["trait"];
    const last = p.rh[p.rh.length - 1];
    const prevDrop = p.rh.length >= 2 && last && (p.rh[p.rh.length - 2]?.[1] ?? 0) - last[1] >= 3;
    const upRoll = rng.next();
    const downRoll = rng.next();
    const earned = t0 < 3 && ((tag === "breakout" && p.age <= 27 && upRoll < (BREAKOUT_UP[t0] ?? 0)) || (allPro.has(p.id) && p.age <= 29 && upRoll < (ALLPRO_UP[t0] ?? 0)));
    const lost = t0 > 0 && ((p.ovr - from <= -3 && prevDrop) || (p.age > peak && downRoll < AGE_DOWN[t0]) || (majorInjury && downRoll < 0.2));
    if (earned) {
      p.dev = (t0 + 1) as Dev;
      trait = "up";
    } else if (lost) {
      p.dev = (t0 - 1) as Dev;
      trait = "down";
    }
    // Training camp: another long look at everyone on a roster.
    const camp: DevEvent[] = [];
    if (p.t >= 0) credit(p, 12, 0, camp);
    const has = hasSignature(p) || hasSpotlight(p);
    p.rh.push([next, p.ovr]);
    if (p.rh.length > 25) p.rh.splice(0, p.rh.length - 25);
    if (p.t >= 0) {
      const c: Change = { id: p.id, t: p.t, from, to: p.ovr, tag, tr: traitOf(p), why: why.slice(0, 4) };
      if (trait) c.trait = trait;
      if (mid !== 0) c.mid = mid;
      if (camp.some((e) => e.kind === "reveal")) c.reveal = 1;
      if (has !== had) c.ab = has ? "gain" : "loss";
      changes.push(c);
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
 * On the new overalls the whole correction is made at once, so a year's growth
 * never piles up: who improved still passes who didn't, the league stays level.
 */
function anchorLeague(save: RebuildSave) {
  for (const pos of Object.keys(STARTERS) as Pos[]) {
    const curve = save.normDist?.[pos];
    if (!curve?.length) continue;
    const ranked = save.players.filter((p) => p.p === pos && p.t >= 0).sort((a, b) => b.ovr - a.ovr);
    ranked.forEach((p, i) => {
      if (p.exp < 1 || i >= curve.length) return;
      const gap = (curve[i] as number) - p.ovr;
      const step = save.ratings === 2 ? Math.round(gap) : Math.max(-2, Math.min(2, Math.round(gap * 0.5)));
      if (!step) return;
      applyChange(p, step, false);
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
    // New overalls: every roster spot is remembered, not only the two deep.
    .slice(0, save.ratings === 2 ? undefined : 32 * STARTERS[pos] * 2);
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
