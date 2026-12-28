/**
 * Career · Football world — Part 4: the draft.
 *
 * The grade: production weighed by level of competition, combine results against real ranges, the ceiling
 * as scouts see it, age, position value, character and health. On the night he is one name on every team's
 * board: the real Rebuild league's draft, where each team values prospects its own way (need from its real
 * roster, its general manager's style, its own scouting noise). His name goes into that class with the
 * view scouts have of him, and each team adds what it saw of him in interviews and workouts.
 * Seven rounds, a trade up on the night when a team wants him badly enough, then undrafted signings.
 */
import { aiValue, bestFor, makePick, onClock } from "@/lib/rebuild/draft";
import { POS_ATTRS, ovrFrom } from "@/lib/rebuild/positions";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import type { CareerPlayer, DraftPick, DraftView, Fact, FootballPos } from "../../contract";
import { overallFor } from "../../open";
import { boardPlace, placeOf, worthAt } from "../../climb";
import { tables } from "../engine/tables";
import { hashId } from "@/lib/rebuild/ratings";
import { asEnginePlayer, meId, overallNow } from "./roster";
import type { NflWorld } from "./state";
import { clamp, rngFor } from "./util";
import { school } from "./schools";

// ---------------------------------------------------------------- the combine

export type CombineKey = "forty" | "bench" | "vert" | "broad" | "cone" | "shuttle";
export const COMBINE_NAME: Record<CombineKey, string> = { forty: "40-yard dash", bench: "Bench press (225 lb)", vert: "Vertical jump", broad: "Broad jump", cone: "3-cone drill", shuttle: "20-yard shuttle" };
export const COMBINE_UNIT: Record<CombineKey, string> = { forty: "s", bench: " reps", vert: '"', broad: '"', cone: "s", shuttle: "s" };
/** Lower is better for the timed events. */
const LOWER: Record<CombineKey, boolean> = { forty: true, bench: false, vert: false, broad: false, cone: true, shuttle: true };

/** Real combine averages and spreads for drafted players at each position (mean, standard deviation). */
export const COMBINE_NORMS: Record<string, Record<CombineKey, [number, number]>> = {
  QB: { forty: [4.8, 0.14], bench: [0, 0], vert: [31, 3], broad: [113, 6], cone: [7.1, 0.18], shuttle: [4.35, 0.15] },
  RB: { forty: [4.53, 0.09], bench: [19, 4], vert: [35, 3], broad: [120, 5], cone: [7.05, 0.17], shuttle: [4.3, 0.13] },
  WR: { forty: [4.48, 0.08], bench: [14, 3.5], vert: [36, 3], broad: [123, 6], cone: [6.95, 0.16], shuttle: [4.25, 0.12] },
  TE: { forty: [4.7, 0.1], bench: [19, 4], vert: [33.5, 3], broad: [118, 6], cone: [7.12, 0.18], shuttle: [4.4, 0.14] },
  EDGE: { forty: [4.7, 0.12], bench: [24, 4.5], vert: [33.5, 3], broad: [118, 6], cone: [7.2, 0.2], shuttle: [4.4, 0.14] },
  LB: { forty: [4.65, 0.11], bench: [21, 4], vert: [35, 3], broad: [120, 6], cone: [7.05, 0.17], shuttle: [4.3, 0.13] },
  CB: { forty: [4.47, 0.07], bench: [14, 3.5], vert: [37, 3], broad: [125, 6], cone: [6.95, 0.15], shuttle: [4.2, 0.12] },
  S: { forty: [4.53, 0.08], bench: [16, 3.5], vert: [36.5, 3], broad: [123, 6], cone: [6.98, 0.16], shuttle: [4.25, 0.12] },
};

