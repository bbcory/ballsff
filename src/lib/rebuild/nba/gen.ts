/**
 * Rebuild NBA — players the app makes up: future draft classes, the G League fringe and
 * overseas pool. Names mix real first and last names from the league (never a real full name);
 * skills come from a position profile plus a playing style, then are fitted to the target overall
 * with the same function the real players use.
 */
import { pickName } from "@/lib/names/famous";
import { mixSeed, makeRng, type Rng } from "../../games/rng";
import { fitOverall, overallOf } from "./ratings";
import { clamp, NATTRS, zeroStat, type NAttrs, type NPlayer, type NPos, type NTend, type NTrait } from "./types";

export interface NamePools {
  first: string[];
  last: string[];
  full: Set<string>;
  cols: string[];
}

export function namePools(players: Pick<NPlayer, "n" | "col" | "gen">[]): NamePools {
  const first = new Set<string>();
  const last = new Set<string>();
  const full = new Set<string>();
  const cols = new Map<string, number>();
  // (Names come from the real players. After twenty years the last of them has retired: then from everybody, or a new coach is "Kevin undefined".)
  const real = players.filter((p) => !p.gen);
  for (const p of real.length < 40 ? players : real) {
    if (/undefined/.test(p.n)) continue;
    const parts = p.n.split(" ").filter((x) => !/^(Jr\.?|Sr\.?|II|III|IV)$/.test(x));
    if (parts.length < 2) continue;
    first.add(parts[0]!);
    last.add(parts.slice(1).join(" "));
    full.add(p.n);
    if (p.col && p.col.length > 2) cols.set(p.col, (cols.get(p.col) ?? 0) + 1);
  }
  return { first: [...first], last: [...last], full, cols: [...cols].filter(([, n]) => n >= 2).map(([c]) => c) };
}

export function makeName(pl: NamePools, rng: Rng): string {
  for (let i = 0; i < 8; i++) {
    const n = pickName(rng, pl.first, pl.last, (x) => pl.full.has(x));
    if (!pl.full.has(n)) return n;
  }
  return pickName(rng, pl.first, pl.last);
}

/** Skill shape by position (before style and noise), on a 0-centered scale. */
const BASE: Record<NPos, NAttrs> = {
  PG: { ins: -2, mid: 2, tp: 3, ft: 5, hnd: 12, pas: 12, orb: -22, drb: -10, idf: -16, pdf: 3, stl: 4, blk: -22, ath: 2, iq: 3 },
  SG: { ins: 0, mid: 3, tp: 5, ft: 4, hnd: 5, pas: 2, orb: -18, drb: -8, idf: -12, pdf: 4, stl: 2, blk: -18, ath: 3, iq: 0 },
  SF: { ins: 2, mid: 1, tp: 2, ft: 1, hnd: -1, pas: -2, orb: -10, drb: -2, idf: -4, pdf: 4, stl: 0, blk: -10, ath: 4, iq: 0 },
  PF: { ins: 5, mid: -2, tp: -4, ft: -3, hnd: -9, pas: -6, orb: 4, drb: 8, idf: 6, pdf: -3, stl: -5, blk: 2, ath: 2, iq: 0 },
  C: { ins: 9, mid: -8, tp: -14, ft: -8, hnd: -18, pas: -8, orb: 12, drb: 13, idf: 12, pdf: -12, stl: -9, blk: 12, ath: -1, iq: 0 },
};

type Style = "shooter" | "slasher" | "maker" | "stopper" | "rim" | "stretch" | "all";
const STYLE: Record<Style, Partial<NAttrs>> = {
  shooter: { tp: 9, ft: 6, mid: 5, ins: -5, ath: -3 },
  slasher: { ins: 8, ath: 7, tp: -7, ft: -2, hnd: 3 },
  maker: { pas: 9, hnd: 6, iq: 4, tp: -3 },
  stopper: { pdf: 9, idf: 5, stl: 6, iq: 3, tp: -4, mid: -4 },
  rim: { ins: 6, orb: 7, blk: 7, idf: 5, tp: -10, mid: -8, ft: -6 },
  stretch: { tp: 13, mid: 6, ft: 6, orb: -6, blk: -4, ins: -3 },
  all: {},
};
const STYLES_BY_POS: Record<NPos, Style[]> = {
  PG: ["maker", "maker", "shooter", "slasher", "stopper", "all"],
  SG: ["shooter", "shooter", "slasher", "stopper", "maker", "all"],
  SF: ["shooter", "slasher", "stopper", "stopper", "all", "all"],
  PF: ["stretch", "rim", "stopper", "slasher", "all", "all"],
  C: ["rim", "rim", "rim", "stretch", "all", "maker"],
};
export const STYLE_NAME: Record<Style, string> = { shooter: "Shooter", slasher: "Slasher", maker: "Playmaker", stopper: "Stopper", rim: "Rim runner", stretch: "Stretch big", all: "All-around" };

