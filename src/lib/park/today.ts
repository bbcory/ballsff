/**
 * Today's man (ONE ON ONE): every day another of the forty men of the eight teams stands in its card with a number to beat, the same man for
 * everybody on the same day. He is gone tomorrow, and that is all: nothing is lost by not coming, no days are counted, nothing is sent.
 * He is one of the game's own men and nobody played his number: it is what it takes, made for the one who plays, from his own last goes, so that
 * about one go in four beats it. No server: the day is the date in one time zone. Switched off: nothing of it is shown and nothing kept.
 */
import { MOST } from "./football/one/go";
import { FOOTBALL_TEAMS, type FootballMan, type FootballTeam } from "./football/teams";

export const TODAY: { on: boolean; readonly zone: string; readonly share: number; readonly goes: number; readonly known: number; readonly fresh: readonly number[] } = {
  on: false,
  zone: "America/New_York",
  /** How many of his goes should beat the number. */
  share: 1 / 4,
  /** Of so many last goes it is worked out; and with fewer than `known` of his own, `fresh` fills it up. */
  goes: 20,
  known: 8,
  /**
   * What somebody new scores, lowest to highest: counted, a beginner's thumb over 600 goes in "quick" (B), the duel of 2e649786c, Dec 26, 2026. ("Instant":
   * 1 1 2 4 5 6 7 10, which makes the same first number.) A person's very first goes may be worse than that thumb's, which has no first time.
   */
  fresh: [1, 2, 3, 3, 5, 6, 7, 10],
};

/** Which day it is there, as a number that goes up by one at midnight. */
export function dayOf(now: Date = new Date()): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TODAY.zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now).map((x) => [x.type, Number(x.value)]));
  return Math.round(Date.UTC(p["year"]!, p["month"]! - 1, p["day"]!) / 864e5);
}
export interface TodaysMan extends FootballMan {
  team: FootballTeam;
}
const MEN: readonly TodaysMan[] = FOOTBALL_TEAMS.flatMap((team) => team.men.map((m) => ({ ...m, team })));
/** All forty before one comes again, and never two of a team on two days running. */
const STEP = 17;
export const manOf = (day: number): TodaysMan => MEN[(((day * STEP) % MEN.length) + MEN.length) % MEN.length]!;

/** So many of these, evenly from the lowest to the highest. */
const some = (all: readonly number[], n: number) => Array.from({ length: n }, (_, i) => all[Math.floor(((i + 0.5) * all.length) / n)]!);
/** The number: what about one of four goes like his last ones is more than. */
export function numberFor(goes: readonly number[]): number {
  const own = goes.slice(-TODAY.goes);
  const down = [...own, ...some(TODAY.fresh, Math.max(0, TODAY.known - own.length))].sort((a, b) => b - a);
  return Math.min(MOST.go - 1, Math.max(2, down[Math.round(down.length * TODAY.share)]!));
}

interface Kept {
  /** His last goes, oldest first. */
  goes: number[];
  /** Today's number is set once, the first time he sees it: his goes of today don't move it. */
  day: number;
  num: number;
  beaten: boolean;
}
const KEY = "bb.park.today";
type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
const whole = (v: unknown, most: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= most ? v : null);
/** (A phone that keeps nothing: as long as the page is open.) */
let here: Kept | null = null;
function read(s: Store | null, day: number): Kept {
  let k: Partial<Kept> | null = null;
  try {
    k = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<Kept> | null;
  } catch {
    k = null;
  }
  k = k && typeof k === "object" ? k : s ? null : here;
  const goes = (Array.isArray(k?.goes) ? k.goes : []).filter((v) => whole(v, MOST.go) !== null).slice(-TODAY.goes);
  const num = whole(k?.num, MOST.go);
  return k?.day === day && num !== null ? { goes, day, num, beaten: k.beaten === true } : { goes, day, num: numberFor(goes), beaten: false };
}
function write(s: Store | null, k: Kept): void {
  here = k;
  try {
    s?.setItem(KEY, JSON.stringify(k));
  } catch {
    // (Nothing kept.)
  }
}

export interface Today {
  man: TodaysMan;
  /** More than this beats him. */
  num: number;
  beaten: boolean;
}
/** Who is there today and what it takes. Null: switched off. */
export function today(now: Date = new Date(), s: Store | null = store()): Today | null {
  if (!TODAY.on) return null;
  const day = dayOf(now), k = read(s, day);
  write(s, k);
  return { man: manOf(day), num: k.num, beaten: k.beaten };
}
/** What a go of so many points does to him, without keeping it: `now`, this one beats him. */
export function todayAfter(score: number, now: Date = new Date(), s: Store | null = store()): (Today & { now: boolean }) | null {
  const t = today(now, s);
  return t && { ...t, now: !t.beaten && score > t.num };
}
/** A go is over: it is one of his last ones, and it may have beaten today's man. */
export function countGo(score: number, now: Date = new Date(), s: Store | null = store()): void {
  if (!TODAY.on) return;
  const k = read(s, dayOf(now));
  write(s, { ...k, goes: [...k.goes, Math.min(MOST.go, Math.max(0, Math.floor(score)))].slice(-TODAY.goes), beaten: k.beaten || score > k.num });
}