/** His combine numbers from his ratings (and a seeded good or bad day). Wear makes him a step slower. */
export function combineNumbers(p: CareerPlayer, seed: number, skip: CombineKey[] = [], shift: Partial<Record<CombineKey, number>> = {}): Partial<Record<CombineKey, number>> {
  const rng = rngFor(seed, "combine", p.id);
  const r = (k: string, d = 60) => p.now[k] ?? d;
  const tired = p.wear / 400;
  const out: Partial<Record<CombineKey, number>> = {};
  const norms = COMBINE_NORMS[p.pos] ?? COMBINE_NORMS["WR"];
  const put = (k: CombineKey, v: number, dp: number) => {
    if (skip.includes(k)) return;
    // A played event moves the number by up to about half a standard deviation (drills.ts combineShift).
    const sd = norms?.[k]?.[1] ?? 0;
    const moved = v + (shift[k] ?? 0) * sd * (LOWER[k] ? -1 : 1);
    out[k] = Math.round(moved * 10 ** dp) / 10 ** dp;
  };
  put("forty", 4.25 + (99 - r("spd", 75)) / 44 + tired + rng.normal() * 0.03, 2);
  if (p.pos !== "QB") put("bench", Math.max(4, 8 + (r("str") - 50) * 0.45 + (p.body.wt - 200) / 12 + rng.normal() * 1.6), 0);
  put("vert", 26 + (r("acc") - 50) * 0.25 + (r("agi") - 50) * 0.1 - tired * 20 + rng.normal() * 1.2, 1);
  put("broad", 100 + (r("acc") - 50) * 0.4 + (r("spd") - 50) * 0.2 - (p.body.wt - 210) / 14 + rng.normal() * 2.5, 0);
  put("cone", 7.6 - (r("agi") - 60) * 0.025 + tired + rng.normal() * 0.06, 2);
  put("shuttle", 4.75 - (r("agi") - 50) * 0.012 + tired / 2 + rng.normal() * 0.04, 2);
  return out;
}

/** How each number compares with drafted players at his position, in standard deviations (+ = better). */
export function combineZ(pos: string, nums: Partial<Record<CombineKey, number>>): Partial<Record<CombineKey, number>> {
  const norms = COMBINE_NORMS[pos] ?? COMBINE_NORMS["WR"];
  const out: Partial<Record<CombineKey, number>> = {};
  for (const [k, v] of Object.entries(nums) as [CombineKey, number][]) {
    const [m, sd] = norms?.[k] ?? [0, 0];
    if (!sd) continue;
    out[k] = Math.round(((LOWER[k] ? m - v : v - m) / sd) * 100) / 100;
  }
  return out;
}

export function combineGrade(z: Partial<Record<CombineKey, number>>): { score: number; letter: string } {
  const vals = Object.values(z);
  // Sitting out an event reads as average, a little below.
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : -0.2;
  const score = Math.round(clamp(50 + avg * 25, 0, 100));
  const letter = avg >= 1 ? "A" : avg >= 0.35 ? "B" : avg >= -0.35 ? "C" : avg >= -1 ? "D" : "F";
  return { score, letter };
}

// ---------------------------------------------------------------- the grade

/** Position value: quarterbacks and edge rushers go early, running backs and safeties slide (PLAN.md). */
export const POS_VALUE: Record<string, number> = { QB: 5, EDGE: 3, CB: 1.5, WR: 1, TE: -1, LB: -1.5, S: -2, RB: -3 };

export interface GradeParts {
  now: number;
  ceiling: number;
  prod: number;
  combine: number;
  age: number;
  character: number;
  health: number;
  pos: number;
}

/** His overall at his ceilings, the way scouts project it. */
export const ceilingOvr = (p: CareerPlayer) => (p.open ? overallFor(tables()[p.pos as FootballPos], p, p.ceil) : ovrFrom(p.pos as Pos, Object.fromEntries(POS_ATTRS[p.pos as Pos].map((k) => [k, p.ceil[k] ?? p.now[k] ?? 50]))));

