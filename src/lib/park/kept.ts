/**
 * Park · what the phone remembers: how often each team was beaten, and a game that was cut off in the middle (the phone dropped the app).
 * Kept on this phone only. Pure but for the store it is handed, so it can be tested; a phone that keeps nothing (private mode) just forgets.
 */
import type { ParkCourt } from "./court";
import type { ParkSave } from "./game/game";
import { parkWinner } from "./game/rules";
import { PARK_TEAMS } from "./game/teams";

export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** The Old Gym's five on five, where the eight teams have their ids: counted by itself, never as one of them. */
export const GYM = "gym";
const IDS = [...PARK_TEAMS.map((t) => t.id), GYM];
/** Team id (or GYM) → [won, lost]. */
export type ParkRecord = Record<string, [number, number]>;
export interface CutOff {
  foe: string;
  court: ParkCourt["id"];
  seed: number;
  save: ParkSave;
  /** Which of his career players he was (the slot), or null for the stand-in. */
  you?: number | null;
}
const RECORD = "bb-park-record";
const GAME = "bb-park-game";
const LAST = "bb-park-last";
const YOU = { nba: "bb-park-you", nfl: "bb-park-you-football" } as const;

function read(s: Store | null, key: string): unknown {
  try {
    return JSON.parse(s?.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(s: Store | null, key: string, v: unknown) {
  try {
    if (v === null) s?.removeItem(key);
    else s?.setItem(key, JSON.stringify(v));
  } catch {
    /* Full, or a phone that keeps nothing: not remembered, still played. */
  }
}
/** This phone's store, or null where there is none. */
export function phone(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : 0);
export function recordOf(s: Store | null): ParkRecord {
  const v = read(s, RECORD);
  const out: ParkRecord = {};
  if (!v || typeof v !== "object") return out;
  for (const id of IDS) {
    const r = (v as Record<string, unknown>)[id];
    if (Array.isArray(r)) out[id] = [count(r[0]), count(r[1])];
  }
  return out;
}
/** A game is over: counted once, and no longer one to go on with. Answers how often this team has been beaten now. */
export function countGame(s: Store | null, foe: string, won: boolean): number {
  const all = recordOf(s);
  const [w, l] = all[foe] ?? [0, 0];
  all[foe] = won ? [w + 1, l] : [w, l + 1];
  write(s, RECORD, all);
  dropCutOff(s);
  return all[foe][0];
}

/** The team he played last (or GYM), or "" when he has never played here. */
export const keepLast = (s: Store | null, foe: string) => write(s, LAST, foe);
export function lastTeam(s: Store | null): string {
  const id = read(s, LAST);
  return IDS.find((x) => x === id) ?? "";
}

/** The park teams he has beaten, weakest first. */
export const beatenTeams = (r: ParkRecord): string[] =>
  PARK_TEAMS.filter((t) => (r[t.id]?.[0] ?? 0) > 0).map((t) => t.id);

/** Who he plays as: a career player's slot, null = the stand-in on purpose, undefined = he has never said. */
export const keepYou = (s: Store | null, slot: number | null, sport: keyof typeof YOU = "nba") =>
  write(s, YOU[sport], slot === null ? "me" : slot);
export function whoIsYou(s: Store | null, sport: keyof typeof YOU = "nba"): number | null | undefined {
  const v = read(s, YOU[sport]);
  if (v === "me") return null;
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : undefined;
}

/** The two places that have a very first game of their own: three on three, and one on one at the Cage. */
export type FirstPlace = "three" | "one";
const FIRSTS = "bb-park-first-basket";
const firsts = (s: Store | null): Partial<Record<FirstPlace, "open" | "done">> => {
  const v = read(s, FIRSTS);
  return v && typeof v === "object" ? (v as Partial<Record<FirstPlace, "open" | "done">>) : {};
};
/**
 * Is his first basket here still to come, in the first game he ever plays here? Then the gold on his shot bar is wide (game/rules.ts `wide`).
 * `fresh`: nobody has played here on this phone yet. It is written down as begun, so that a first game the phone cut off is still the first.
 */
export function firstBasket(s: Store | null, place: FirstPlace, fresh: boolean): boolean {
  const v = firsts(s);
  if (v[place]) return v[place] === "open";
  if (!fresh) return false;
  write(s, FIRSTS, { ...v, [place]: "open" });
  return true;
}
/** He has made it, or that first game is over: never again. */
export function firstDone(s: Store | null, place: FirstPlace) {
  const v = firsts(s);
  if (v[place] === "open") write(s, FIRSTS, { ...v, [place]: "done" });
}
/** The button in Park's corner: how the man on the ball guards. A as it always was, B he slides with him and cuts him off (play/ahead.ts): what somebody has who never chose. */
export type Guard = "A" | "B";
const GUARD = "bb-park-guard";
/** How the man on the ball guards in three on three. Who has never chosen gets "cuts you off" (the lead, Dec 27: PARK-3ON3-DEFENSE-TWO-WAYS.md). */
export const keptGuard = (s: Store | null): Guard => (read(s, GUARD) === "A" ? "A" : "B");
export const keepGuard = (s: Store | null, g: Guard) => write(s, GUARD, g);

export const keepCutOff = (s: Store | null, g: CutOff) => write(s, GAME, g);
export const dropCutOff = (s: Store | null) => write(s, GAME, null);
/** The game that was cut off, if there is one that can still be played. Anything odd in the store is no game. */
export function cutOff(s: Store | null): CutOff | null {
  const g = read(s, GAME) as Partial<CutOff> | null;
  const v = g?.save;
  if (!g || !v || v.v !== 1 || !PARK_TEAMS.some((t) => t.id === g.foe)) return null;
  if (g.court !== "cage" && g.court !== "shore" && g.court !== "gym") return null;
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (
    !whole(g.seed) ||
    !whole(v.n) ||
    !Array.isArray(v.score) ||
    v.score.length !== 2 ||
    !v.score.every(whole)
  )
    return null;
  if ((v.off !== 0 && v.off !== 1) || parkWinner(v.score, { brains: [] as never }) >= 0)
    return null;
  // (He is the one coming back to it, whoever was on his seat.)
  return {
    foe: g.foe!,
    court: g.court,
    seed: g.seed,
    save: { v: 1, n: v.n, score: [v.score[0], v.score[1]], off: v.off, on: [true] },
    you: whole(g.you) ? g.you : null,
  };
}

/** From one basket short of the target for both: the next one doesn't have to be the last. */
export const winByTwo = (score: readonly [number, number], to = 21, by = 2) =>
  by > 1 && Math.min(score[0], score[1]) >= to - 1;
export const beaten = (n: number) =>
  n === 1 ? "Beaten once" : n === 2 ? "Beaten twice" : `Beaten ${n} times`;
