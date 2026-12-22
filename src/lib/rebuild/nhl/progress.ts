/**
 * Rebuild NHL — how players change from one season to the next. Pure, seeded.
 *
 * A young player closes part of the gap to his ceiling each summer; how much depends on his
 * age, his hidden trait and arc, and whether he played. Past his peak he slips, skating first.
 * anchorLeague then nudges every rank toward the starting league's ratings by rank, so the
 * number of stars and the level of a regular stay steady over decades (without it, long
 * saves inflate). Retirements go by age, rating and whether anyone still wants him.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { fitAttrs, groupOf, overallOf, roleOf, shotTend } from "./ratings";
import { playerMap, type HSave } from "./season";
import { arcOf, GROW, peakOf, traitOf } from "./traits";
import { clamp, GL_ATTRS, pts, SK_ATTRS, type HAttr, type HPlayer, type HStat, type HYear } from "./types";

export interface Change {
  id: string;
  n: string;
  t: number;
  from: number;
  to: number;
  age: number;
}

/** League strength against the NHL, for making up a plausible season line for a prospect playing elsewhere. */
const LG_FACTOR: Record<string, number> = { AHL: 0.39, NCAA: 0.3, OHL: 0.14, WHL: 0.14, QMJHL: 0.115, USHL: 0.13, NTDP: 0.13, KHL: 0.74, SHL: 0.57, Liiga: 0.44, NL: 0.46, Czechia: 0.44, MHL: 0.07, "U20 Nationell": 0.085, HockeyAllsvenskan: 0.32, Slovakia: 0.25 };

/** His style stays his own; how much he shoots moves with how dangerous he has become. */
function reTend(p: HPlayer, before: HPlayer["a"]) {
  if (p.p === "G") return;
  const own = clamp(p.td.s - shotTend(before), -25, 25);
  p.td = { ...p.td, s: clamp(Math.round(shotTend(p.a) + own), 1, 99) };
}

/** One summer for one player. Returns the change in his overall. */
function develop(save: HSave, p: HPlayer, rng: ReturnType<typeof makeRng>, played: number, coachDev: number): number {
  const [growEnd, decline] = peakOf(p);
  const trait = traitOf(p);
  const before = p.ovr;
  let delta: number;
  if (p.age < growEnd) {
    const gap = Math.max(0, p.pot - p.ovr);
    // He closes a share of the gap each year; an early arc front-loads it, a late arc saves it.
    const yearsLeft = growEnd - p.age + 1;
    let share = (1 / yearsLeft) * (p.age <= 21 ? 1.4 : 1.2);
    const arc = arcOf(p);
    if (arc === 0) share *= p.age <= 20 ? 1.5 : 0.9;
    if (arc === 2) share *= p.age <= 21 ? 0.6 : 1.25;
    share = clamp(share * GROW[trait] * (0.85 + played * 0.3) * (1 + (coachDev - 72) / 220), 0.05, 0.9);
    delta = gap * share + rng.normal() * 1.1;
    // Now and then a player jumps or stalls for a year.
    const u = rng.next();
    if (u < 0.05) delta += 2 + rng.next() * 2.5;
    else if (u > 0.94) delta -= 1.5 + rng.next() * 2;
    delta = Math.min(delta, gap + 1);
    // Even the best prospects climb a step at a time: past five points in a year, only part of the rest shows up.
    if (delta > 5) delta = 5 + (delta - 5) * 0.4;
  } else if (p.age < decline) {
    delta = rng.normal() * 0.9 + (p.pot > p.ovr ? 0.3 : 0);
  } else {
    const over = p.age - decline;
    delta = -(0.3 + 0.22 * over) + rng.normal() * 1.0;
    if (trait >= 2) delta += 0.3;
  }
  const target = Math.round(clamp(before + delta, 35, 99));
  if (target === before) return 0;
  const a = { ...p.a } as Record<string, number>;
  const keys: HAttr[] = p.p === "G" ? GL_ATTRS : SK_ATTRS;
  if (target < before && p.age >= decline) {
    // Decline: legs and stamina go first, hands and head last.
    const drop = before - target;
    const fast: HAttr[] = p.p === "G" ? ["gre"] : ["skt", "end", "phy"];
    for (const k of fast) if (a[k] != null) a[k] = Math.max(30, (a[k] as number) - Math.round(drop * 1.4));
  } else if (target > before) {
    // Growth leans toward what he already does best.
    const best = [...keys].filter((k) => k !== "fo" && k !== "dis" && k !== "end" && k !== "gst").sort((x, y) => (a[y] ?? 0) - (a[x] ?? 0))[0];
    if (best && a[best] != null) a[best] = Math.min(99, (a[best] as number) + 1);
  }
  // A goalie's stamina follows the workload his level earns him.
  if (p.p === "G" && a["gst"] != null) a["gst"] = Math.round(a["gst"] + (clamp(58 + (target - 68) * 1.25, 52, 95) - a["gst"]) * 0.35);
  p.a = fitAttrs(p.p, a, target);
  p.ovr = overallOf(p.p, p.a);
  if (p.pot < p.ovr) p.pot = p.ovr;
  if (p.age >= decline) p.pot = p.ovr;
  return p.ovr - before;
}