export function gradeParts(w: NflWorld, p: CareerPlayer, injuries: number): GradeParts {
  const ovr = overallNow(p);
  const prod = (w.prod ?? []).filter((x) => x.gs >= 4);
  // Later seasons count more; a weaker conference counts less.
  let ps = 40;
  if (prod.length) {
    let tot = 0;
    let wt = 0;
    prod.forEach((x, i) => {
      const weight = 1 + i * 0.6;
      tot += (x.sc - (x.power ? 0 : 5)) * weight;
      wt += weight;
    });
    ps = clamp(((tot / wt) - 55) * 2.4, 0, 100);
  }
  const comb = w.pre?.combine ? combineGrade(combineZ(p.pos, w.pre.combine as Partial<Record<CombineKey, number>>)).score : 50;
  const iv = Object.values(w.pre?.interviews ?? {});
  const character = clamp((iv.length ? iv.reduce((a, b) => a + b, 0) / iv.length : 60) - p.persona.me * 0.08, 0, 100);
  const ageAtDraft = p.age + (w.stage === "predraft" ? 0 : 0);
  return {
    now: clamp((ovr - 50) * 3, 0, 100),
    ceiling: clamp((ceilingOvr(p) - 70) * 3.4, 0, 100),
    prod: ps,
    combine: comb,
    age: clamp(100 - (ageAtDraft - 20) * 22, 0, 100),
    character,
    health: clamp(100 - p.wear * 0.6 - injuries * 7, 0, 100),
    pos: POS_VALUE[p.pos] ?? 0,
  };
}

export function draftGrade(parts: GradeParts): number {
  const g = parts.now * 0.38 + parts.ceiling * 0.17 + parts.prod * 0.17 + parts.combine * 0.08 + parts.age * 0.05 + parts.character * 0.05 + parts.health * 0.05 + parts.pos;
  return Math.round(clamp(g, 0, 100));
}

/** The pick the grade points to on its own (before the league exists): 90 → top 3, 78 → mid first, 65 → third round, under 46 → undrafted. */
export function pickFromGrade(grade: number): number | null {
  const pts: [number, number][] = [[95, 1], [88, 4], [80, 14], [74, 32], [68, 64], [62, 110], [56, 160], [50, 210], [46, 250]];
  if (grade < 46) return null;
  if (grade >= 95) return 1;
  for (let i = 1; i < pts.length; i++) {
    const [g1, n1] = pts[i] as [number, number];
    const [g0, n0] = pts[i - 1] as [number, number];
    if (grade >= g1) return Math.round(n0 + ((g0 - grade) / (g0 - g1)) * (n1 - n0));
  }
  return null;
}

/** A career that climbs (climb.ts): where a season's mock has him before there is a class. Null: not in it. */
export function climbPick(p: CareerPlayer, parts: GradeParts): number | null {
  const n = Math.round(placeOf("nfl", overallNow(p) + (p.climb?.f ?? 0) + besides(parts)));
  return n > 256 ? null : Math.max(1, n);
}

const PART_WORDS: Record<keyof GradeParts, [string, string]> = {
  now: ["Ready to play now", "Still raw"],
  ceiling: ["Scouts love his ceiling", "Scouts see a limited ceiling"],
  prod: ["Big production", "Thin production"],
  combine: ["Tested well", "Tested poorly"],
  age: ["Young for his class", "Older than most of the class"],
  character: ["Interviews went well", "Questions about his makeup"],
  health: ["Clean medicals", "Wear and injury history"],
  pos: ["Premium position", "A position teams wait on"],
};

export function upDown(parts: GradeParts): { up: string[]; down: string[] } {
  const up: string[] = [];
  const down: string[] = [];
  for (const k of Object.keys(PART_WORDS) as (keyof GradeParts)[]) {
    const v = parts[k];
    const [good, bad] = PART_WORDS[k];
    if (k === "pos") {
      if (v >= 3) up.push(good);
      else if (v <= -2) down.push(bad);
      continue;
    }
    if (v >= 70) up.push(good);
    else if (v <= 38) down.push(bad);
  }
  return { up, down };
}

