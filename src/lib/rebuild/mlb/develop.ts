/**
 * Rebuild MLB — how players change between seasons, and the farm. Pure and seeded.
 *
 * Growth is not tied to overall. Each player closes part of the gap to his real ceiling every year: the
 * ceiling the league sees (pot) plus what his hidden trait adds, at a speed his trait sets, on a clock his
 * arrival sets (early, on time, late bloomer). After his peak he fades, legs and glove first for
 * hitters, stuff and velocity first for pitchers. Luck is in every year, and Steady players with a long
 * way to go sometimes stall for good.
 *
 * anchorLeague() then nudges each group back to the level the league started at, so the number of
 * stars and the level of an average regular stay the same for decades. Never remove it.
 *
 * The farm: minor-league seasons aren't played at bat by at bat. Each minor leaguer gets a stat line
 * built from his ratings and his level (the level steps measured when the pack was built, run
 * backwards), and a level assignment for next year.
 */
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { ageIn, batterRates, clampR, expit, logit, ovrOf, pitcherRa9, pitcherRates, warOf } from "./ratings";
import { moved, orgOf } from "./roster";
import type { MlbSave } from "./season";
import { CEILING_BONUS, GROWTH_SPEED, PEAK_BONUS, arrivalOf, knownOf, peakAge, traitOf } from "./traits";
import { HA, PA, isPitcherPos, type BatLine, type HitAttrs, type Level, type MPlayer, type PitAttrs, type PitLine, type YearLine } from "./types";

export interface Change {
  id: string;
  from: number;
  to: number;
  /** Why, in a few words (shown on the progression screen). */
  note: string;
}

const H_GROW = [0.16, 0.12, 0.22, 0.2, 0.16, 0, 0, 0.1, 0.04];
const H_FADE = [0.2, 0.08, 0.13, 0, 0.12, 0.25, 0, 0.22, 0];
const P_GROW = [0.35, 0.41, 0.24, 0, 0, 0];
const P_FADE = [0.48, 0.2, 0.32, 0, 0, 0];

/** Overall with no floor or ceiling. The plain one stops at 30, and measuring growth against a floor sent low minor leaguers from 30 to 66 in a winter. */
const rawOvr = (p: MPlayer, env: MlbSave["env"]) => (p.p === "RP" && p.pt ? 60 + 12.5 * (env.rpg * 1.1 - pitcherRa9(p.pt, env)) : 60 + 6 * warOf(p, env));

/** Move a player's ratings so his overall changes by about `delta`, spread by `w`, with a little noise per rating. */
export function shift(save: MlbSave, p: MPlayer, delta: number, wh: number[], wp: number[], rng: Rng | null) {
  const before = rawOvr(p, save.env);
  const apply = (s: number, noise: number[] | null) => {
    if (p.h && !isPitcherPos(p.p)) for (let i = 0; i < 9; i++) p.h[i] = clampR((p.h[i] as number) + s * (wh[i] as number) * 9 + (noise ? (noise[i] as number) : 0));
    if (p.pt) for (let i = 0; i < 6; i++) p.pt[i] = clampR((p.pt[i] as number) + s * (wp[i] as number) * 6 + (noise ? (noise[9 + i] as number) : 0));
  };
  const h0 = p.h ? ([...p.h] as HitAttrs) : undefined;
  const p0 = p.pt ? ([...p.pt] as PitAttrs) : undefined;
  // How much one unit moves his overall, measured on him.
  apply(1, null);
  const unit = Math.max(0.35, rawOvr(p, save.env) - before);
  if (h0 && p.h) for (let i = 0; i < 9; i++) p.h[i] = h0[i] as number;
  if (p0 && p.pt) for (let i = 0; i < 6; i++) p.pt[i] = p0[i] as number;
  const noise = rng ? Array.from({ length: 15 }, () => rng.normal() * 1.1) : null;
  apply(Math.max(-12, Math.min(12, delta / unit)), noise);
}

