/**
 * Rebuild — draft prospects and scouting. Pure.
 *
 * A class comes from a public big board (2027 in full, a few 2028 names) or is
 * generated. Each prospect has true ratings (the Player fields) and a scouting
 * file (ProspectInfo): the consensus view everyone sees and how well YOUR scouts
 * know him. The board shows ranges that always contain the truth and narrow as
 * knowledge grows. Every roll is seeded by the save, so a class can't be rerolled.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed, type Rng } from "../games/rng";
import type { RawProspect } from "./pack";
import { archetypeFor, clampRating, ovrFrom, POSITIONS, potGrade } from "./positions";
import { prospectTrait } from "./traits";
import { buildAttrs, DEFAULT_SPEED, hashId } from "./ratings";
import type { RebuildSave } from "./season";
import type { Dev, Player, Pos } from "./types";

/** Overall the consensus expects from a board rank (most rookies land 55–77). */
const RANK_OVR: [number, number][] = [
  [1, 77],
  [10, 74],
  [32, 71],
  [64, 68],
  [100, 65.5],
  [160, 62],
  [224, 59],
  [300, 55],
  [400, 52],
];

export function rankToRookieOvr(rank: number): number {
  for (let i = 1; i < RANK_OVR.length; i++) {
    const [r1, o1] = RANK_OVR[i - 1] as [number, number];
    const [r2, o2] = RANK_OVR[i] as [number, number];
    if (rank <= r2) return o1 + ((o2 - o1) * (rank - r1)) / (r2 - r1);
  }
  return 50;
}

/** Quarterbacks arrive further from their peak; kickers ready to go. */
const POS_ROOKIE: Partial<Record<Pos, number>> = { QB: -3, OT: -1, K: 3, P: 3 };

/** Typical size by position (inches, pounds). */
const SIZE: Record<Pos, [number, number]> = { QB: [75, 220], RB: [70, 210], WR: [73, 198], TE: [77, 250], OT: [78, 315], IOL: [76, 312], EDGE: [76, 258], IDL: [75, 305], LB: [74, 235], CB: [72, 192], S: [72, 205], K: [72, 195], P: [74, 210] };

/** How many of each position a generated class has. */
const CLASS_MIX: Record<Pos, number> = { QB: 18, RB: 24, WR: 40, TE: 18, OT: 26, IOL: 32, EDGE: 32, IDL: 30, LB: 28, CB: 34, S: 22, K: 4, P: 4 };

export const CLASS_SIZE = Object.values(CLASS_MIX).reduce((a, b) => a + b, 0);

/** Scouting costs (points). */
export const SCOUT_ONE = 3;
export const SCOUT_POS = 6;
/** Points the user's staff earns each regular-season week. */
export const SCOUT_WEEKLY = 4;

// ---------------------------------------------------------------- building a prospect

interface Seed {
  n: string;
  p: Pos;
  col: string;
  ht: number;
  wt: number;
  rk: number;
  real: boolean;
  /** Position-strength shift for generated classes (−2…+3). */
  shift?: number;
}

function build(save: RebuildSave, year: number, s: Seed, rng: Rng): Player {
  const id = `pr${year}-${hashId(`${save.seed}:${year}:${s.n}:${s.rk}`).toString(36)}`;
  const seen = Math.round(rankToRookieOvr(s.rk) + (POS_ROOKIE[s.p] ?? 0) + (s.shift ?? 0));
  // Hidden truth: usually close to the consensus, sometimes far off.
  const roll = rng.next();
  const red = roll < 0.07 && s.rk <= 160;
  const gem = !red && roll > 0.94 && s.rk > 40;
  const ww = !red && !gem && rng.next() < 0.06;
  const med = rng.next() < 0.07;
  let ovr = seen + rng.normal() * 3 - (ww ? 4 : 0) - (red ? 2 : 0) + (gem ? 1 : 0);
  ovr = Math.max(42, Math.min(82, Math.round(ovr)));
  const room = 9 + (s.rk <= 32 ? 7 : s.rk <= 100 ? 4 : 1) + rng.normal() * 2.5;
  const seenPot = clampRating(Math.round(seen + Math.max(4, room)));
  let pot = seenPot + rng.normal() * 4 - (red ? 12 : 0) + (gem ? 10 : 0);
  pot = clampRating(Math.round(Math.max(ovr + 2, pot)));
  // His development trait: the board moves the odds, it never decides them (traits.ts).
  const dev = prospectTrait(save.seed, id, s.rk, gem ? "gem" : red ? "red" : null) as Dev;
  // Physical tools: measured speed is part of the identity of a prospect.
  const spd = clampRating(DEFAULT_SPEED[s.p] + rng.normal() * 3.5 + (ww ? 5 : 0) + (seen - 66) * 0.15);
  const a = buildAttrs(s.p, ovr, { fixed: { spd }, lean: ww ? { acc: 0.8, agi: 0.6, str: 0.6 } : {} }, hashId(id));
  const realOvr = ovrFrom(s.p, a);
  const age = 21 + (rng.next() < 0.55 ? 1 : 0) + (rng.next() < 0.15 ? 1 : 0);
  const [h0, w0] = SIZE[s.p];
  const p: Player = {
    id,
    n: s.n,
    p: s.p,
    t: -2,
    j: "",
    age,
    ht: s.ht || Math.round(h0 + rng.normal() * 1.6),
    wt: s.wt || Math.round(w0 + rng.normal() * 9),
    col: s.col,
    exp: 0,
    dy: year,
    dr: 0,
    dp: 0,
    h: "",
    e: "",
    ovr: realOvr,
    pot: Math.max(realOvr + 1, pot),
    dev,
    arch: archetypeFor(s.p, a),
    a,
    st: "fa",
    pr: { y: year, rk: s.rk, kn: s.real ? 20 : 10, seen, seenPot, ...(s.real ? { real: 1 as const } : {}), ...(ww ? { ww: 1 as const } : {}), ...(med ? { med: 1 as const } : {}), ...(red ? { red: 1 as const } : {}) },
  };
  if (med) p.fr = 1;
  return p;
}