// ---------------------------------------------------------------- him as a prospect in the real class

/** How far the scouts' view sits above or below his true rating: production, testing, interviews. */
export function scoutLean(parts: GradeParts): number {
  // Production is the loudest voice in a draft room: a player who didn't produce is graded well under his tools.
  return clamp((parts.prod - LEAN.prodAt) / LEAN.prod + (parts.combine - 50) / 14 + (parts.character - 60) / 15 + (parts.health - 75) / 15, LEAN.lo, LEAN.hi);
}

/** The scouts' lean (tuned on seeded whole careers: HANDOFF.md has the table). */
export const LEAN = { prodAt: 70, prod: 5, lo: -14, hi: 7, doubt: 18 };

/**
 * What teams pay for a position on top of Rebuild's own valuation: running backs, safeties, linebackers and tight
 * ends wait; quarterbacks and edge rushers don't (PLAN.md).
 */
export const POS_DRAFT: Record<string, number> = { QB: 2, EDGE: 1.5, CB: 0.5, WR: -1, TE: -3, LB: -3, S: -4, RB: -7 };

export function asProspect(p: CareerPlayer, parts: GradeParts, year: number, rk: number): Player {
  const me = asEnginePlayer(p, -1);
  // The consensus can be wrong about anyone: a seeded read of him, a few points either way, that no stat explains.
  const doubt = (rngFor(hashId(p.id), "consensus").next() - 0.5) * LEAN.doubt;
  const lean = scoutLean(parts) + doubt;
  // Teams can't see a ceiling he hasn't shown: the room above him counts in full only with production behind it,
  // and no prospect is graded more than about eighteen points above what he is (Rebuild's real classes sit 5 to 18 above).
  const shown = 0.35 + 0.65 * Math.min(1, parts.prod / 70);
  const room = Math.min(18, Math.max(0, ceilingOvr(p) - me.ovr)) * shown;
  const pot = Math.round(me.ovr + room);
  return {
    ...me,
    t: -1,
    st: "fa",
    pot,
    pr: { y: year, rk, kn: 30, seen: Math.round(me.ovr + lean), seenPot: Math.round(pot + lean), ...(parts.health < 45 ? { med: 1 as const } : {}) },
  };
}

/** What the boards make of one of the class. */
const boardOf = (x: Player) => 0.7 * (0.5 * (x.pr?.seen ?? x.ovr) + 0.5 * x.ovr) + 0.3 * (0.5 * (x.pr?.seenPot ?? x.pot) + 0.5 * x.pot) + (POS_VALUE[x.p] ?? 0) * 0.3;
/** His consensus board rank among the real class. */
export function boardRank(save: RebuildSave, me: Player): number {
  const v = boardOf;
  const mine = v(me);
  return 1 + save.prospects.filter((x) => x.id !== me.id && v(x) > mine).length;
}

/** What a team adds for him from its interview and private workout. */
export const teamLean = (w: NflWorld, ab: string, pos = "") => ((w.pre?.interviews[ab] ?? 60) - 60) / 8 + (w.pre?.workouts.includes(ab) ? 2 : 0) + (POS_DRAFT[pos] ?? 0);
/** A career that climbs (climb.ts): what is not his game, in points of overall. It moves him a few places, no more. */
const besides = (g: GradeParts) => clamp((g.combine - 50) / 90 + (g.character - 60) / 90 + (g.health - 80) / 90, -0.7, 0.7);