function legs(p: MPlayer, age: number, rng: Rng) {
  if (!p.h || isPitcherPos(p.p)) return;
  const d = age <= 23 ? 0 : age <= 27 ? -0.5 : age <= 31 ? -1 : -1.5;
  p.h[HA.spd] = clampR(p.h[HA.spd] + d + rng.normal() * 0.6);
  p.h[HA.stl] = clampR(p.h[HA.stl] + d * 0.8 + rng.normal() * 0.8);
}
function velocity(p: MPlayer, age: number, rng: Rng) {
  if (!p.pt) return;
  const d = age <= 23 ? 0.6 : age <= 28 ? -0.1 : age <= 32 ? -0.8 : -1.3;
  // A young arm's velocity comes up with his stuff.
  const pull = age < 27 ? Math.max(0, p.pt[PA.stf] - p.pt[PA.vel]) * 0.2 : 0;
  p.pt[PA.vel] = clampR(p.pt[PA.vel] + d + pull + rng.normal() * 0.9);
}
/** The workload a starter's body can carry once he is built up: fixed for his career, different in every save. */
export const frameOf = (seed: number, id: string) => Math.max(44, Math.min(88, 64 + makeRng(mixSeed(seed, `frame:${id}`)).normal() * 9));
/** Stamina follows its own clock: starters are built up through their twenties, hold, and lose it late. */
function stamina(save: MlbSave, p: MPlayer, age: number, rng: Rng) {
  if (!p.pt || p.p !== "SP") return;
  const sta = p.pt[PA.sta];
  let d: number;
  if (p.sv < 172 * 2) d = Math.max(0, frameOf(save.seed, p.id) - sta) * 0.34;
  else d = age <= 30 ? 0.9 : age <= 34 ? 0.2 : -1.6;
  p.pt[PA.sta] = clampR(sta + d + rng.normal() * 0.8);
}

const EVEN_H = [0.14, 0.12, 0.14, 0.14, 0.14, 0.08, 0.04, 0.14, 0.06];
const EVEN_P = [0.35, 0.35, 0.3, 0, 0, 0];
/** Move a player's ratings until his overall is `target` (used when a player is generated). */
export function setOverall(save: MlbSave, p: MPlayer, target: number) {
  for (let i = 0; i < 5; i++) {
    const d = target - rawOvr(p, save.env);
    if (Math.abs(d) < 1) break;
    shift(save, p, d, EVEN_H, EVEN_P, null);
  }
  p.ovr = ovrOf(p, save.env);
}

/** The tuning numbers for growth. Change them only against the multi-year balance run (see HANDOFF.md). */
export const DEV = {
  /** Year-to-year luck in a young player's growth (overall points, one standard deviation). */
  noise: 2,
  /** The most a player can jump in one winter. */
  leap: 11,
  /** How differently players grow from one another, tool by tool (0 = everyone the same way). */
  lean: 0.45,
  /** How hard each rank is pulled back to the starting league's shape every winter (0 = never, 1 = fully). */
  anchor: 0.7,
  /** How far a player's real ceiling can sit from the one the league sees (one standard deviation, capped at 2.4 of them). */
  hidden: 5,
};
/** The part of a player's ceiling nobody can see: fixed for his career, different in every save. */
export function hiddenCeiling(seed: number, id: string): number {
  const z = makeRng(mixSeed(seed, `ceil:${id}`)).normal();
  return Math.max(-2.4, Math.min(2.4, z)) * DEV.hidden;
}

/** Each player grows in his own direction: one man adds power, another the strike zone. Fixed for his career. */
function leanOf(seed: number, id: string): number[] {
  const rng = makeRng(mixSeed(seed, `lean:${id}`));
  return Array.from({ length: 15 }, () => Math.exp(rng.normal() * DEV.lean));
}

