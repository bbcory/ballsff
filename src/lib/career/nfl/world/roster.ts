/**
 * Career · Football world — made-up rosters for high school and college teams, in the game engine's own
 * player shape (src/lib/rebuild/types.ts Player) so the same engine can play or sim any game.
 *
 * Rosters are rebuilt from a seed whenever they are needed (opponents) and only his own team's is kept in
 * the world, by id. Names are made up (util FIRST/LAST); no real high school or college player appears.
 */
import { fixOn } from "../../fixes";
import { buildAttrs } from "@/lib/rebuild/ratings";
import { POS_ATTRS, ovrFrom, archetypeFor, clampRating } from "@/lib/rebuild/positions";
import type { Attrs, Player, Pos } from "@/lib/rebuild/types";
import type { CareerPlayer, FootballPos, Level } from "../../contract";
import { overallFor } from "../../open";
import { withLift } from "../engine/me";
import { tables } from "../engine/tables";
import { dress } from "../../numbers";
import { clamp, madeUpName, mixSeed, rngFor } from "./util";

/** How many of each position a sim roster carries (enough for the engine's lineup plus a little depth). */
export const ROSTER_MIX: Record<Pos, number> = { QB: 3, RB: 4, WR: 6, TE: 3, OT: 4, IOL: 5, EDGE: 4, IDL: 4, LB: 4, CB: 5, S: 4, K: 1, P: 1 };

/** Typical size by position at each level: [height, weight]. College and pro are close; high school is lighter. */
const SIZE: Record<Pos, [number, number]> = {
  QB: [75, 220], RB: [70, 210], WR: [73, 195], TE: [77, 245], OT: [78, 310], IOL: [76, 305], EDGE: [76, 255], IDL: [75, 300],
  LB: [74, 232], CB: [71, 190], S: [72, 202], K: [72, 195], P: [74, 210],
};

/** Class year labels for depth charts. `exp` on a college player = years in school (0 freshman … 3 senior, 4 = fifth year). */
export const YEAR = ["FR", "SO", "JR", "SR", "5Y"];

const LINE = new Set<Pos>(["OT", "IOL", "IDL"]);
/** A high school player: his class (0 freshman to 3 senior) and his size. Linemen 230 to 300 pounds. */
export function schoolBoy(seed: number, key: string, p: Pos, starter: boolean): { cls: number; ht: number; wt: number } {
  const rng = rngFor(seed, "boy", key);
  const cls = starter ? 1 + rng.int(3) : rng.int(3);
  const [h0, w0] = SIZE[p];
  const ht = Math.min(78, Math.round(h0 - 1 - (cls < 2 ? 1 : 0) + rng.normal() * 1.5));
  const wt = Math.round(w0 - (LINE.has(p) ? 50 : 22) - (3 - cls) * 7 + rng.normal() * 9);
  return { cls, ht, wt: LINE.has(p) ? clamp(wt, 230, 300) : wt };
}

/**
 * One made-up team. `strength` is the overall of an average starter on this team, on the 0–99 scale
 * (a strong high school 52, a top college 72, a weak college 58). Starters sit near it; depth falls off.
 */