// ---------------------------------------------------------------- names and schools

interface Pools {
  first: string[];
  last: string[];
  cols: string[];
  taken: Set<string>;
}

function pools(save: RebuildSave): Pools {
  const first: string[] = [];
  const last: string[] = [];
  const cols: string[] = [];
  const taken = new Set<string>();
  const add = (p: Player) => {
    const parts = p.n.split(" ").filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
    if (parts.length >= 2) {
      first.push(parts[0] as string);
      last.push(parts.slice(1).join(" "));
    }
    if (p.col) cols.push(p.col);
    taken.add(p.n.toLowerCase());
  };
  for (const p of save.players) add(p);
  for (const p of save.prospects ?? []) add(p);
  return { first, last, cols, taken };
}

function nameFrom(pl: Pools, rng: Rng): string {
  for (let i = 0; i < 20; i++) {
    const n = pickName(rng, pl.first, pl.last, (x) => pl.taken.has(x.toLowerCase()));
    if (!pl.taken.has(n.toLowerCase())) {
      pl.taken.add(n.toLowerCase());
      return n;
    }
  }
  return pickName(rng, pl.first, pl.last);
}

// ---------------------------------------------------------------- classes

/** Strength of each position group in a generated class (news can tell the user a year ahead). */
export function classStrength(save: RebuildSave, year: number): Record<Pos, number> {
  const rng = makeRng(mixSeed(save.seed, `class-strength:${year}`));
  const out = {} as Record<Pos, number>;
  for (const pos of POSITIONS) out[pos] = Math.round((rng.next() * 5 - 2) * 10) / 10;
  return out;
}

/**
 * Build a whole draft class. Real board names come first at their board rank;
 * generated players fill every other rank so each class has CLASS_SIZE players.
 */