/** One winter of change for one player. */
export function progressPlayer(save: MlbSave, p: MPlayer, rng: Rng): Change | null {
  const age = ageIn(p.bd, save.season);
  const trait = traitOf(p);
  const peak = peakAge(save.seed, p) + PEAK_BONUS[trait];
  const before = p.ovr;
  let note = "";
  let delta: number;
  if (age < peak) {
    const hidden = hiddenCeiling(save.seed, p.id);
    const ceiling = Math.min(99, p.pot + CEILING_BONUS[trait] + hidden);
    const gap = ceiling - p.ovr;
    const arr = arrivalOf(save.seed, p);
    const clock = arr === 1 ? (age < 24.5 ? 0.55 : 1.55) : arr === -1 ? (age < 23 ? 1.4 : 0.8) : 1;
    const share = Math.min(0.62, (GROWTH_SPEED[trait] * 0.92 * clock) / (Math.max(0.6, peak - age) + 0.6));
    delta = gap * share + rng.normal() * DEV.noise;
    // A Steady player with a long way to go sometimes stalls for good.
    if (trait === 0 && gap > 12 && rng.next() < 0.13) {
      delta = rng.normal() * 0.8;
      p.pot = Math.max(p.ovr, p.pot - (4 + rng.int(4)));
      note = "Stalled";
    } else if (delta >= 5) note = arr === 1 && age >= 24.5 ? "Late bloomer taking off" : "Big step forward";
    else if (delta >= 2) note = "Steady progress";
    else if (delta <= -1.5) note = "Went backwards";
    if (p.foc && rng.next() < 0.6) {
      const hi = ["con", "gap", "pow", "eye", "avk", "spd", "stl", "fld", "arm"].indexOf(p.foc);
      const pi = ["stf", "ctl", "mov", "gb", "sta", "vel"].indexOf(p.foc);
      const bump = 2 + rng.int(3);
      if (hi >= 0 && p.h) (p.h[hi] = clampR((p.h[hi] as number) + bump)), (note = note || "Offseason work paid off");
      else if (pi >= 0 && p.pt) (p.pt[pi] = clampR((p.pt[pi] as number) + bump)), (note = note || "Offseason work paid off");
    }
    const lean = leanOf(save.seed, p.id);
    delta = Math.min(DEV.leap, delta);
    shift(save, p, delta, H_GROW.map((x, i) => x * (lean[i] as number)), P_GROW.map((x, i) => x * (lean[9 + i] as number)), rng);
    // The league's view of his ceiling catches up with what he is showing.
    if (age >= 22 || p.lv <= 2) p.pot = Math.round(p.pot + (ceiling - p.pot) * 0.22);
  } else {
    const over = age - peak;
    delta = -((isPitcherPos(p.p) ? 0.9 : 0.75) + over * 0.42) + rng.normal() * 1.3;
    if (rng.next() < 0.08) (delta = 1 + rng.next() * 2), (note = "Turned back the clock");
    else if (delta <= -3.5) note = "Showing his age";
    shift(save, p, delta, delta < 0 ? H_FADE : H_GROW, delta < 0 ? P_FADE : P_GROW, rng);
  }
  legs(p, age, rng);
  velocity(p, age, rng);
  stamina(save, p, age, rng);
  delete p.foc;
  p.ovr = ovrOf(p, save.env);
  if (age >= peak + 1 || p.ovr > p.pot) p.pot = Math.max(p.ovr, age >= peak + 1 ? p.ovr : p.pot);
  // Another year of looks at a minor leaguer.
  if (p.sv < 172 && p.t >= 0) p.dk = Math.min(100, knownOf(p, save.season) + 16);
  if (p.ovr === before && !note) return null;
  return { id: p.id, from: before, to: p.ovr, note };
}

// ---------------------------------------------------------------- the anchor

const GROUPS: { key: "h" | "sp" | "rp"; n: number; is: (p: MPlayer) => boolean }[] = [
  { key: "h", n: 420, is: (p) => !isPitcherPos(p.p) },
  { key: "sp", n: 170, is: (p) => p.p === "SP" },
  { key: "rp", n: 250, is: (p) => p.p === "RP" },
];
const ranked = (save: MlbSave, is: (p: MPlayer) => boolean) => save.players.filter((p) => p.t >= -1 && is(p)).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1));
/** The shape the league starts with: the overalls of the best N players in each group, best first. */
export function captureNorm(save: MlbSave): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const g of GROUPS) out[g.key] = ranked(save, g.is).slice(0, g.n).map((p) => p.ovr);
  return out;
}
/**
 * Pull the league back toward the shape it started with: the 10th-best hitter is nudged toward what the
 * 10th-best hitter was on day one, and so on down the list. Who holds each rank is decided by growth
 * and aging; this only keeps the number of stars and the level of an average regular from drifting.
 */
