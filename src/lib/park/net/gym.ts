/**
 * Park online: friends in the Old Gym. Five on five on the whole floor, up to three people on one five and the computer
 * the rest; winner stays, with the same people. The gym is the one a person plays alone (game/squad.ts: `gymRun`,
 * `gymGame`, `gymAfter`); this only says which of the five are people.
 *
 * The first person is the five's "you"; the second and third take the places of the gym's own two men. The two men he
 * knows from the park teams stay the computer's. Every phone builds the same setup from the same few numbers.
 */
import type { ParkSetup } from "@/lib/park/game/game";
import { gymAfter, gymGame, gymRun, type GymRun } from "@/lib/park/game/squad";
import { PARK_TEAMS } from "@/lib/park/game/teams";

/** What the room's "who you play" says when it is the Old Gym. (No park team has this id.) */
export const GYM_ROOM = "gym";

/** A run as the room carries it, and back. */
export const runOut = (r: GymRun): number[] => [r.wins, r.side, r.game];
export const runIn = (v: readonly number[] | undefined, seed: number): GymRun =>
  v && v.length === 3 ? { wins: v[0]!, side: v[1]!, game: v[2]! } : gymRun(seed);

/**
 * The run of the next game in the room: winner stays. `last` is the run of the game just played (nothing: the first
 * game of a visit), `won` whether the friends' five won it. Any phone can work this out, so a new maker carries on
 * the run where the old one left it.
 */
export const gymNext = (last: readonly number[] | undefined, won: boolean, seed: number): GymRun =>
  last && last.length === 3 ? gymAfter(runIn(last, seed), won) : gymRun(seed);

/** The places people take in the five, in the order they are in the room. */
const PLACES = ["you", "mate1", "mate2"] as const;

/**
 * The next game of a run for `people` friends (1 to 3). `beaten`: the park teams the maker has beaten (which two men
 * he knows are put with them). `foe` only names the game.
 */
export function gymSetup(
  seed: number,
  run: GymRun,
  people: number,
  beaten: readonly string[] = [],
  to?: number,
): ParkSetup {
  const sides = gymGame(null, beaten, run, PARK_TEAMS);
  const n = Math.max(1, Math.min(PLACES.length, Math.floor(people)));
  return {
    seed,
    squad: sides.squad,
    // (The five stand small to big, so a person's place in it is found by who he is, not by a fixed number.)
    seats: PLACES.slice(0, n).map((id) => sides.squad.findIndex((p) => p.id === id)),
    foe: PARK_TEAMS[0]!.id,
    gym: { them: sides.them },
    ...(to ? { to } : {}),
  };
}
