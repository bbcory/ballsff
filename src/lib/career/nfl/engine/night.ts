/**
 * Career · Football — the game being played, kept on the phone so a reload goes on with it. Only what was done on each
 * down is kept: the league's engine plays everything between them the same again (open.ts). One at a time, apart from
 * the career save.
 */
import { dropKept, readKept, writeKept } from "../../kept-night";
import type { GameAsk } from "../../contract";
import type { Wet } from "@/lib/rebuild/play/weather";
import type { KeptDown, Press } from "./session";

const KEY = "bb-career-night-nfl";
export interface Night {
  of: string;
  ask: GameAsk;
  arcade: boolean;
  rotate: boolean;
  /** With the coach's kicks (kicks.ts). Missing: begun before there were any, and played to its end without. */
  kicks?: boolean;
  /** He takes his team's kicks himself (my-kick.ts), and what came of each so far. Missing: begun before he could. */
  shots?: string[];
  /** A passer finds each level harder (me.ts LEVELS). Missing: begun before that. */
  steps?: boolean;
  /** Kicks can be blocked. Missing: begun before that. */
  blocks?: boolean;
  /** The coaches know the clock (rebuild/coach-clock.ts). Missing: begun before that. */
  wise?: boolean;
  /** Shared tackles count (down.ts SHARED). Missing: begun before that. */
  shared?: boolean;
  /** Two-point tries by the card, and his own choice (rebuild/coach-clock.ts). Missing: begun before that. */
  tries?: boolean;
  /** Every team plays its own way (rebuild/play/style.ts). Missing: begun before that. */
  styles?: boolean;
  /** The lane a back is shown is an honest guess (rebuild/play/sight.ts LANE). Missing: begun before that, and the light stays as it was to the end. */
  guess?: boolean;
  /** Fourth down as a coach weighs it (rebuild/fourths.ts). Missing: begun before that. */
  fourths?: boolean;
  /** Rain or snow, and cuts are slippery (rebuild/play/weather.ts). Missing: begun before that, or a dry field. */
  wet?: Wet;
  /** A strict passer, a linebacker's bonuses, a college receiver's handicap (me.ts). Missing: begun before them. */
  sharp?: boolean;
  downs: KeptDown[];
  /** Called since the last of them: a timeout, a spike. */
  pre?: Press[];
  /** Where it stood: his team's points, theirs, the quarter, seconds left in it. */
  at: [number, number, number, number];
  /** The last of `downs` was over and not yet booked: `at` is from before it. */
  open?: boolean;
}

export const nightOf = (ask: GameAsk): string => [ask.seed, ask.player.first, ask.player.last, ask.us.ab, ask.them.ab, ask.home].join("|");

export function keptNight(of?: string): Night | null {
  try {
    const n = JSON.parse(readKept(KEY, of) ?? "null") as Night | null;
    return n && (of === undefined || n.of === of) ? n : null;
  } catch {
    return null;
  }
}
export const heldScore = (ask: GameAsk): [number, number] | null => {
  const n = keptNight(nightOf(ask));
  return n ? [n.at[0], n.at[1]] : null;
};
export function writeNight(night: Night) {
  try {
    writeKept(KEY, night.of, JSON.stringify(night));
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