export function anchorLeague(save: MlbSave) {
  const norm = save.norm;
  if (!norm) return;
  for (const g of GROUPS) {
    const target = norm[g.key];
    if (!target?.length) continue;
    for (let pass = 0; pass < 2; pass++) {
      const list = ranked(save, g.is);
      const tail = (target[target.length - 1] as number) - (list[target.length - 1]?.ovr ?? (target[target.length - 1] as number));
      for (let r = 0; r < list.length; r++) {
        const p = list[r] as MPlayer;
        const d = (r < target.length ? (target[r] as number) - p.ovr : tail) * DEV.anchor;
        if (Math.abs(d) < 0.5) continue;
        shift(save, p, d, EVEN_H, EVEN_P, null);
        const o = ovrOf(p, save.env);
        p.pot = Math.max(o, Math.min(99, p.pot + (o - p.ovr)));
        p.ovr = o;
      }
    }
  }
}

/** Everyone gets a year older: growth, decline, then the anchor. Returns the changes for your organization. */
export function runProgression(save: MlbSave): Change[] {
  const mine: Change[] = [];
  for (const p of save.players) {
    if (p.t < -1) continue;
    const c = progressPlayer(save, p, makeRng(mixSeed(save.seed, `prog:${save.season}:${p.id}`)));
    if (c && p.t === save.team) mine.push(c);
  }
  anchorLeague(save);
  return mine.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
}

/** Players who call it a career this winter. */
export function retirements(save: MlbSave): MPlayer[] {
  const out: MPlayer[] = [];
  const rng = makeRng(mixSeed(save.seed, `retire:${save.season}`));
  for (const p of save.players) {
    if (p.t < -1) continue;
    const age = ageIn(p.bd, save.season);
    const fa = p.t === -1;
    const done = age >= 42 || (age >= 36 && p.ovr < 64 && rng.next() < 0.6) || (fa && age >= 33 && p.ovr < 66) || (fa && p.ovr < 56) || (age >= 38 && p.ovr < 70 && rng.next() < 0.5);
    if (!done) continue;
    p.t = -2;
    p.ret = save.season;
    delete p.r40;
    delete p.c;
    out.push(p);
  }
  if (out.length) moved(save);
  return out;
}

// ---------------------------------------------------------------- the farm

/** Where a minor leaguer plays next year: by how good he is now, never more than one level up at a time. */
export function assignLevels(save: MlbSave, t: number) {
  for (const p of orgOf(save, t)) {
    if (p.lv === 0 || p.dfa) continue;
    const want: 1 | 2 | 3 | 4 | 5 = p.ovr >= 56 ? 1 : p.ovr >= 49 ? 2 : p.ovr >= 43 ? 3 : p.ovr >= 38 ? 4 : 5;
    if (p.r40) { p.lv = (want <= 2 ? want : 2) as Level; continue; }
    const age = ageIn(p.bd, save.season);
    let lv = want;
    if (lv < p.lv - 1) lv = Math.max(1, p.lv - 1) as 1 | 2 | 3 | 4 | 5;
    if (lv > p.lv + 1) lv = Math.min(5, p.lv + 1) as 1 | 2 | 3 | 4 | 5;
    // Old for a level with nothing left to learn there: move him up or he is organizational depth.
    if (age >= 24 && lv >= 4) lv = 3;
    p.lv = lv;
  }
}

const draw = (rng: Rng, n: number, p: number) => Math.max(0, Math.min(n, Math.round(n * p + rng.normal() * Math.sqrt(Math.max(0.01, n * p * (1 - p))))));

