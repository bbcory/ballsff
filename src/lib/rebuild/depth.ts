/**
 * Rebuild — depth charts and game-day lineups. Pure.
 *
 * A team's depth chart is an ordered list of player IDs per position. Only
 * active-roster players play (practice squad and injured reserve never do). If
 * a position runs out of bodies, the next most similar position fills in at a
 * penalty (see outOfPosition), the way real teams cover emergencies.
 */
import type { DepthChart, Player, Pos } from "./types";
import { DEPTH_SIZE, POSITIONS, STARTERS } from "./positions";

/** Who can cover a position in an emergency, best first. */
export const FALLBACK: Record<Pos, Pos[]> = {
  QB: ["RB", "WR"],
  RB: ["WR", "TE"],
  WR: ["RB", "TE", "CB"],
  TE: ["IOL", "OT", "WR"],
  OT: ["IOL", "TE"],
  IOL: ["OT", "IDL"],
  EDGE: ["LB", "IDL"],
  IDL: ["EDGE", "IOL"],
  LB: ["S", "EDGE"],
  CB: ["S", "WR"],
  S: ["CB", "LB"],
  K: ["P"],
  P: ["K"],
};

/** Overall a player plays at when he lines up somewhere else. */
export function outOfPosition(p: Player, at: Pos): number {
  if (p.p === at) return p.ovr;
  const near = FALLBACK[at].indexOf(p.p);
  const penalty = near === 0 ? 8 : near === 1 ? 16 : 26;
  return Math.max(25, p.ovr - penalty);
}

/** On the 53 and healthy enough to play this week. */
export const isActive = (p: Player) => p.st === "act" && !(p.inj && p.inj.w > 0) && !p.ho;

/** Fresh depth chart: active players at each position by overall. */
export function autoDepth(roster: Player[]): DepthChart {
  const depth: DepthChart = {};
  for (const pos of POSITIONS) {
    depth[pos] = roster
      .filter((p) => isActive(p) && p.p === pos)
      .sort((a, b) => b.ovr - a.ovr || a.id.localeCompare(b.id))
      .map((p) => p.id);
  }
  return depth;
}

/**
 * Keep a saved order but drop players who left or went inactive and add new
 * active players at the end (in overall order). Never reorders what the user set.
 */
export function cleanDepth(saved: DepthChart | undefined, roster: Player[]): DepthChart {
  const fresh = autoDepth(roster);
  if (!saved) return fresh;
  const byId = new Map(roster.map((p) => [p.id, p]));
  const out: DepthChart = {};
  for (const pos of POSITIONS) {
    const keep = (saved[pos] ?? []).filter((id) => {
      const p = byId.get(id);
      return p != null && isActive(p);
    });
    const used = new Set(keep);
    out[pos] = [...keep, ...(fresh[pos] ?? []).filter((id) => !used.has(id))];
  }
  return out;
}

export interface Lineup {
  QB: Player;
  RB: Player[];
  WR: Player[];
  TE: Player[];
  OT: Player[];
  IOL: Player[];
  EDGE: Player[];
  IDL: Player[];
  LB: Player[];
  CB: Player[];
  S: Player[];
  K: Player;
  P: Player;
  /** Rating each starter plays at (lower when out of position), by player id. */
  rating: Map<string, number>;
}

/**
 * Game-day lineup from a depth chart. Each position takes its top N active
 * players (two RBs for the rotation); empty spots are filled from FALLBACK
 * positions with players not already starting.
 */
