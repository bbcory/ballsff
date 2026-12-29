/**
 * Rebuild NBA · what a played stretch does to the engine's game, and the game as it stands (score, clock, box, who is
 * on), as plain numbers that can be saved. A reopened game is put back from these as they are: nothing is played
 * again, so a change of rules between leaving and coming back cannot turn it into another game.
 */
import type { NGameSim, PlayEvent } from "../engine";
import { BX } from "../types";

/** The engine's box columns, in the order a row is saved; after them the fouls added and the seconds played. */
export const PLAYED_COLUMNS = [BX.pts, BX.fgm, BX.fga, BX.tpm, BX.tpa, BX.ftm, BX.fta, BX.orb, BX.drb, BX.ast, BX.stl, BX.blk, BX.tov, BX.pm] as const;

export interface Played {
  /** Whose lines `rows` are (engine player numbers), per team. */
  map: [number[], number[]];
  rows: [number[][], number[][]];
  made: [number, number];
  tf: [number, number];
  left: number;
  ball: 0 | 1;
  trips: number;
  log: PlayEvent[];
}

export function applyPlayed(e: NGameSim, p: Played) {
  for (const t of [0, 1] as const) {
    const s = e.sides[t];
    p.rows[t].forEach((r, k) => {
      const i = p.map[t][k]!;
      const row = s.st[i]!;
      PLAYED_COLUMNS.forEach((col, c) => (row[col]! += r[c]!));
      row[BX.pf]! += r[PLAYED_COLUMNS.length]!;
      const sec = r[PLAYED_COLUMNS.length + 1]!;
      row[BX.min]! += sec;
      s.stint[i] = sec > 0 ? s.stint[i]! + sec : 0;
    });
    s.score += p.made[t];
    s.q[s.q.length - 1]! += p.made[t];
    s.tf = p.tf[t];
    s.run = 0;
    // The rotation is read fresh when the engine takes over.
    s.slot = -1;
  }
  e.log?.push(...p.log);
  e.n += p.trips;
  e.left = p.left;
  e.ball = p.ball;
  if (e.left <= 0.5) e.closePeriod();
}

/** The engine's game at one moment. Its players and their ratings are not in it: they come from the save as ever. */
export interface Stand {
  game: Record<string, unknown>;
  sides: Record<string, unknown>[];
  /** Who is planned on the floor when (a career's coach writes on it). */
  grid: number[][][];
}

/** A copy of an object's plain fields, without the ones named. */
export const plain = (o: object, skip: readonly string[] = []): Record<string, unknown> => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => !skip.includes(k))))) as Record<string, unknown>;

/** Write saved fields into a live object, keeping the arrays and objects already there (others may be holding them). */
export function into(target: object, data: object) {
  const t = target as Record<string, unknown>;
  if (Array.isArray(target)) target.length = (data as unknown[]).length;
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && t[k] && typeof t[k] === "object" && Array.isArray(v) === Array.isArray(t[k])) into(t[k] as object, v);
    else t[k] = v && typeof v === "object" ? (JSON.parse(JSON.stringify(v)) as unknown) : v;
  }
}

export function takeStand(e: NGameSim): Stand {
  return { game: plain(e, ["rng", "sides"]), sides: e.sides.map((s) => plain(s, ["inp", "ep"])), grid: e.sides.map((s) => s.inp.grid.map((five) => [...five])) };
}

export function putStand(e: NGameSim, s: Stand) {
  into(e, s.game);
  e.sides.forEach((side, t) => {
    into(side, s.sides[t]!);
    side.inp.grid = s.grid[t]!.map((five) => [...five]);
  });
}
