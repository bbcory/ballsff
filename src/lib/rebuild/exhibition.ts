/**
 * Exhibition — one full game with no franchise behind it. A throwaway save from
 * today's pack (never stored), with one game put on this week's schedule: your
 * team at home against the opponent you picked. The season engine then runs it
 * exactly like a franchise game (live.ts startCall), so every rule is the same.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { RebuildPack } from "./pack";
import { gamesInWeek, newSave, type RebuildSave } from "./season";

/** Your team's real opponent this week in the pack, if it has one (null on a bye or after the season). */
export function scheduledOpponent(pack: RebuildPack, team: number): number | null {
  const base = newSave(pack, team, 0, 1);
  const g = gamesInWeek(base, base.week).find((x) => (x.h === team || x.a === team) && x.hs == null);
  if (!g) return null;
  return g.h === team ? g.a : g.h;
}

/** Any opponent that isn't you (seeded, so the same seed gives the same team). */
export function randomOpponent(pack: RebuildPack, team: number, seed: number): number {
  const n = pack.teams.length;
  const pick = makeRng(mixSeed(seed, "exhibition-opp")).int(n - 1);
  return pick >= team ? pick + 1 : pick;
}

export function exhibitionSave(pack: RebuildPack, team: number, opp: number, seed: number): RebuildSave {
  const save = newSave(pack, team, 0, seed);
  const foe = opp === team ? randomOpponent(pack, team, seed) : opp;
  // This week holds exactly one game with either team in it: ours.
  save.schedule = save.schedule.filter((g) => g.week !== save.week || (g.h !== team && g.a !== team && g.h !== foe && g.a !== foe));
  save.schedule.push({ id: `ex_${seed}_${team}_${foe}`, week: save.week, h: team, a: foe });
  return save;
}
