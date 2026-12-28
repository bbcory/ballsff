/**
 * Career · Basketball world — the career player as a league player. How his attributes fold into the league's 14, how
 * he plays and his overall all come from the engine side (engine/attrs.ts), so a sim, a played game and every screen agree.
 */
import { overallOf } from "@/lib/rebuild/nba/ratings";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { clamp, type NAttrs, type NPlayer, type NPos, type NTend, zeroStat } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, Level, Ratings } from "../../contract";
import { overall22, tendOf as tendencies, to14 } from "../engine/attrs";
import { toGame } from "../engine/player";
import { TABLES } from "../engine/tables";
import { overallFor } from "../../open";

export const toN = (r: Ratings): NAttrs => to14(r);
/** His overall on the league's scale. */
type Rated = Pick<CareerPlayer, "pos" | "open" | "ceil" | "norm" | "marks">;
export const overall = (p: Rated & Pick<CareerPlayer, "now">) => (p.open ? overallFor(TABLES[p.pos as NPos], p, p.now) : overall22(p.now, p.pos as NPos));
export const ceiling = (p: Rated) => (p.open ? overallFor(TABLES[p.pos as NPos], p, p.ceil) : overall22(p.ceil, p.pos as NPos));
/** How he plays. `lift` moves how much of the offense runs through him. */
export function tendOf(r: Ratings, pos: NPos, lift = 0): NTend {
  const t = tendencies(r, pos);
  return { ...t, us: clamp(Math.round(t.us + lift), 18, 90) };
}

export const fullNameOf = (p: Pick<CareerPlayer, "first" | "last">) => `${p.first} ${p.last}`.trim();
/** His id on every roster: letters first, so nothing looks for a headshot. */
export const meId = (p: Pick<CareerPlayer, "id">) => (p.id.startsWith("me-") ? p.id : `me-${p.id}`);

/** Him as the playable engine wants him, finer ratings, badges and look included. `lift` moves how much of the offense runs through him. */
export function mePlayer(p: CareerPlayer, lift = 0): PPlayer {
  return { ...toGame(p), id: meId(p), td: tendOf(p.now, p.pos as NPos, lift) };
}

/** A roster player in the playable shape as the league engine wants him. */
export function asLeague(p: PPlayer, want = 20): NPlayer {
  return { id: p.id, n: p.n, p: p.p, t: 0, j: p.j, bd: 20050101, age: 21, ht: p.ht, wt: p.wt ?? 210, exp: 1, col: "", ovr: overallOf(p.a, p.p), pot: 0, a: p.a, td: p.td, s: zeroStat(), cs: zeroStat(), dev: 0, bird: 0, mo: 60, want };
}

/** Where the playable game is tuned: an ordinary pro starter's ratings. */
export const TUNED = 75;
/**
 * High school and college on the playable game's own scale. Its dribble moves, speeds, shots and steals are made for
 * pros: a raw 52 handle in it loses the ball on one move in nine and freezes nobody, so the best guard in the county
 * couldn't get past anyone. Everyone on the floor is lifted by the same amount until the average starter is a pro one,
 * so what's left is how much better he is than them. (The same as football's `onScale`, nfl/engine/me.ts.) Only the
 * stretches played by hand use it: the simulated game underneath has its own levels.
 */
export function onScale(players: PPlayer[], starters: PPlayer[], level: Level): PPlayer[] {
  if (level === "pro" || !starters.length) return players;
  const by = TUNED - starters.reduce((n, p) => n + asLeague(p).ovr, 0) / starters.length;
  return players.map((p) => liftBy(p, by));
}
/** One player, every rating up by the same amount. */
export function liftBy(p: PPlayer, by: number): PPlayer {
  if (by <= 0) return p;
  // Legs flatten out near the top: quick for the league he's in, not quicker than any pro alive.
  const up = (v: number, legs: boolean) => {
    const x = v + by;
    return Math.round(clamp(legs && x > 82 ? 82 + (x - 82) * 0.45 : x, 1, 99));
  };
  const LEGS = new Set(["ath", "spd", "acc", "vrt", "swb"]);
  const lift = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? up(v, LEGS.has(k)) : v])) as T;
  return { ...p, a: lift(p.a), ...(p.cx ? { cx: { ...p.cx, f: lift(p.cx.f) } } : {}) };
}
