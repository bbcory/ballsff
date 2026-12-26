/**
 * Park football: the rules of a game (docs/park-football.md). A test of the format: rules only, no screen uses it. Pure.
 *
 * The engine counts yards to a goal at 100. The Lot is 50 yards, so it is the last 50 of those: our goal line is 50, the middle 75, theirs 100.
 */
import type { PlayResult } from "@/lib/rebuild/play/sim";

export const LOT = { own: 50, start: 56, middle: 75, goal: 100 } as const;
export interface FootRules {
  /** Men a side. */
  men: 5 | 6 | 7;
  /** Seconds before anybody may rush, and before the passer may run. */
  count: number;
  /** First to. */
  to: number;
  /**
   * How much of the ball in the air (BB Players/CATCH.md, "Slice E in single steps") this game is played with. 0: the Lot as it always
   * was. Each step of slice E is one number higher. It is here, in the rules, because the rules are what a save, both phones of a
   * game and anything recorded already carry: a game begun at 2 goes on at 2 whatever the app has learned since, two phones are never
   * on different steps, and taking a step back is this number one lower. A save from before it has none: read it with `airOf`.
   */
  air: number;
}
/** The number people get. The lead turns it; nothing else in the app may ask for more (a picture page on this PC can: lot.html?air=N). */
export const AIR_NOW = 0;
/** The highest step that is built. A game can't be played at more than this, whatever its rules say. */
export const AIR_BUILT = 0;
export const FOOT_RULES: FootRules = { men: 5, count: 2, to: 26, air: AIR_NOW };
/** A game's step of slice E, from rules that may be older than the number (none: 0) or from a newer app (more than is built here: what is built). */
export const airOf = (r: { air?: unknown } | null | undefined): number => {
  const n = Math.floor(Number(r?.air));
  return n > 0 ? Math.min(n, AIR_BUILT) : 0;
};

export interface FootGame {
  rules: FootRules;
  score: [number, number];
  poss: 0 | 1;
  yl: number;
  down: number;
  /** This team has reached the middle: the four downs it has now are to score. */
  over: boolean;
  /** Playing for the extra: 1 or 2 (yards out: TRY). */
  tryFor: 0 | 1 | 2;
  /** The blitz of these four downs is spent. */
  blitzed: boolean;
  /** How full each team's meter is. */
  heat: [number, number];
  snaps: number;
  drives: number;
  /** Quick short throws each team has made lately: do it again and again and the other side sits on it (`sitsOn`). */
  quick: [number, number];
  /** Who won, once somebody has. */
  won: 0 | 1 | null;
}
export const newFoot = (first: 0 | 1, rules: FootRules = FOOT_RULES): FootGame => ({ rules: { ...rules, air: airOf(rules) }, score: [0, 0], poss: first, yl: LOT.start, down: 1, over: false, tryFor: 0, blitzed: false, heat: [0, 0], snaps: 0, drives: 1, quick: [0, 0], won: null });

/** Yards to the line that matters now. */
export const toGo = (g: FootGame) => (g.tryFor || g.over ? LOT.goal : LOT.middle) - g.yl;
const other = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);

function points(g: FootGame, side: 0 | 1, n: number) {
  g.score[side] += n;
  if (g.score[side] >= g.rules.to) g.won = side;
}
function ballTo(g: FootGame, side: 0 | 1, yl: number) {
  Object.assign(g, { poss: side, yl: Math.max(LOT.own + 1, Math.min(LOT.goal - 1, yl)), down: 1, tryFor: 0, blitzed: false });
  g.over = g.yl >= LOT.middle;
  g.drives++;
}
/** Yards out for each try: the short one should work about three times in four, the long one worth going for (about four in ten). */
export const TRY = { 1: 2, 2: 6 } as const;
/** After a touchdown: which try. */
export function chooseTry(g: FootGame, n: 1 | 2) {
  g.tryFor = n;
  g.yl = LOT.goal - TRY[n];
}
/**
 * The answer to throwing short before the count is over, every time: after two of those the defense has seen it, stands closer and sits on the
 * short ball (1), after three harder (2). What it leaves open is the grass behind it. A run, a throw that waits or one that goes deep, and they back off again.
 */
export const sitsOn = (g: FootGame): 0 | 1 | 2 => Math.max(0, Math.min(2, g.quick[g.poss] - 1)) as 0 | 1 | 2;
/** Short: less than this in the air. */
const SHORT = 12;
/** Early: this long before the count is over (seconds). */
const EARLY = 0.9;
/** Write a down into the game. `threw`: when the ball left his hand (ParkDown.threw), null for a run. True: a touchdown, and the try is to be chosen (unless that won it). */
export function applyFoot(g: FootGame, r: PlayResult, threw: number | null = null): boolean {
  const [o, d] = [g.poss, other(g.poss)];
  g.quick[o] = threw !== null && threw < g.rules.count - EARLY && r.air < SHORT ? Math.min(3, g.quick[o] + 1) : 0;
  g.snaps++;
  const lost = r.kind === "int" || r.kind === "fum";
  const moved = r.kind === "inc" || r.kind === "away" ? 0 : r.kind === "int" ? r.air - (r.ret ?? 0) : r.yards;
  const at = g.yl + moved;
  if (g.tryFor) {
    if (!lost && (r.td || at >= LOT.goal)) points(g, o, g.tryFor);
    if (g.won === null) ballTo(g, d, LOT.start);
    return false;
  }
  if (r.kind === "int" && at <= LOT.own) {
    // Run all the way back: theirs, and we start again.
    points(g, d, 6);
    if (g.won === null) ballTo(g, o, LOT.start);
    return false;
  }
  // The field turns round for the other team.
  const turned = LOT.own + LOT.goal - at;
  if (lost) return (ballTo(g, d, turned), false);
  if (r.td || at >= LOT.goal) {
    points(g, o, 6);
    return g.won === null;
  }
  if (at <= LOT.own) {
    points(g, d, 2);
    if (g.won === null) ballTo(g, d, LOT.start);
    return false;
  }
  g.yl = at;
  if (!g.over && at >= LOT.middle) Object.assign(g, { over: true, down: 1, blitzed: false });
  else if (++g.down > 4) ballTo(g, d, turned);
  return false;
}
