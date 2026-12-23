/**
 * Career · Basketball world — from a career player's 22 attributes to the league's 14, so he can sit on a real
 * roster and in the league's own game engine. Same 0 to 99 scale both ways.
 */
import { overallOf } from "@/lib/rebuild/nba/ratings";
import { toPlayer, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { clamp, type NAttrs, type NPlayer, type NPos, type NTend, zeroStat } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, HoopsAttr, Ratings } from "../../contract";

const mix = (r: Ratings, w: Partial<Record<HoopsAttr, number>>) => {
  let sum = 0;
  let of = 0;
  for (const [k, v] of Object.entries(w)) {
    sum += (r[k] ?? 50) * v;
    of += v;
  }
  return clamp(Math.round((sum / of) * 10) / 10, 25, 99);
};

export function toN(r: Ratings, pos: NPos): NAttrs {
  const big = pos === "C" || pos === "PF";
  return {
    ins: mix(r, big ? { cls: 4, dnk: 3, lay: 2, pst: 2 } : { lay: 5, cls: 3, dnk: 2 }),
    mid: mix(r, { mid: 1 }),
    tp: mix(r, { tp: 1 }),
    ft: mix(r, { ft: 1 }),
    hnd: mix(r, { hnd: 7, swb: 3 }),
    pas: mix(r, { pac: 11, vsn: 9 }),
    orb: mix(r, { orb: 1 }),
    drb: mix(r, { drb: 1 }),
    idf: mix(r, { idf: 8, str: 2 }),
    pdf: mix(r, { pdf: 8, spd: 1, acc: 1 }),
    stl: mix(r, { stl: 1 }),
    blk: mix(r, { blk: 1 }),
    ath: mix(r, { vrt: 3, spd: 3, acc: 2, str: 1, sta: 1 }),
    iq: mix(r, { vsn: 5, pac: 2, sta: 1, [big ? "idf" : "pdf"]: 3 }),
  };
}

/** His overall on the league's scale. */
export const overall = (p: Pick<CareerPlayer, "now" | "pos">) => overallOf(toN(p.now, p.pos as NPos), p.pos as NPos);
export const ceiling = (p: Pick<CareerPlayer, "ceil" | "pos">) => overallOf(toN(p.ceil, p.pos as NPos), p.pos as NPos);

/** How he plays, read from what he's good at. */
export function tendOf(r: Ratings, pos: NPos, lift = 0): NTend {
  const a = toN(r, pos);
  const big = pos === "C" ? 1 : pos === "PF" ? 0.6 : pos === "SF" ? 0.25 : 0;
  const ovr = overallOf(a, pos);
  const score = Math.max(a.ins, a.mid, a.tp);
  return {
    us: clamp(Math.round(34 + (ovr - 62) * 1.05 + (score - ovr) * 0.5 + (a.hnd - 65) * 0.2 + lift), 18, 90),
    t3: clamp(Math.round(46 - big * 20 + (a.tp - (a.ins + a.mid) / 2) * 1.1), 0, 80),
    rim: clamp(Math.round(42 + big * 26 + (a.ins - a.mid) * 0.6), 20, 94),
    fd: clamp(Math.round(34 + (a.ins - 70) * 0.5 + (a.ath - 70) * 0.3), 8, 95),
  };
}

export const fullNameOf = (p: Pick<CareerPlayer, "first" | "last">) => `${p.first} ${p.last}`.trim();
/** His id on every roster: letters first, so nothing looks for a headshot. */
export const meId = (p: Pick<CareerPlayer, "id">) => (p.id.startsWith("me-") ? p.id : `me-${p.id}`);

/** Him in the playable engine's shape. `lift` moves how much of the offense runs through him. */
export function mePlayer(p: CareerPlayer, lift = 0): PPlayer {
  const pos = p.pos as NPos;
  return toPlayer({ id: meId(p), n: fullNameOf(p), j: p.num, p: pos, ht: p.body.ht, wt: p.body.wt, a: toN(p.now, pos), td: tendOf(p.now, pos, lift) });
}

/** A roster player in the playable shape as the league engine wants him. */
export function asLeague(p: PPlayer, want = 20): NPlayer {
  return { id: p.id, n: p.n, p: p.p, t: 0, j: p.j, bd: 20050101, age: 21, ht: p.ht, wt: p.wt ?? 210, exp: 1, col: "", ovr: overallOf(p.a, p.p), pot: 0, a: p.a, td: p.td, s: zeroStat(), cs: zeroStat(), dev: 0, bird: 0, mo: 60, want };
}
