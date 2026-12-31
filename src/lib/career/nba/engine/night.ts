/**
 * Career · Basketball — the game being played, kept on the phone so a reload goes on with it (game.ts `again`). One at
 * a time, apart from the career save.
 */
import { dropKept, readKept, writeKept } from "../../kept-night";
import type { CareerGame, CareerStand, NightLog } from "./game";

const KEY = "bb-career-night";
type Ask = CareerGame["ask"];
export interface Night {
  of: string;
  ask: Ask;
  tune: CareerGame["tune"];
  log: NightLog;
  /** Where it stood when written: what the presses must make again. */
  stand: CareerStand;
  /** Which build wrote it: a game written down whole only wakes in the code that wrote it. */
  by?: string;
}
/** A built file's address changes when what is in it, or what it loads, does. */
const BUILD = import.meta.url;

/** The same game asked for again, whichever way it is to be played. */
export const nightOf = (ask: Ask): string => [ask.seed, ask.player.first, ask.player.last, ask.us.ab, ask.them.ab, ask.home].join("|");

export function keptNight(of?: string): Night | null {
  try {
    const n = JSON.parse(readKept(KEY, of) ?? "null") as Night | null;
    return n && (of === undefined || n.of === of) ? n : null;
  } catch {
    return null;
  }
}

/**
 * The kept night, playing again. Ends with the game where it was: by the same presses, or, if they no longer make the
 * same game, from the saved score, clock and box (`from` makes a fresh one). Null = it cannot be had back at all.
 */
export function* reopen(kept: Night, from: () => CareerGame): Generator<number, CareerGame | null> {
  try {
    if (kept.by !== BUILD && kept.log.some((e) => e[0] === "snap")) throw new Error("written by another build");
    const game = from();
    yield* game.replaying(kept.log);
    if (JSON.stringify(game.stand()) === JSON.stringify(kept.stand)) return game;
  } catch {
    /* the presses no longer fit this game */
  }
  try {
    const game = from();
    game.from9(kept.stand);
    if (!game.over) game.carry();
    return game;
  } catch {
    return null;
  }
}
/** The score of the night kept for this game, his side first; null when none is. */
export function heldScore(ask: Ask): [number, number] | null {
  const sides = keptNight(nightOf(ask))?.stand.eng.sides;
  const us = ask.home ? 0 : 1;
  return sides ? [sides[us]!["score"] as number, sides[1 - us]!["score"] as number] : null;
}
export function keepNight(of: string, game: CareerGame) {
  try {
    writeKept(KEY, of, JSON.stringify({ of, ask: game.ask, tune: game.tune, log: game.log, stand: game.stand(), by: BUILD } satisfies Night));
  } catch {
    /* no room: a reload starts the game over, as it used to */
  }
}
export function dropNight(of?: string) {
  try {
    dropKept(KEY, of);
  } catch {
    /* nothing kept */
  }
}