/** The starting league's ratings by rank in each group (saved once, used every summer by anchorLeague). */
export function leagueNorm(players: HPlayer[]): Record<string, number[]> {
  const out: Record<string, number[]> = { F: [], D: [], G: [] };
  for (const p of players) if (p.st === "nhl" || p.st === "ir" || p.st === "ltir" || p.st === "ahl") (out[groupOf(p.p)] as number[]).push(p.ovr);
  for (const g of Object.keys(out)) (out[g] as number[]).sort((a, b) => b - a);
  return out;
}

/** Pull each rank part of the way back to where that rank sat in the starting league. */
export function anchorLeague(save: HSave, norm: Record<string, number[]>) {
  for (const g of ["F", "D", "G"] as const) {
    const list = save.players.filter((p) => groupOf(p.p) === g && (p.st === "nhl" || p.st === "ir" || p.st === "ltir" || p.st === "ahl" || p.st === "fa")).sort((a, b) => b.ovr - a.ovr);
    const ref = norm[g] ?? [];
    list.forEach((p, i) => {
      if (i >= ref.length) return;
      const want = ref[i];
      if (want == null) return;
      const gap = want - p.ovr;
      const move = Math.sign(gap) * Math.floor(Math.abs(gap) * 0.5 + 0.5);
      if (!move) return;
      const was = p.a;
      p.a = fitAttrs(p.p, p.a, clamp(p.ovr + move, 35, 99));
      p.ovr = overallOf(p.p, p.a);
      if (p.pot < p.ovr) p.pot = p.ovr;
      reTend(p, was);
    });
  }
}

export interface Retired {
  id: string;
  n: string;
  t: number;
  age: number;
  gp: number;
  pts: number;
  ovr: number;
}

const careerOf = (save: HSave, id: string) => {
  const pre = save.pre[id];
  const mine = save.car[id] ?? [];
  return { gp: (pre?.gp ?? 0) + mine.reduce((s, x) => s + (x[2].gp ?? 0), 0), pts: pts(pre) + mine.reduce((s, x) => s + pts(x[2]), 0) };
};

/**
 * The end of a season for every player: the year goes on his card and into his career line,
 * experience ticks up, and some players retire. `ended` is the season that just finished.
 * Call before the stats are cleared.
 */