/** Put him into the league's class (replacing an older copy of him). */
export function enterClass(w: NflWorld, save: RebuildSave, p: CareerPlayer, injuries: number): Player {
  const parts = gradeParts(w, p, injuries);
  const id = meId(p);
  save.prospects = save.prospects.filter((x) => x.id !== id);
  const draftYear = save.draft?.y ?? save.season;
  const draftee = asProspect(p, parts, draftYear, 0);
  // (Draft night reads out where he played: without it his own card said "WR,".)
  if (w.col) draftee.col = school(w.col.ab).name;
  if (p.climb && draftee.pr) {
    // Where his overall has him in this class: they see him that much better or worse than he is.
    const by = worthAt(save.prospects.map(boardOf), boardPlace("nfl", draftee.ovr + p.climb.f + besides(parts))), pr = { ...draftee.pr, seen: draftee.ovr, seenPot: draftee.pot };
    const more = (by - boardOf({ ...draftee, pr })) * 2;
    draftee.pr = { ...pr, seen: pr.seen + more, seenPot: pr.seenPot + more };
  }
  draftee.pr = { ...(draftee.pr as NonNullable<Player["pr"]>), rk: boardRank(save, draftee) };
  save.prospects.push(draftee);
  return draftee;
}

// ---------------------------------------------------------------- the night

export interface NightResult {
  picks: DraftPick[];
  /** Overall pick he went at, or null for undrafted. */
  at: number | null;
  round: number | null;
  team: number | null;
  trade?: string;
}

/**
 * Run the league's draft pick by pick. At every pick the team on the clock takes the prospect it values
 * most (Rebuild's own valuation, so needs come from its real roster), with its own read on him added in.
 * When a team picking soon wants him much more than the team on the clock, it may trade up.
 */
export function runDraft(w: NflWorld, save: RebuildSave, p: CareerPlayer, seed: number, opts: { mock?: boolean } = {}): NightResult {
  const d = save.draft;
  if (!d) return { picks: [], at: null, round: null, team: null };
  const id = meId(p);
  const rng = rngFor(seed, opts.mock ? "mock" : "night", d.y);
  const out: DraftPick[] = [];
  let at: number | null = null;
  let round: number | null = null;
  let team: number | null = null;
  let trade: string | undefined;
  // A mock draft gets each team's read wrong by a few points: mocks can be wrong.
  const mockNoise: Record<number, number> = {};
  const view = (t: number, pl: Player, r: number) => {
    let v = aiValue(save, t, pl, r);
    if (pl.id === id) {
      v += teamLean(w, save.teams[t]?.ab ?? "", p.climb ? "" : pl.p);
      if (opts.mock) v += (mockNoise[t] ??= rng.normal() * 2.2);
    }
    return v;
  };
  let guard = 400;
  while (d.on < d.slots.length && guard-- > 0) {
    const slot = onClock(d);
    if (!slot) break;
    const mine = save.prospects.find((x) => x.id === id);
    const best = bestFor(save, slot.own, slot.r);
    let pick = best;
    if (mine && best && best.id !== id && view(slot.own, mine, slot.r) >= view(slot.own, best, slot.r)) pick = mine;
    // A trade up for him: a team in the next dozen picks that wants him a lot more than the team on the clock does.
    if (mine && pick?.id !== id && !trade && !opts.mock) {
      const later = d.slots.slice(d.on + 1, d.on + 13).filter((s) => s.own !== slot.own);
      for (const s of later) {
        const theirBest = bestFor(save, s.own, s.r);
        const want = view(s.own, mine, slot.r) - (theirBest && theirBest.id !== id ? view(s.own, theirBest, slot.r) : -99);
        if (want > 3 && rng.next() < 0.4) {
          const up = s.own;
          const down = slot.own;
          trade = `The ${save.teams[up]?.nick ?? "team"} traded up with the ${save.teams[down]?.nick ?? "team on the clock"} to get him`;
          // The two picks change hands: the team moving up takes this one.
          s.own = down;
          slot.own = up;
          pick = mine;
          break;
        }
      }
    }
    if (!pick) break;
    const n = slot.n;
    const r = slot.r;
    const own = slot.own;
    makePick(save, pick.id);
    const tm = save.teams[own];
    const pl = save.players.find((x) => x.id === pick?.id);
    out.push({ round: r, pick: n, team: tm?.n ?? "", ab: tm?.ab ?? "", c: tm?.c ?? "#333333", name: pl?.n ?? pick.n, pos: pick.p, from: pick.col || "", ...(pick.id === id ? { me: true } : {}), ...(slot.note ? { say: slot.note } : {}), ...(pick.id === id && trade ? { traded: trade } : {}) });
    if (pick.id === id) {
      at = n;
      round = r;
      team = own;
      // A mock only needs to know where he goes.
      if (opts.mock) break;
    }
  }
  return { picks: out, at, round, team, ...(trade ? { trade } : {}) };
}

