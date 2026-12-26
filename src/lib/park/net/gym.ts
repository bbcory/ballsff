/**
 * Park online: friends in the Old Gym. Five on five on the whole floor, up to three people on one five and the computer
 * the rest; winner stays, with the same people. The gym is the one a person plays alone (game/squad.ts: `gymRun`,
 * `gymGame`, `gymAfter`); this only says which of the five are people.
 *
 * WHO IS WHO. The five has three places for people: the five's "you" and the gym's own two men. A person keeps his
 * place for as long as he is in the room, through wins and losses; somebody who leaves frees his, and a newcomer takes
 * the first free one. The two men from the park teams are always the computer's, and always from the first two park
 * teams: nobody's own record of beaten teams is used, because every phone has to build the same ten men.
 *
 * WHAT THE ROOM CARRIES (Go.run): six whole numbers from 0 up: wins in a row, which team they were put on, which game
 * of the visit, and the place of each person in the order of Go.ids (3 for "nobody"). Anything else is not a run, and
 * the game then starts a fresh one.
 *
 * FOR WHOEVER BUILDS THE SCREEN:
 * - The next game's numbers come from `gymNext(room.state().last, won, …)`: the room keeps the last game played
 *   (`last`) on every phone that was in the room for it, so a new maker carries the run on. Whether the five won is
 *   the game's to say (the card has it). A maker who came in after that game has no `last` and starts a fresh run.
 * - Don't offer the gym while people are on both teams: there is one five for people here, the other is the computer's.
 */
import type { ParkSetup } from "@/lib/park/game/game";
import { gymAfter, gymGame, gymRun, type GymRun } from "@/lib/park/game/squad";
import { PARK_TEAMS } from "@/lib/park/game/teams";

/** What the room's "who you play" says when it is the Old Gym. (No park team has this id.) */
export const GYM_ROOM = "gym";

/** The places people take in the five. */
const PLACES = ["you", "mate1", "mate2"] as const;
const NOBODY = PLACES.length;
/** No number in a run is bigger than this (a seed is under a million; nobody wins this many in a row). */
const MOST = 9_999_999;

/** A game of a run as the friends play it: the run, and each person's place in the order of the room's Go.ids. */
export interface GymGo {
  run: GymRun;
  places: number[];
}

/** As the room carries it. */
export const runOut = (g: GymGo): number[] => [
  g.run.wins,
  g.run.side,
  g.run.game,
  ...PLACES.map((_, k) => g.places[k] ?? NOBODY),
];

/** What the room carried, checked; null when it is not a run for this many people. */
export function runIn(v: readonly number[] | undefined, people: number): GymGo | null {
  if (!v || v.length !== 3 + PLACES.length) return null;
  if (!v.every((n) => Number.isInteger(n) && n >= 0 && n <= MOST)) return null;
  // (Nobody has won a thousand in a row.)
  if (v[0]! > 999) return null;
  const places = v.slice(3).filter((p) => p !== NOBODY);
  if (places.length !== people || places.length < 1) return null;
  if (places.some((p, k) => p > NOBODY || places.indexOf(p) !== k)) return null;
  // (Nobody's place comes after a place that is nobody's: the places are in the order of the people.)
  if (v.slice(3, 3 + places.length).some((p) => p === NOBODY)) return null;
  return { run: { wins: v[0]!, side: v[1]!, game: v[2]! }, places };
}

/**
 * The next game in the room: winner stays, and everybody keeps his man. `last` is the room's last game played (its
 * ids and run; nothing: the first game of a visit), `won` whether the friends' five won it, `ids` who plays now.
 */
export function gymNext(
  last: { ids: readonly string[]; run?: readonly number[] } | null | undefined,
  won: boolean,
  ids: readonly string[],
  seed: number,
): GymGo {
  const was = last ? runIn(last.run, last.ids.length) : null;
  const run = was ? gymAfter(was.run, won) : gymRun(Math.abs(Math.floor(seed)) % MOST);
  const kept = ids.slice(0, PLACES.length).map((id) => {
    const k = was && last ? last.ids.indexOf(id) : -1;
    return k >= 0 ? was!.places[k]! : -1;
  });
  const free = PLACES.map((_, k) => k).filter((k) => !kept.includes(k));
  return { run, places: kept.map((p) => (p >= 0 ? p : free.shift()!)) };
}

/** Which man of the five each of these people will be in the next game ("you", "mate1", "mate2"), in their order. */
export function gymSpots(
  last: { ids: readonly string[]; run?: readonly number[] } | null | undefined,
  ids: readonly string[],
): string[] {
  return gymNext(last, false, ids, 0).places.map((p) => PLACES[p]!);
}

/** The setup of a game, the same on every phone. `foe` only names the game. */
export function gymSetup(seed: number, go: GymGo, to?: number): ParkSetup {
  const sides = gymGame(null, [], go.run, PARK_TEAMS);
  return {
    seed,
    squad: sides.squad,
    // (The five stand small to big, so a person's man is found by who he is, not by a fixed number.)
    seats: go.places.map((p) => sides.squad.findIndex((m) => m.id === PLACES[p])),
    foe: PARK_TEAMS[0]!.id,
    gym: { them: sides.them },
    // How many in a row this five had won before this game: the same on every phone, since it is the room's own run.
    ...(go.run.wins > 0 ? { wins: go.run.wins } : {}),
    ...(to ? { to } : {}),
  };
}

/** From what the room said: the game's setup, or a fresh run when what it carried is not a run. */
export function gymFromRoom(
  go: { seed: number; ids: readonly string[]; run?: readonly number[] },
  to?: number,
) {
  return gymSetup(
    go.seed,
    runIn(go.run, go.ids.length) ?? gymNext(null, false, go.ids, go.seed),
    to,
  );
}