export function makeRoster(seed: number, key: string, strength: number, level: Level, season: number): Player[] {
  const rng = rngFor(seed, "roster", key, season);
  const out: Player[] = [];
  const pos = Object.keys(ROSTER_MIX) as Pos[];
  for (const p of pos) {
    const n = ROSTER_MIX[p];
    for (let i = 0; i < n; i++) {
      // The starter group sits at the team's strength, the next ones below it.
      const starters = p === "WR" || p === "CB" ? 3 : p === "IOL" ? 3 : p === "OT" || p === "EDGE" || p === "IDL" || p === "LB" || p === "S" ? 2 : 1;
      const drop = i < starters ? 0 : 4 + (i - starters) * 3;
      const target = clamp(strength - drop + rng.normal() * 3.2, 30, 90);
      const a = buildAttrs(p, target, {}, (rng.next() * 2 ** 31) | 0);
      const [h0, w0] = SIZE[p];
      const hsLight = level === "hs" ? 18 : 0;
      // (A high school: freshmen to seniors, the starters older, and no man the size of a pro. Its own dice, so nothing else moves.)
      const boy = level === "hs" && fixOn("sizes") ? schoolBoy(seed, `${key}-${p}${i}:${season}`, p, i < starters) : null;
      const exp = level === "college" ? (i < starters ? 1 + rng.int(4) : rng.int(3)) : level === "hs" ? 3 : 1 + rng.int(9);
      out.push({
        id: `${key}-${p}${i}`,
        n: madeUpName(rng),
        p,
        t: 0,
        j: String(rng.int(99)), // (Only for the row of dice to go on as it always did: numbers.ts gives him his.)
        age: boy ? 15 + boy.cls : level === "hs" ? 17 : level === "college" ? 18 + exp : 22 + exp,
        ...(boy ? (rng.normal(), rng.normal(), { ht: boy.ht, wt: boy.wt }) : { ht: Math.round(h0 + rng.normal() * 1.5), wt: Math.round(w0 - hsLight + rng.normal() * 8) }),
        col: "",
        exp: boy ? boy.cls : exp,
        dy: 0,
        dr: 0,
        dp: 0,
        h: "",
        e: "",
        ovr: ovrFrom(p, a),
        pot: ovrFrom(p, a),
        dev: 1,
        arch: archetypeFor(p, a),
        a,
        st: "act",
      });
    }
  }
  dress(out, { sport: "nfl", level, seed: mixSeed(seed, `num:${key}:${season}`), made: () => true, fresh: true });
  return out;
}

/** His player in the engine's shape. The id always starts "me-" (CONTRACT.md: the pro league knows him by it). */
export function asEnginePlayer(p: CareerPlayer, team = 0): Player {
  const pos = p.pos as Pos;
  const a: Attrs = {};
  for (const k of POS_ATTRS[pos]) a[k] = clampRating(p.now[k] ?? 45);
  return withLift({
    id: meId(p),
    n: `${p.first} ${p.last}`,
    p: pos,
    t: team,
    j: p.num,
    age: p.age,
    ht: p.body.ht,
    wt: p.body.wt,
    col: "",
    exp: 0,
    dy: 0,
    dr: 0,
    dp: 0,
    h: "",
    e: "",
    ovr: p.open ? overallFor(tables()[pos as FootballPos], p, p.now) : ovrFrom(pos, a),
    pot: p.open ? overallFor(tables()[pos as FootballPos], p, p.ceil) : ovrFrom(pos, { ...a, ...Object.fromEntries(POS_ATTRS[pos].map((k) => [k, clampRating(p.ceil[k] ?? a[k] ?? 45)])) }),
    dev: 2,
    arch: archetypeFor(pos, a),
    a,
    st: "act",
  }, p);
}

export const meId = (p: { id: string }) => (p.id.startsWith("me-") ? p.id : `me-${p.id}`);

/** His overall right now on the shared scale. */
export const overallNow = (p: CareerPlayer) => asEnginePlayer(p).ovr;

/** Overall of a roster's starting group (what a team is "rated"). */
export function teamOvr(roster: Player[]): number {
  const want: Partial<Record<Pos, number>> = { QB: 1, RB: 1, WR: 3, TE: 1, OT: 2, IOL: 3, EDGE: 2, IDL: 2, LB: 2, CB: 3, S: 2 };
  let sum = 0;
  let n = 0;
  for (const [pos, k] of Object.entries(want) as [Pos, number][]) {
    const best = roster.filter((p) => p.p === pos).sort((a, b) => b.ovr - a.ovr).slice(0, k);
    for (const p of best) {
      sum += p.ovr * (pos === "QB" ? 3 : 1);
      n += pos === "QB" ? 3 : 1;
    }
  }
  return n ? Math.round(sum / n) : 50;
}