export function wrapPlayers(save: HSave, ended: number): Retired[] {
  const retired: Retired[] = [];
  const keep: HPlayer[] = [];
  for (const p of save.players) {
    if (p.st === "dp") {
      keep.push(p);
      continue;
    }
    const rng = makeRng(mixSeed(save.seed, `wrap:${ended}:${p.id}`));
    const line: HStat | undefined = save.stats[p.id];
    const gp = line?.gp ?? 0;
    const yrs: HYear[] = p.yrs ?? [];
    const teamAb = p.t >= 0 ? (save.teams[p.t]?.ab ?? "") : "";
    if (gp > 0 && line) {
      yrs.push(p.p === "G" ? [ended, "NHL", teamAb, gp, line.w ?? 0, Math.round((1 - (line.ga ?? 0) / Math.max(1, line.sa ?? 1)) * 1000)] : [ended, "NHL", teamAb, gp, line.g ?? 0, line.a ?? 0]);
      (save.car[p.id] ??= []).push([ended, teamAb, { ...line }]);
    } else if (p.st === "ahl" || p.st === "out") {
      // A plausible line where he actually played, from his rating and that league's strength.
      const lg = p.st === "ahl" ? "AHL" : (p.lg ?? "");
      const f = LG_FACTOR[lg];
      if (f && p.p !== "G") {
        const games = lg === "AHL" ? 62 + Math.floor(rng.next() * 10) : lg === "NCAA" ? 34 + Math.floor(rng.next() * 6) : 50 + Math.floor(rng.next() * 16);
        const perGame = clamp(((p.ovr - (p.p === "D" ? 55.5 : 52.5)) / (p.p === "D" ? 0.62 : 0.5) / 82 / f) * (0.85 + rng.next() * 0.3), 0.05, 2.2);
        const total = Math.round(perGame * games);
        const goals = Math.round(total * (p.p === "D" ? 0.22 : 0.42) * (0.8 + rng.next() * 0.4));
        yrs.push([ended, lg, p.st === "ahl" ? (save.teams[p.t]?.ahl ?? "") : (p.club ?? ""), games, goals, Math.max(0, total - goals)]);
      }
    }
    if (yrs.length) p.yrs = yrs.slice(-6);
    if (gp >= (p.p === "G" ? 20 : 40)) p.exp++;
    if (p.st === "nhl" || p.st === "ahl" || p.st === "ir" || p.st === "ltir" || gp > 0) p.pro++;
    // Retirement, on the age he'll be next season.
    const age = p.age + 1;
    const u = rng.next();
    const hasDeal = !!p.k && p.k.s + p.k.cap.length - 1 > ended;
    const old = age >= (p.p === "G" ? 37 : 36);
    const fading = age >= 34 && p.ovr < 71;
    const quit = !hasDeal ? (old && u < 0.4 + (age - 36) * 0.15) || (fading && u < 0.4) || (age >= 40 && u < 0.9) : age >= 41 && u < 0.5;
    const washed = !hasDeal && age >= 29 && p.ovr < 62 && (p.st === "ahl" || p.st === "fa") && u < 0.6;
    if (quit || washed) {
      const c = careerOf(save, p.id);
      if (c.gp >= 300 || p.t === save.team) retired.push({ id: p.id, n: p.n, t: p.t, age: p.age, gp: c.gp, pts: c.pts, ovr: p.ovr });
      continue;
    }
    keep.push(p);
  }
  save.players = keep;
  playerMap(save);
  return retired.sort((a, b) => b.gp - a.gp).slice(0, 20);
}

/**
 * Training camp: every player is a year older and has developed (or slipped) over the summer,
 * then the league is anchored. `ended` is the season that just finished (its stats decide who played).
 */
export function runCamp(save: HSave, ended: number, norm: Record<string, number[]>): Change[] {
  const all: Change[] = [];
  for (const p of save.players) {
    if (p.st === "dp") continue;
    const rng = makeRng(mixSeed(save.seed, `dev:${ended}:${p.id}`));
    const gp = save.stats[p.id]?.gp ?? 0;
    const full = p.p === "G" ? 45 : 70;
    // Playing matters: NHL games most, a full year in the AHL or juniors nearly as much for a prospect, sitting least.
    const played = Math.max(p.st === "ahl" || p.st === "out" ? 0.75 : 0.2, clamp(gp / full, 0, 1));
    const coachDev = p.t >= 0 ? (save.coaches[p.t]?.dev ?? 72) : 72;
    const from = p.ovr;
    const before = p.a;
    develop(save, p, rng, played, coachDev);
    p.age++;
    delete p.inj;
    if (p.st === "ir" || p.st === "ltir") p.st = "nhl";
    p.role = roleOf(p.p, p.a, p.ovr);
    // His style stays his own; how much he shoots moves with how dangerous he has become.
    reTend(p, before);
    if (p.t >= 0 && p.ovr !== from) all.push({ id: p.id, n: p.n, t: p.t, from, to: p.ovr, age: p.age });
  }
  anchorLeague(save, norm);
  for (const p of save.players) {
    if (p.st === "dp") continue;
    (p.rh ??= []).push([ended + 1, p.ovr]);
    if (p.rh.length > 12) p.rh.shift();
  }
  return all;
}
