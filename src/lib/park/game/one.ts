/**
 * Park · ONE ON ONE at the Cage: him against one man, to 7. Win and the next man comes, better than the last; lose and the row is over. The
 * number to beat is wins in a row (components/park/menu/row-end.tsx shows it). Pure: who comes, how good he is, how it is played, and what a
 * game does to the row. The game itself is the park's (game.ts), with nothing checked and nobody else on the floor.
 *
 * The men get better in what they can do and in how well they let go of a shot, never by luck: a good thumb beats the first nearly always,
 * and about half its rows end by the fifth, without the one second chance; an ordinary one's by the third (counted: docs/park-game.md).
 * The first is softer than the rest by a good bit: whoever is new here should seldom go home with nothing.
 */
import type { NAttrs } from "@/lib/rebuild/nba/types";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { Brain } from "./brain";
import type { ParkSetup } from "./game";
import type { Habit } from "./stand";
import { ONE_LOOKS } from "./one-looks";
import { PARK_TEAMS, type ParkTeam } from "./teams";

/** To what; and after how many steps of play (four minutes) the next basket wins, whoever makes it. */
export const ONE = { to: 7, by: 1, last: 4 * 60 * 60 } as const;
/**
 * Who comes, in order: the team, his place in it, how many points better he is here than with his team (every rating), and the one thing he
 * always does (stand.ts). The points are not a straight line, because the men are not alike: what counts is that each is beaten less often than
 * the last (scripts/gameday/row.ts counts it). After the last of them it starts over with the fourth, better still.
 */
const LINE: readonly (readonly [string, number, number, Habit])[] = [
  ["sunday", 0, -13, "shoots"], ["sunday", 1, -2, "back"], ["sunday", 2, 7, "fakes"], ["rattlers", 0, 34, "right"],
  ["rattlers", 2, 30, "rim"], ["watch", 0, 28, "pulls"], ["light", 2, 36, "back"], ["deep", 2, 27, "pulls"],
  ["screen", 0, 34, "left"], ["watch", 2, 33, "right"], ["deep", 0, 35, "left"], ["hands", 0, 22, "reaches"],
  ["regulars", 1, 36, "reaches"], ["screen", 1, 36, "shadesRight"], ["hands", 1, 23, "fakes"], ["hands", 2, 26, "shadesLeft"],
  ["light", 0, 28, "waits"], ["regulars", 2, 39, "waits"], ["regulars", 0, 36, "fakes"], ["deep", 1, 24, "quick"],
  ["rattlers", 1, 22, "jumps"], ["screen", 2, 32, "jumps"], ["light", 1, 26, "up"], ["watch", 1, 34, "up"],
];
const AGAIN = 3;
/** Each time round, that much more. */
const ROUND = 6;
/** How well he times a release, as a thumb's error in steps, from the first man to the eighth (the teams' own scale: 7 a beginner, 2.5 a good player). */
const TOUCH = [6.5, 2.4] as const;

export interface OneMan {
  /** 1 = the first. */
  number: number;
  team: ParkTeam;
  player: PPlayer;
  brain: Brain;
  /** What he always does. */
  habit: Habit;
}
/** The place in the line for this number, and how much better he is than with his team. */
function placeOf(number: number) {
  const k = number - 1;
  const loop = LINE.length - AGAIN;
  const at = k < LINE.length ? k : AGAIN + ((k - LINE.length) % loop);
  return { man: LINE[at]!, by: LINE[at]![2] + (k < LINE.length ? 0 : ROUND * (1 + Math.floor((k - LINE.length) / loop))) };
}
export const riseOf = (number: number) => placeOf(number).by;
/** The man who comes after so many wins: 1 with none. */
export function oneMan(number: number): OneMan {
  const { man, by } = placeOf(number);
  const [id, place, , habit] = man;
  const team = PARK_TEAMS.find((t) => t.id === id)!;
  const p = team.players[place]!;
  const a = Object.fromEntries(Object.entries(p.a).map(([r, v]) => [r, Math.max(25, Math.min(99, v + by))])) as NAttrs;
  const u = Math.min(1, (number - 1) / 7);
  const look = ONE_LOOKS[p.id];
  return { number, team, player: { ...p, a, ...(look ? { look, far: true } : {}) }, brain: { ...team.brain, touch: TOUCH[0] + (TOUCH[1] - TOUCH[0]) * u }, habit };
}
/** His game against the man with this number. (Ones and twos; who was scored on has the ball; the man on the ball cuts you off.) */
export const oneSetup = (you: PPlayer, number: number, seed: number): ParkSetup => {
  const m = oneMan(number);
  return { seed, squad: [you], seats: [0], foe: m.team.id, away: { squad: [m.player], seats: [] }, awayBrain: m.brain, ones: true, to: ONE.to, by: ONE.by, last: ONE.last, run: "loser", habit: m.habit, ahead: true };
};

/** His points and the other man's. */
export type OneScore = readonly [number, number];
export interface OneRow {
  /** Every win of the row that is running, oldest first. */
  won: readonly OneScore[];
  /** His best row before this one began. */
  best: number;
}
export const NO_ROW: OneRow = { won: [], best: 0 };
/**
 * For somebody the start is too easy for: once his best row is `after` or more, a new row begins with man `from` (the first who isn't
 * one of the three soft ones) and goes on from there. The men are who they are: nobody is made better for it, he only meets them sooner.
 * A row counts its wins as ever. Prepared and switched off: the lead turns it on (docs: shared notes if-its-too-easy.md).
 */
export const FIRST = { on: false, after: 10, from: 4 };
/** (Picture pages on this PC can look at it early with ?first=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("first=1");
export const firstOn = (): boolean => FIRST.on || early();
/** How many of the line's first men a row leaves out. */
export const skipped = (row: OneRow): number => (firstOn() && row.best >= FIRST.after ? FIRST.from - 1 : 0);
/** The number of the man a row meets next. */
export const numberOf = (row: OneRow): number => row.won.length + 1 + skipped(row);
/** After a game. `score` null = he walked out of it, which is a loss. `over`: what to show, and `next`: the row that goes on (or the new one). */
export function afterOne(row: OneRow, score: OneScore | null): { lost: OneScore | null; won: readonly OneScore[]; next: OneRow } {
  if (score && score[0] > score[1]) {
    const won = [...row.won, score];
    return { lost: null, won, next: { won, best: row.best } };
  }
  return { lost: score ?? [0, ONE.to], won: row.won, next: { won: [], best: Math.max(row.best, row.won.length) } };
}
