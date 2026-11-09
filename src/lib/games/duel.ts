/**
 * Build-a-Player 1v1: two builders share one wheel. Each spin shows the same
 * player-season to both; the first pick alternates every spin, and the skill
 * the first player takes on a spin is gone for the second player on that spin.
 * One skill each per spin until both builds are full, then a seven-game series.
 * Pure and replayable from the seed and the move list.
 */
import { makeRng, mixSeed } from "./rng";
import { row, type PackIndex } from "./pack";
import { builderVersion, duelSeries, rowSkills, skillCache, skillWeights, type BuilderVersion } from "./builder";
import { ratingCache } from "./ratings";

export type Side = "a" | "b";

export interface DuelMove {
  by: Side;
  skill: string;
}

export interface DuelState {
  sport: PackIndex["pack"]["sport"];
  version: string;
  seed: number;
  /** Player-season rows dealt, one per spin. */
  spins: number[];
  moves: DuelMove[];
  a: Record<string, { row: number; pct: number }>;
  b: Record<string, { row: number; pct: number }>;
  /** Whose move it is (null when both builds are full). */
  turn: Side | null;
  spin: number;
  done: boolean;
}

export class DuelError extends Error {}

function versionOf(index: PackIndex, version: string): BuilderVersion {
  const v = builderVersion(index.pack.sport, version);
  if (!v) throw new DuelError("Unknown builder.");
  return v;
}

function dealSpin(index: PackIndex, v: BuilderVersion, seed: number, n: number, seen: readonly number[]): number {
  const pool = skillCache(index, v).pool;
  const rng = makeRng(mixSeed(seed, `duel-spin-${n}`));
  const players = new Set(seen.map((i) => row(index, i).p));
  for (let t = 0; t < 60; t++) {
    const pick = pool[rng.int(pool.length)] ?? -1;
    if (pick >= 0 && !players.has(row(index, pick).p)) return pick;
  }
  return pool[rng.int(pool.length)] ?? -1;
}

/** Who picks first on spin n (alternates, A starts). */
export function firstOnSpin(n: number): Side {
  return n % 2 === 0 ? "a" : "b";
}

export function duelState(index: PackIndex, version: string, seed: number, moves: readonly DuelMove[]): DuelState {
  const v = versionOf(index, version);
  const total = v.skills.length;
  const spins: number[] = [dealSpin(index, v, seed, 0, [])];
  const a: DuelState["a"] = {};
  const b: DuelState["b"] = {};
  let spin = 0;
  let inSpin: DuelMove[] = [];
  for (const m of moves) {
    const first = firstOnSpin(spin);
    const expected: Side = inSpin.length === 0 ? first : first === "a" ? "b" : "a";
    if (m.by !== expected) throw new DuelError("Not your turn.");
    const mine = m.by === "a" ? a : b;
    const k = v.skills.findIndex((s) => s.key === m.skill);
    if (k < 0) throw new DuelError("Unknown skill.");
    if (mine[m.skill]) throw new DuelError("You already filled that slot.");
    if (inSpin.some((x) => x.skill === m.skill)) throw new DuelError("Your rival took that skill on this spin.");
    const board = spins[spin] ?? -1;
    mine[m.skill] = { row: board, pct: rowSkills(index, v, board)[k] ?? 0.5 };
    inSpin.push(m);
    if (inSpin.length === 2) {
      spin++;
      inSpin = [];
      if (spin < total) spins.push(dealSpin(index, v, seed, spin, spins));
    }
  }
  const done = Object.keys(a).length >= total && Object.keys(b).length >= total;
  let turn: Side | null = null;
  if (!done) {
    const first = firstOnSpin(spin);
    turn = inSpin.length === 0 ? first : first === "a" ? "b" : "a";
  }
  return { sport: index.pack.sport, version, seed, spins, moves: [...moves], a, b, turn, spin, done };
}

/** Skills a side can take right now. */
export function openSkills(index: PackIndex, state: DuelState, side: Side): string[] {
  const v = versionOf(index, state.version);
  const mine = side === "a" ? state.a : state.b;
  const takenThisSpin = state.moves.slice(state.spin * 2).map((m) => m.skill);
  return v.skills.map((s) => s.key).filter((k) => !mine[k] && !takenThisSpin.includes(k));
}

export interface DuelResult {
  overallA: number;
  overallB: number;
  winsA: number;
  winsB: number;
  winner: Side;
  games: Array<{ a: number; b: number }>;
}

function overallOf(weights: readonly number[], v: BuilderVersion, taken: Record<string, { pct: number }>): number {
  let s = 0;
  let w = 0;
  v.skills.forEach((sk, k) => {
    const wk = weights[k] ?? 0.2;
    s += wk * (taken[sk.key]?.pct ?? 0.5);
    w += wk;
  });
  const avg = w > 0 ? s / w : 0.5;
  return Math.max(40, Math.min(99, Math.round(40 + 59 * Math.pow(avg, 0.9))));
}

export function duelResult(index: PackIndex, state: DuelState): DuelResult {
  if (!state.done) throw new DuelError("The duel isn't finished.");
  const v = versionOf(index, state.version);
  const weights = skillWeights(index, v, ratingCache(index).value);
  const overallA = overallOf(weights, v, state.a);
  const overallB = overallOf(weights, v, state.b);
  const series = duelSeries(state.seed, overallA, overallB, index.pack.sport);
  return { overallA, overallB, winsA: series.winsA, winsB: series.winsB, winner: series.winsA > series.winsB ? "a" : "b", games: series.games };
}
