/**
 * The new overalls judge players harder, so starters' skills average lower than on the old file, the blockers most of
 * all. The game engines were tuned to the old numbers: a franchise on the new ones reads each skill back on that
 * scale when a game is played, so sacks and scoring stay where they were. What the screens show is not touched.
 */
import { lineupFrom, type Lineup } from "./depth";
import type { Player, Pos } from "./types";
import { depthOf, rosterOf, type RebuildSave } from "./season";

/** Old starters' average minus new (nfl.v7 against nfl.v8, the 32 opening depth charts). */
const LIFT: Record<Pos, Record<string, number>> = {
  QB: { ths: 3.4, thm: 4.4, thd: 4.3, thp: 4.1, tup: 4.4, awr: 4.8, tor: 3.2, spd: -0.9, elu: 3.2, acc: 3.2, str: 4.8, agi: 1.4, bsc: 3.8 },
  RB: { acc: 3.5, vis: 3.8, elu: 3.6, pow: 3.7, bsc: 4.1, cth: 3.6, pbk: 3.4, agi: 2.6, str: 3.2, awr: 3, yac: 3 },
  WR: { rte: 1.9, rel: 1.9, cth: 1.5, cit: 1.6, yac: 1.9, acc: 2.1, agi: 1.9, str: 1.4, awr: 1.3, bsc: 1.5, elu: 1.4 },
  TE: { cth: 3.8, rte: 3.6, rbk: 3.2, pbk: 3.1, cit: 3.6, str: 3.5, yac: 4.3, acc: 3.2, agi: 2, awr: 3.2, bsc: 3.2, elu: 3.3 },
  OT: { pbk: 5.3, rbk: 5.6, str: 5.2, awr: 5.6, agi: 3.4, spd: 1, acc: 6.1 },
  IOL: { pbk: 2.6, rbk: 2.2, str: 2.5, awr: 2.6, agi: 2.4, acc: 2.7 },
  EDGE: { prp: 1.8, prf: 2.2, rsh: 1.8, acc: 2.3, str: 2.2, tak: 2, agi: 2.1, awr: 1.6 },
  IDL: { prp: 2, prf: 2, rsh: 1.8, str: 1.8, tak: 1.7, acc: 2, agi: 0.6, awr: 1.5 },
  LB: { tak: 3.4, rsh: 2.9, pur: 3.6, zon: 2.8, awr: 2.7, spd: 0.6, man: 3.2, bli: 2.8, acc: 3.1, str: 2.7, agi: 2.5 },
  CB: { man: 4.2, zon: 3.5, prs: 3.3, bsk: 4.2, acc: 3.9, tak: 4.1, str: 3.3, agi: 2.9, awr: 3.1, pur: 3.4 },
  S: { zon: 3.3, man: 3.8, tak: 3, awr: 2.5, bsk: 3.5, pur: 2.4, acc: 2.9, str: 2.6, agi: 1.3 },
  K: { kpw: 1.4, kac: 1.1 },
  P: { kpw: 0.8, kac: 0.9 },
};

function lifted(p: Player): Player {
  const a = { ...p.a };
  for (const [k, v] of Object.entries(LIFT[p.p])) if (a[k as keyof typeof a] != null) (a as Record<string, number>)[k] = Math.max(1, Math.min(99, (a as Record<string, number>)[k]! + v));
  return { ...p, a };
}

/** Team `t`'s lineup as a game plays it. */
export function gameLineup(save: RebuildSave, t: number): Lineup {
  const roster = rosterOf(save, t);
  return lineupFrom(depthOf(save, t), save.ratings === 2 ? roster.map(lifted) : roster);
}
