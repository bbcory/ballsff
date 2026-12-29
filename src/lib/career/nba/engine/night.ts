/**
 * Career · Basketball — the game being played, kept on the phone so a reload goes on with it (game.ts `again`). One at
 * a time, apart from the career save.
 */
import type { CareerGame, NightLog } from "./game";

const KEY = "bb-career-night";
type Ask = CareerGame["ask"];
export interface Night {
  of: string;
  ask: Ask;
  tune: CareerGame["tune"];
  log: NightLog;
}

/** The same game asked for again, whichever way it is to be played. */
export const nightOf = (ask: Ask): string => [ask.seed, ask.player.first, ask.player.last, ask.us.ab, ask.them.ab, ask.home].join("|");

export function keptNight(of?: string): Night | null {
  try {
    const n = JSON.parse(localStorage.getItem(KEY) ?? "null") as Night | null;
    return n && (of === undefined || n.of === of) ? n : null;
  } catch {
    return null;
  }
}
export function keepNight(of: string, game: CareerGame) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ of, ask: game.ask, tune: game.tune, log: game.log } satisfies Night));
  } catch {
    /* no room: a reload starts the game over, as it used to */
  }
}
export function dropNight() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}
