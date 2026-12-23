/**
 * Career · Basketball world — the career player as a league player. How his attributes fold into the league's 14, how
 * he plays and his overall all come from the engine side (engine/attrs.ts), so a sim, a played game and every screen agree.
 */
import { overallOf } from "@/lib/rebuild/nba/ratings";
import { toPlayer, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { clamp, type NAttrs, type NPlayer, type NPos, type NTend, zeroStat } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, Ratings } from "../../contract";
import { overall22, tendOf as tendencies, to14 } from "../engine/attrs";

export const toN = (r: Ratings): NAttrs => to14(r);
/** His overall on the league's scale. */
export const overall = (p: Pick<CareerPlayer, "now" | "pos">) => overall22(p.now, p.pos as NPos);
export const ceiling = (p: Pick<CareerPlayer, "ceil" | "pos">) => overall22(p.ceil, p.pos as NPos);
/** How he plays. `lift` moves how much of the offense runs through him. */
export function tendOf(r: Ratings, pos: NPos, lift = 0): NTend {
  const t = tendencies(r, pos);
  return { ...t, us: clamp(Math.round(t.us + lift), 18, 90) };
}

export const fullNameOf = (p: Pick<CareerPlayer, "first" | "last">) => `${p.first} ${p.last}`.trim();
/** His id on every roster: letters first, so nothing looks for a headshot. */
export const meId = (p: Pick<CareerPlayer, "id">) => (p.id.startsWith("me-") ? p.id : `me-${p.id}`);

/** Him in the playable engine's shape. `lift` moves how much of the offense runs through him. */
export function mePlayer(p: CareerPlayer, lift = 0): PPlayer {
  const pos = p.pos as NPos;
  return toPlayer({ id: meId(p), n: fullNameOf(p), j: p.num, p: pos, ht: p.body.ht, wt: p.body.wt, a: toN(p.now), td: tendOf(p.now, pos, lift) });
}

/** A roster player in the playable shape as the league engine wants him. */
export function asLeague(p: PPlayer, want = 20): NPlayer {
  return { id: p.id, n: p.n, p: p.p, t: 0, j: p.j, bd: 20050101, age: 21, ht: p.ht, wt: p.wt ?? 210, exp: 1, col: "", ovr: overallOf(p.a, p.p), pot: 0, a: p.a, td: p.td, s: zeroStat(), cs: zeroStat(), dev: 0, bird: 0, mo: 60, want };
}