const HT: Record<NPos, [number, number]> = { PG: [74.5, 1.7], SG: [77, 1.5], SF: [79.5, 1.4], PF: [81.2, 1.3], C: [83.6, 1.4] };

export function tendFor(a: NAttrs, p: NPos, ovr: number, rng: Rng): NTend {
  const big = p === "C" ? 1 : p === "PF" ? 0.6 : p === "SF" ? 0.25 : 0;
  return {
    us: clamp(Math.round(34 + (ovr - 62) * 1.25 + (a.hnd - 65) * 0.2 + rng.normal() * 5), 22, 88),
    t3: clamp(Math.round(48 - big * 21 + (a.tp - 70) * 1.0 + rng.normal() * 6), 0, 80),
    rim: clamp(Math.round(42 + big * 26 + (a.ins - a.mid) * 0.5 + rng.normal() * 5), 20, 94),
    fd: clamp(Math.round(34 + (a.ins - 70) * 0.5 + (a.ath - 70) * 0.3 + rng.normal() * 7), 8, 95),
  };
}

export interface GenOptions {
  id: string;
  pos: NPos;
  ovr: number;
  pot: number;
  age: number;
  season: number;
  dev?: NTrait;
  name?: string;
  ht?: number;
  wt?: number;
  col?: string;
  p2?: NPos;
}

/** Make one player around a target overall. */
export function genPlayer(pl: NamePools, seed: number, o: GenOptions): NPlayer {
  const rng = makeRng(mixSeed(seed, `gen:${o.id}`));
  const style = rng.pick(STYLES_BY_POS[o.pos]);
  const base = BASE[o.pos];
  const st = STYLE[style];
  const raw = {} as NAttrs;
  for (const k of NATTRS) raw[k] = clamp(o.ovr - 6 + base[k] + (st[k] ?? 0) + rng.normal() * 4.5, 25, 99);
  // Young players are athletes first; feel comes later.
  if (o.age <= 21) {
    raw.ath = clamp(raw.ath + 5, 25, 99);
    raw.iq = clamp(raw.iq - 6, 25, 99);
  }
  const a = fitOverall(raw, o.pos, o.ovr);
  const [hm, hs] = HT[o.pos];
  const ht = o.ht ?? Math.round(hm + rng.normal() * hs);
  const p: NPlayer = {
    id: o.id,
    n: o.name ?? makeName(pl, rng),
    p: o.pos,
    t: -1,
    j: String(rng.int(56)),
    bd: (o.season - o.age - 1) * 10_000 + (1 + rng.int(12)) * 100 + 1 + rng.int(28),
    age: o.age,
    ht,
    wt: o.wt ?? Math.round(185 + (ht - 74) * 6.2 + rng.normal() * 9),
    exp: 0,
    col: o.col ?? (pl.cols.length ? rng.pick(pl.cols) : ""),
    ovr: overallOf(a, o.pos),
    pot: Math.max(o.pot, o.ovr),
    a,
    td: tendFor(a, o.pos, o.ovr, rng),
    s: zeroStat(),
    cs: zeroStat(),
    dev: o.dev ?? 0,
    bird: 0,
    mo: 65,
    gen: 1,
  };
  if (o.p2) p.p2 = o.p2;
  else if (rng.next() < 0.45) {
    const i = ["PG", "SG", "SF", "PF", "C"].indexOf(o.pos);
    const j = clamp(i + (rng.next() < 0.5 ? -1 : 1), 0, 4);
    if (j !== i) p.p2 = (["PG", "SG", "SF", "PF", "C"] as NPos[])[j]!;
  }
  return p;
}

/** Rookie overall by board rank (1 = top prospect), before the class's own strength and luck. */
export function prospectOvr(rank: number): number {
  if (rank <= 1) return 77;
  if (rank <= 60) return 77 - Math.log(rank) * 4.05;
  return Math.max(52, 60.4 - (rank - 60) * 0.12);
}

/** Where a prospect of this rank can get to: the higher the pick, the higher (and wider) the ceiling. */
export function prospectPot(rank: number, ovr: number, rng: Rng, dev: NTrait): number {
  const base = rank <= 1 ? 88 : rank <= 5 ? 86 : rank <= 14 ? 82 : rank <= 30 ? 78.5 : rank <= 45 ? 75.5 : 72.5;
  return clamp(Math.round(base + rng.normal() * 4.2 + dev * 3), ovr + 1, 99);
}

/** Hidden development trait for a prospect: rarer the better, likelier near the top of the board. */
export function prospectTrait(rank: number, rng: Rng): NTrait {
  const r = rng.next();
  const top = rank <= 5 ? 3.4 : rank <= 14 ? 2.1 : rank <= 30 ? 1.2 : rank <= 60 ? 0.7 : 0.45;
  if (r < 0.022 * top) return 3;
  if (r < 0.075 * top) return 2;
  if (r < 0.26 * Math.min(2.2, 0.6 + top * 0.5)) return 1;
  return 0;
}
