/**
 * TWO ON TWO: this week's team (as ONE ON ONE has today's man, lib/park/today.ts). Every week another of the eight teams of the Lot covers,
 * the same team for everybody; so many touchdowns in a row against them beats them, once a week. Gone next week, and that is all: nothing
 * is lost by not coming, nothing is sent. No server: the week is the date in one time zone. Off: nothing of it is shown and nothing kept.
 */
import { dayOf } from "../../today";
import { FOOTBALL_TEAMS, type FootballTeam } from "../teams";

export const WEEK = { on: false, /** Touchdowns in a row that beat them. */ need: 3 };
/** (Pages on this PC can look at it early with ?wk=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("wk=1");
export const weekOn = (): boolean => WEEK.on || early();
/** Which week it is, as a number that goes up by one at Monday's midnight. (Day 0 was a Thursday.) */
export const weekOf = (now: Date = new Date()): number => Math.floor((dayOf(now) + 3) / 7);
/** All eight before one comes again. */
const STEP = 3;
export const teamOf = (week: number): FootballTeam => FOOTBALL_TEAMS[(((week * STEP) % FOOTBALL_TEAMS.length) + FOOTBALL_TEAMS.length) % FOOTBALL_TEAMS.length]!;

interface Kept {
  week: number;
  /** Touchdowns in a row against them, now. */
  row: number;
  beaten: boolean;
}
const KEY = "bb.park.two.week";
type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
/** (A phone that keeps nothing: as long as the page is open.) */
let here: Kept | null = null;
function read(s: Store | null, week: number): Kept {
  let k: Partial<Kept> | null = null;
  try {
    k = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<Kept> | null;
  } catch {
    k = null;
  }
  k = k && typeof k === "object" ? k : s ? null : here;
  const row = typeof k?.row === "number" && Number.isInteger(k.row) && k.row > 0 && k.row < 1e5 ? k.row : 0;
  return k?.week === week ? { week, row, beaten: k.beaten === true } : { week, row: 0, beaten: false };
}
function write(s: Store | null, k: Kept): void {
  here = k;
  try {
    s?.setItem(KEY, JSON.stringify(k));
  } catch {
    // (Nothing kept.)
  }
}
export interface ThisWeek {
  team: FootballTeam;
  need: number;
  row: number;
  beaten: boolean;
}
/** Who covers this week and how it stands. Null: switched off. */
export function thisWeek(now: Date = new Date(), s: Store | null = store()): ThisWeek | null {
  if (!weekOn()) return null;
  const k = read(s, weekOf(now));
  return { team: teamOf(k.week), need: WEEK.need, row: k.row, beaten: k.beaten };
}
/** A drive against them is over. `now`: this one beat them. */
export function countWeek(touchdown: boolean, now: Date = new Date(), s: Store | null = store()): (ThisWeek & { now: boolean }) | null {
  if (!weekOn()) return null;
  const k = read(s, weekOf(now)), row = touchdown ? k.row + 1 : 0, beats = !k.beaten && row >= WEEK.need;
  write(s, { week: k.week, row, beaten: k.beaten || beats });
  return { team: teamOf(k.week), need: WEEK.need, row, beaten: k.beaten || beats, now: beats };
}
/** On the card of the Lot. */
export const weekLine = (w: ThisWeek): string => (w.beaten ? `You beat ${w.team.name} this week` : `This week: ${w.team.name}. ${w.need} touchdowns in a row beats them`);
/** Under the number when a drive is over; "": nothing about them (they are beaten already, and it was said then). */
export const weekWord = (w: ThisWeek & { now: boolean }): string => (w.now ? `You beat ${w.team.name}` : w.beaten ? "" : w.row ? `${w.team.name}: ${w.row} of ${w.need}` : `${w.team.name}: start again`);