export function lineupFrom(depth: DepthChart, roster: Player[]): Lineup {
  const byId = new Map(roster.map((p) => [p.id, p]));
  const used = new Set<string>();
  const rating = new Map<string, number>();
  const take = (pos: Pos, n: number): Player[] => {
    const out: Player[] = [];
    for (const id of depth[pos] ?? []) {
      if (out.length >= n) break;
      const p = byId.get(id);
      if (!p || !isActive(p) || used.has(id)) continue;
      out.push(p);
      used.add(id);
      rating.set(id, outOfPosition(p, pos));
    }
    for (const alt of FALLBACK[pos]) {
      if (out.length >= n) break;
      const spare = roster
        .filter((p) => isActive(p) && p.p === alt && !used.has(p.id))
        .sort((a, b) => b.ovr - a.ovr);
      for (const p of spare) {
        if (out.length >= n) break;
        out.push(p);
        used.add(p.id);
        rating.set(p.id, outOfPosition(p, pos));
      }
    }
    // Last resort (tiny test rosters): anyone left.
    if (out.length < n) {
      for (const p of roster) {
        if (out.length >= n) break;
        if (!isActive(p) || used.has(p.id)) continue;
        out.push(p);
        used.add(p.id);
        rating.set(p.id, Math.max(25, p.ovr - 30));
      }
    }
    return out;
  };
  // Order matters: scarce positions pick first so fallbacks don't steal starters.
  const QB = take("QB", 1);
  // One specialist can kick and punt when a team is missing the other (no position player takes it).
  const kicker = (pos: "K" | "P"): Player => {
    const other = pos === "K" ? "P" : "K";
    const pick =
      (depth[pos] ?? []).map((id) => byId.get(id)).find((p) => p && isActive(p)) ??
      roster.filter((p) => isActive(p) && p.p === pos).sort((a, b) => b.ovr - a.ovr)[0] ??
      roster.filter((p) => isActive(p) && p.p === other).sort((a, b) => b.ovr - a.ovr)[0] ??
      roster.filter((p) => isActive(p)).sort((a, b) => a.ovr - b.ovr)[0];
    const p = pick as Player;
    used.add(p.id);
    rating.set(p.id, outOfPosition(p, pos));
    return p;
  };
  const K = [kicker("K")];
  const P = [kicker("P")];
  const OT = take("OT", STARTERS.OT);
  const IOL = take("IOL", STARTERS.IOL);
  const RB = take("RB", 2);
  const TE = take("TE", 2);
  const WR = take("WR", 4);
  const EDGE = take("EDGE", STARTERS.EDGE);
  const IDL = take("IDL", STARTERS.IDL);
  const CB = take("CB", STARTERS.CB);
  const S = take("S", STARTERS.S);
  const LB = take("LB", STARTERS.LB);
  return { QB: QB[0] as Player, RB, WR, TE, OT, IOL, EDGE, IDL, LB, CB, S, K: K[0] as Player, P: P[0] as Player, rating };
}

/** Move a player up (-1) or down (+1) one spot within a position. */
export function moveInDepth(depth: DepthChart, pos: Pos, id: string, dir: -1 | 1): DepthChart {
  const list = [...(depth[pos] ?? [])];
  const i = list.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return depth;
  [list[i], list[j]] = [list[j] as string, list[i] as string];
  return { ...depth, [pos]: list };
}

/** Put a player in a specific spot (0 = starter). */
export function placeInDepth(depth: DepthChart, pos: Pos, id: string, at: number): DepthChart {
  const list = (depth[pos] ?? []).filter((x) => x !== id);
  list.splice(Math.max(0, Math.min(at, list.length)), 0, id);
  return { ...depth, [pos]: list };
}

/** Starters who are worse than someone sitting behind them (the "best lineup" check). */
export function lineupWarnings(depth: DepthChart, roster: Player[]): { pos: Pos; starter: Player; better: Player }[] {
  const byId = new Map(roster.map((p) => [p.id, p]));
  const out: { pos: Pos; starter: Player; better: Player }[] = [];
  for (const pos of POSITIONS) {
    const n = STARTERS[pos];
    const list = (depth[pos] ?? []).map((id) => byId.get(id)).filter((p): p is Player => p != null && isActive(p));
    const starters = list.slice(0, n);
    const bench = list.slice(n, DEPTH_SIZE[pos] + n);
    for (const s of starters) {
      const better = bench.find((b) => b.ovr >= s.ovr + 3);
      if (better) out.push({ pos, starter: s, better });
    }
  }
  return out;
}
