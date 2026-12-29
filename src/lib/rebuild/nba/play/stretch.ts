/**
 * Rebuild NBA · what a played stretch did to the engine's game, as plain numbers that can be saved. The engine replays
 * a game from its seed, so these and the number of its own steps between them are all a reopened game needs.
 */
import type { PlayEvent } from "../engine";
import type { Live } from "../live";
import { BX } from "../types";

/** The engine's box columns, in the order a row is saved; after them the fouls added and the seconds played. */
export const PLAYED_COLUMNS = [BX.pts, BX.fgm, BX.fga, BX.tpm, BX.tpa, BX.ftm, BX.fta, BX.orb, BX.drb, BX.ast, BX.stl, BX.blk, BX.tov, BX.pm] as const;

export interface Played {
  /** The engine's own steps since the one before. */
  skip: number;
  /** Whose lines `rows` are (engine player numbers), and the five on the floor, per team. */
  map: [number[], number[]];
  five: [number[], number[]];
  rows: [number[][], number[][]];
  made: [number, number];
  tf: [number, number];
  left: number;
  ball: 0 | 1;
  trips: number;
  log: PlayEvent[];
}

export function applyPlayed(live: Live, p: Played) {
  const e = live.sim;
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

/** Bring a fresh engine game to where the saved stretches left it. */
export function replayPlayed(live: Live, list: readonly Played[]) {
  for (const p of list) {
    for (let i = 0; i < p.skip && !live.sim.done; i++) live.step();
    applyPlayed(live, p);
  }
}