/** Teams most likely to take him, best first, with the reason in plain words. */
export function interested(w: NflWorld, save: RebuildSave, p: CareerPlayer): { name: string; ab: string; c: string; why: string }[] {
  const d = save.draft;
  const id = meId(p);
  const me = save.prospects.find((x) => x.id === id);
  if (!d || !me) return [];
  const rows: { t: number; v: number }[] = [];
  for (let t = 0; t < save.teams.length; t++) {
    const first = d.slots.find((s) => s.own === t && !s.id);
    if (!first) continue;
    rows.push({ t, v: aiValue(save, t, me, first.r) + teamLean(w, save.teams[t]?.ab ?? "", me.p) });
  }
  return rows
    .sort((a, b) => b.v - a.v)
    .slice(0, 5)
    .map(({ t }) => {
      const tm = save.teams[t];
      const ab = tm?.ab ?? "";
      const why = w.pre?.workouts.includes(ab) ? "Private workout went well" : (w.pre?.interviews[ab] ?? 60) >= 70 ? "Liked your interview" : needWords(save, t, p.pos);
      return { name: tm?.n ?? "", ab, c: tm?.c ?? "#333333", why };
    });
}

function needWords(save: RebuildSave, t: number, pos: string): string {
  const starters = save.players.filter((x) => x.t === t && x.p === pos).sort((a, b) => b.ovr - a.ovr);
  const top = starters[0];
  if (!top || top.ovr < 70) return `Needs a ${pos}`;
  if (top.age >= 30) return `Their ${pos} is getting older`;
  return "Best player available on their board";
}

/** The draft view for the screens. */
export function draftViewOf(w: NflWorld, p: CareerPlayer, injuries: number, save: RebuildSave | null, proj: number | null): DraftView {
  const parts = gradeParts(w, p, injuries);
  const grade = draftGrade(parts);
  const { up, down } = upDown(parts);
  const center = proj ?? pickFromGrade(grade);
  const spread = center == null ? 0 : Math.max(3, Math.round(center * 0.3));
  return {
    grade,
    proj: center == null ? null : [Math.max(1, center - spread), Math.min(260, center + spread)],
    line: w.mocks.slice(-20),
    up,
    down,
    teams: save ? interested(w, save, p) : [],
  };
}

export function draftFacts(res: NightResult, save: RebuildSave, projected: number | null): Fact[] {
  const facts: Fact[] = [];
  if (res.at == null) {
    facts.push({ k: "draft.undrafted", t: "Went undrafted" });
    return facts;
  }
  const tm = save.teams[res.team ?? 0];
  facts.push({ k: "draft.pick", v: res.at, t: `Drafted No. ${res.at} overall by the ${tm?.n ?? ""}` });
  facts.push({ k: "draft.round", v: res.round ?? 0, t: `Round ${res.round}` });
  facts.push({ k: "team", v: tm?.ab ?? "", t: `Joined the ${tm?.n ?? ""}` });
  if (projected != null) {
    const gap = res.at - projected;
    if (gap >= 12) facts.push({ k: "draft.slide", v: gap, t: `Slid ${gap} picks past where the mocks had him` });
    else if (gap <= -12) facts.push({ k: "draft.rise", v: -gap, t: `Went ${-gap} picks earlier than the mocks said` });
  }
  if (res.trade) facts.push({ k: "trade", v: tm?.ab ?? "", t: res.trade });
  return facts;
}
