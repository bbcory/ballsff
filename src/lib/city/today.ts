/**
 * City · today in Banner Bay: three small things a day, each paid in BB Coins. Words and rules only, as data: no screen, and nothing is kept here.
 * One thing to look at, one game to play, one shop to stop by. Whoever builds the chalkboard at Lou's cart (and the menu page's row) asks
 * `todayIn(date)` for the day's three and tells `doneToday` what has happened.
 *
 * The rules it keeps: every pay is a fixed number that is on the board before he starts (no luck, no chances); coins come from doing and
 * playing only; nothing has to be bought; a missed day costs nothing (there is no streak); the board is the same for everybody that day;
 * nothing about betting or cash.
 */

export type TodayKind = "look" | "play" | "stop";
export interface TodayThing {
  /** What happened, said in one word by whoever saw it: "saw:front-page", "played:cage", "tried:drip". */
  id: string;
  kind: TodayKind;
  /** The line on the board. */
  t: string;
  /** Where on the menu page it is done, for the one who doesn't walk. */
  at: "newsstand" | "street" | "board" | "cart" | "cage" | "old-gym" | "shore" | "lot" | "roof" | "sand" | "drip" | "shoes" | "cuts" | "packs";
}

/** What each kind pays. A win at the day's game pays `win` more; all three done pays `all` more. */
export const TODAY_PAYS = { look: 10, play: 25, stop: 10, win: 10, all: 15 } as const;
/** A board line is chalk on a small board. */
export const TODAY_MAX = 58;

const look = (id: string, t: string, at: TodayThing["at"]): TodayThing => ({ id: `saw:${id}`, kind: "look", t, at });
const play = (id: TodayThing["at"], t: string): TodayThing => ({ id: `played:${id}`, kind: "play", t, at: id });
const stop = (id: string, t: string, at: TodayThing["at"]): TodayThing => ({ id: `tried:${id}`, kind: "stop", t, at });

export const TODAY: Record<TodayKind, TodayThing[]> = {
  look: [
    look("renata", "Hear what Renata has to say at the fish counter.", "street"),
    look("biscuit", "Find Biscuit and Mrs. Pell on their walk.", "street"),
    look("tram", "Be on Coral Street when the tram comes in.", "street"),
    look("lou", "Ask Lou what's good today.", "cart"),
    look("amos", "Say hello to Coach Amos at the court's gate.", "street"),
    look("dee", "Say hello to Dee in the line at the food stand.", "cart"),
    look("moe", "Say hello to Moe outside the shoe store.", "street"),
    { id: "talked:three", kind: "look", t: "Talk to three people on Coral Street.", at: "street" },
  ],
  play: [
    play("cage", "Play a game at the Cage."),
    play("lot", "Play a game at the Lot."),
    play("old-gym", "Play a game at the Old Gym."),
    play("shore", "Play a game at the Shore."),
    { id: "beat:park", kind: "play", t: "Beat one of the Park teams.", at: "cage" },
    { id: "caught:five", kind: "play", t: "Catch five in a row with the kid.", at: "lot" },
    { id: "rode:line", kind: "play", t: "Land three tricks in one line on your board.", at: "street" },
  ],
  stop: [
    stop("drip", "Go into DRIP SHOP.", "drip"),
    stop("shoes", "Go into The Shoe Wall.", "shoes"),
    stop("cuts", "Go into Fresh Cuts.", "cuts"),
    stop("packs", "Look in at PACK DAY.", "packs"),
    stop("drip-on", "Try something on at DRIP SHOP.", "drip"),
    stop("shoes-on", "Try on a pair at The Shoe Wall.", "shoes"),
    stop("cut-kept", "Keep a new cut at Fresh Cuts.", "cuts"),
    { id: "rode:across", kind: "stop", t: "Ride your board from one street into another.", at: "street" },
  ],
};

/** A game at a court: the one kind of thing a win pays more for. */
export const winnable = (x: TodayThing): boolean => x.id.startsWith("played:");

export interface TodayBoard {
  /** The day it is for, as a count of days: the same for everybody. */
  day: number;
  things: [TodayThing, TodayThing, TodayThing];
}

/** Days since the first of January 1970, by the date's own year, month and day (so it turns at his midnight, and a clock change can't skip one). */
export function dayOf(date: Date): number {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

/**
 * The day's three. Each list is gone through in order with its own step, so nothing comes two days running and the three lists
 * don't turn together (8, 7 and 8 long, so the same three meet again after 56 days; only what the City can really notice is on a list).
 */
export function todayIn(date: Date | number): TodayBoard {
  const day = typeof date === "number" ? date : dayOf(date);
  const at = (kind: TodayKind, step: number) => TODAY[kind][(((day * step) % TODAY[kind].length) + TODAY[kind].length) % TODAY[kind].length]!;
  // (Steps that share nothing with the list's length reach every line.)
  return { day, things: [at("look", 3), at("play", 1), at("stop", 5)] };
}

export interface TodayDone {
  /** For each of the three, in the board's order: done or not. */
  done: [boolean, boolean, boolean];
  /** What the day has paid so far, and what it can still pay. */
  coins: number;
  left: number;
  /** One line under the board. */
  say: string;
}

/**
 * What has been done today. `did`: the words of what happened ("saw:front-page", "played:cage"); `won`: he won the day's game.
 * A thing pays once, however often it is done; the full-day coins come once all three are done.
 */
export function doneToday(board: TodayBoard, did: Iterable<string>, won = false): TodayDone {
  const have = new Set(did);
  const done = board.things.map((x) => have.has(x.id)) as [boolean, boolean, boolean];
  const all = done.every(Boolean);
  const played = done[board.things.findIndex((x) => x.kind === "play")]!;
  const coins = board.things.reduce((n, x, i) => n + (done[i] ? TODAY_PAYS[x.kind] : 0), 0) + (played && won ? TODAY_PAYS.win : 0) + (all ? TODAY_PAYS.all : 0);
  const more = board.things.some(winnable) ? TODAY_PAYS.win : 0;
  const most = TODAY_PAYS.look + TODAY_PAYS.play + TODAY_PAYS.stop + TODAY_PAYS.all + more;
  // (A win can only still be had while the game is unplayed: a loss is played, and paid.)
  const left = most - coins - (played && !won ? more : 0);
  const n = done.filter(Boolean).length;
  const say = all ? `That's the day. ${coins} BB Coins.` : n === 0 ? `Three things today. ${most - more} BB Coins${more ? `, ${more} more for a win` : ""}.` : `${n} of 3 done. ${coins} BB Coins so far.`;
  return { done, coins, left, say };
}

/** A board line with what it pays: "Play a game at the Cage. 25, and 10 for a win". */
export function todayLine(x: TodayThing): string {
  return winnable(x) ? `${x.t} ${TODAY_PAYS.play}, and ${TODAY_PAYS.win} for a win` : `${x.t} ${TODAY_PAYS[x.kind]}`;
}