/** A minor-league season line from his ratings and his level. */
export function farmLine(save: MlbSave, p: MPlayer, rng: Rng): YearLine | null {
  const lv = Math.max(1, Math.min(4, p.lv)) as Level;
  const hs = save.steps.h;
  const ps = save.steps.p;
  const tm = save.teams[p.t]?.aff[lv - 1] ?? "";
  const health = 0.75 + rng.next() * 0.25;
  if (p.pt && isPitcherPos(p.p)) {
    const r = pitcherRates(p.pt, save.env);
    const k = expit(logit(r.k) - ((ps["k"] as number[])[lv] as number));
    const bb = expit(logit(r.bb) - ((ps["bb"] as number[])[lv] as number));
    const hrc = expit(logit(r.hrc) - ((ps["hrc"] as number[])[lv] as number));
    const sp = p.p === "SP";
    const bf = Math.round((sp ? 520 : 240) * health);
    const K = draw(rng, bf, k), BB = draw(rng, bf, bb);
    const contact = Math.max(0, bf - K - BB);
    const HR = draw(rng, contact, hrc);
    const H = HR + draw(rng, contact - HR, 0.31 - (lv - 1) * 0.002);
    const outs = Math.max(1, bf - BB - H);
    const er = Math.max(0, Math.round((H * 0.47 + BB * 0.33 + HR * 0.95) * (0.9 + rng.next() * 0.2) - outs * 0.085));
    const g = sp ? Math.round(24 * health) : Math.round(45 * health);
    const w = Math.round((outs / 27) * (0.5 + (4.4 - (er * 27) / outs) * 0.06));
    const line: PitLine = [g, sp ? g : 0, outs, H, er + Math.round(er * 0.08), er, HR, BB, K, Math.max(0, w), Math.max(0, Math.round(outs / 27) - w), sp ? 0 : Math.round(rng.next() * 8), 0, bf, 0, 0];
    return { y: save.season, tm, lv, p: line };
  }
  if (!p.h) return null;
  const r = batterRates(p.h, save.env);
  const k = expit(logit(r.k) - ((hs["k"] as number[])[lv] as number));
  const bb = expit(logit(r.bb) - ((hs["bb"] as number[])[lv] as number));
  const hrc = expit(logit(r.hrc) - ((hs["hrc"] as number[])[lv] as number));
  const babip = r.babip - ((hs["babip"] as number[])[lv] as number);
  const xbh = r.xbh - ((hs["xbh"] as number[])[lv] as number);
  const pa = Math.round(500 * health);
  const K = draw(rng, pa, k), BB = draw(rng, pa, bb), HBP = draw(rng, pa, 0.012);
  const contact = Math.max(0, pa - K - BB - HBP);
  const HR = draw(rng, contact, hrc);
  const hits = draw(rng, contact - HR, babip);
  const X = draw(rng, hits, xbh);
  const T = draw(rng, X, r.tri);
  const sf = Math.round(pa * 0.007);
  const ab = pa - BB - HBP - sf;
  const sb = Math.round(Math.max(0, (p.h[HA.stl] - 45) * 0.5) * health * (0.7 + rng.next() * 0.6));
  const line: BatLine = [Math.round(pa / 4.2), pa, ab, hits + HR, X - T, T, HR, Math.round((hits + HR + BB) * 0.38 + HR * 0.6), Math.round((hits + HR) * 0.42 + HR * 0.9), BB, K, sb, Math.round(sb * 0.25), HBP, sf, Math.round(pa * 0.018)];
  return { y: save.season, tm, lv, b: line };
}

/** Write this season onto every player's page: big-league lines from the season's stats, minor-league lines from the farm. */
export function recordSeason(save: MlbSave) {
  for (const p of save.players) {
    if (p.t < 0) continue;
    const b = save.bat[p.id];
    const pl = save.pit[p.id];
    const ab = save.teams[p.t]?.ab ?? "";
    let line: YearLine | null = null;
    if ((b && b[1] >= 30) || (pl && pl[2] >= 15)) {
      line = { y: save.season, tm: ab, lv: 0 };
      if (b && b[1] > 0 && !isPitcherPos(p.p)) line.b = [...b] as BatLine;
      if (pl && pl[2] > 0) line.p = [...pl] as PitLine;
    } else if (p.lv >= 1 || !p.r40) line = farmLine(save, p, makeRng(mixSeed(save.seed, `farm:${save.season}:${p.id}`)));
    if (!line) continue;
    const yrs = (p.yrs ??= []);
    yrs.push(line);
    if (yrs.length > (p.sv > 0 ? 8 : 3)) yrs.shift();
  }
}