export function buildClass(save: RebuildSave, year: number, raw: RawProspect[] = []): Player[] {
  const rng = makeRng(mixSeed(save.seed, `class:${year}`));
  const pl = pools(save);
  const strength = classStrength(save, year);
  const usedRanks = new Set(raw.map((r) => r.rk));
  const seeds: Seed[] = raw.map((r) => ({ ...r, real: true }));
  // Fill the rest by position mix, then give them the open ranks by how good they look.
  const have: Partial<Record<Pos, number>> = {};
  for (const r of raw) have[r.p] = (have[r.p] ?? 0) + 1;
  const gen: Seed[] = [];
  for (const pos of POSITIONS) {
    const want = Math.max(0, Math.round(CLASS_MIX[pos] * (raw.length >= CLASS_SIZE * 0.8 ? 0.12 : 1)) - (raw.length >= CLASS_SIZE * 0.8 ? 0 : (have[pos] ?? 0)));
    const extra = pos === "K" || pos === "P" ? Math.max(want, 4) : want;
    for (let i = 0; i < extra; i++) {
      const [h0, w0] = SIZE[pos];
      gen.push({ n: nameFrom(pl, rng), p: pos, col: rng.pick(pl.cols), ht: Math.round(h0 + rng.normal() * 1.6), wt: Math.round(w0 + rng.normal() * 9), rk: 0, real: false, shift: strength[pos] });
    }
  }
  // Specialists rank late; everyone else is shuffled with a lean from class strength.
  const order = gen
    .map((g) => ({ g, key: rng.next() * 100 - (g.shift ?? 0) * 6 + (g.p === "K" || g.p === "P" ? 120 : 0) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.g);
  let r = 1;
  for (const g of order) {
    while (usedRanks.has(r)) r++;
    g.rk = r;
    usedRanks.add(r);
  }
  seeds.push(...order);
  return seeds.sort((a, b) => a.rk - b.rk).map((s) => build(save, year, s, rng));
}

// ---------------------------------------------------------------- what the user sees

export interface Range {
  lo: number;
  hi: number;
}

/** Half-width of a range at a knowledge level (2 points at full knowledge, 12 at none). */
const width = (kn: number) => Math.round(2 + 10 * (1 - Math.max(0, Math.min(100, kn)) / 100));

/** A range around the true value that always contains it; where it sits inside is fixed per prospect. */
function around(id: string, salt: string, truth: number, kn: number): Range {
  const w = width(kn);
  const share = 0.2 + ((hashId(`${id}:${salt}`) % 1000) / 1000) * 0.6;
  const lo = Math.round(truth - w * 2 * share);
  return { lo: Math.max(35, lo), hi: Math.min(99, lo + w * 2) };
}

export const ovrRange = (p: Player): Range => around(p.id, "o", p.ovr, p.pr?.kn ?? 0);
export const potRange = (p: Player): Range => around(p.id, "p", p.pot, p.pr?.kn ?? 0);

export function potRangeText(p: Player): string {
  const r = potRange(p);
  const a = potGrade(r.lo);
  const b = potGrade(r.hi);
  return a === b ? a : `${a}–${b}`;
}

/** Flags the user has uncovered (each needs enough knowledge). */
export function knownFlags(p: Player): { ww: boolean; med: boolean; red: boolean } {
  const kn = p.pr?.kn ?? 0;
  return { ww: !!p.pr?.ww && kn >= 75, med: !!p.pr?.med && kn >= 60, red: !!p.pr?.red && kn >= 85 };
}

/** The user's best guess at a prospect's overall (middle of his range). */
export const guessOvr = (p: Player) => {
  const r = ovrRange(p);
  return Math.round((r.lo + r.hi) / 2);
};

// ---------------------------------------------------------------- scouting actions

export type ScoutResult = { ok: true } | { ok: false; why: string };

export function scoutProspect(save: RebuildSave, id: string): ScoutResult {
  const p = save.prospects.find((x) => x.id === id);
  if (!p?.pr) return { ok: false, why: "Prospect not found." };
  if (p.pr.kn >= 100) return { ok: false, why: "Your scouts already know everything about him." };
  if (save.scout.pts < SCOUT_ONE) return { ok: false, why: `Scouting him takes ${SCOUT_ONE} points; you have ${save.scout.pts}. Your staff earns ${SCOUT_WEEKLY} a week during the season.` };
  save.scout.pts -= SCOUT_ONE;
  p.pr.kn = Math.min(100, p.pr.kn + 30);
  return { ok: true };
}

export function scoutPosition(save: RebuildSave, pos: Pos): ScoutResult {
  if (save.scout.pts < SCOUT_POS) return { ok: false, why: `A position group takes ${SCOUT_POS} points; you have ${save.scout.pts}.` };
  save.scout.pts -= SCOUT_POS;
  for (const p of save.prospects) if (p.p === pos && p.pr) p.pr.kn = Math.min(100, p.pr.kn + 12);
  return { ok: true };
}

/** The combine: measurables for everyone, a little knowledge for all, and workout warriors climb the consensus board. */
export function runCombine(save: RebuildSave) {
  const rng = makeRng(mixSeed(save.seed, `combine:${save.prospects[0]?.pr?.y ?? save.season}`));
  for (const p of save.prospects) {
    if (!p.pr || p.pr.comb) continue;
    const spd = p.a.spd ?? DEFAULT_SPEED[p.p];
    const str = p.a.str ?? 60;
    const agi = p.a.agi ?? 65;
    const acc = p.a.acc ?? 65;
    p.pr.comb = {
      f: Math.round((4.25 + (99 - spd) / 44 + rng.normal() * 0.03) * 100) / 100,
      b: Math.max(5, Math.round(8 + (str - 50) * 0.45 + rng.normal() * 2)),
      v: Math.round((28 + (acc - 60) * 0.25 + rng.normal() * 1.5) * 2) / 2,
      c: Math.round((7.6 - (agi - 60) * 0.025 + rng.normal() * 0.06) * 100) / 100,
    };
    p.pr.kn = Math.min(100, p.pr.kn + 15);
    if (p.pr.ww) {
      p.pr.seen += 2;
      p.pr.rk = Math.max(1, p.pr.rk - 12);
    }
  }
  // Re-rank the consensus board after the combine.
  [...save.prospects]
    .sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999) || (b.pr?.seen ?? 0) - (a.pr?.seen ?? 0))
    .forEach((p, i) => {
      if (p.pr) p.pr.rk = i + 1;
    });
}

/** Weekly scouting points (regular season only). */
export function earnScouting(save: RebuildSave) {
  if (save.week >= 1 && save.week <= 18) save.scout.pts += SCOUT_WEEKLY;
}

export function toggleStar(save: RebuildSave, id: string) {
  const i = save.scout.star.indexOf(id);
  if (i >= 0) save.scout.star.splice(i, 1);
  else save.scout.star.push(id);
}

/** Move a starred prospect up or down the user's own board. */
export function moveOnBoard(save: RebuildSave, id: string, dir: -1 | 1) {
  const list = save.scout.star;
  const i = list.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j] as string, list[i] as string];
}
