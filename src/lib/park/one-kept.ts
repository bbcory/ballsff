/**
 * Park · ONE ON ONE at the Cage, what the phone remembers: his row (every win of the running one, and his best before it) and the game he is in.
 * Kept on this phone only. Pure but for the store it is handed (kept.ts's), so it can be tested.
 *
 * A game is written down as BEGUN the moment it opens, before anything is played. From then on there are three ways out of it and no fourth:
 * it is played to its end (the row grows, or is over), he walks out (a loss: the row is over), or the phone drops the app, and then the game is
 * still there when he comes back and goes on from its last basket. So closing the app on a game that is going badly saves nothing.
 *
 * RUN IT BACK, once in every row: the first game of a row he loses by play (not by walking out, and not to the first man, against whom "Again"
 * is the same thing) may be played again right away, the same man, from 0. Won, the row goes on as if he had beaten him the first time; lost,
 * it is over. The row that loss ended is held (`offer`) only until the next game opens: a new row drops it, `backOne` takes it up.
 */
import type { ParkSave } from "./game/game";
import { afterOne, NO_ROW, numberOf, ONE, type OneRow, type OneScore } from "./game/one";
import type { Store } from "./kept";

/** The game he is in. */
export interface OneGame {
  /** Which man: 1 = the first. */
  number: number;
  seed: number;
  /** Which of his career players he is (the slot), or null for the stand-in. */
  you: number | null;
  /** As it stood after the last basket; null = nothing scored yet, it starts over the same. */
  save: ParkSave | null;
  /** Which way of playing it was begun under (`PLAYS`). */
  plays?: number;
}
export interface OneKept {
  row: OneRow;
  game: OneGame | null;
  /** This row has had its RUN IT BACK. (Old saves: not used.) */
  used: boolean;
  /** The wins of the row a loss has just ended, while he may still run it back; null otherwise. */
  offer: readonly OneScore[] | null;
}
const KEY = "bb-park-one";
/**
 * The men's way of playing, counted up whenever a man with the same number plays differently (or is another man): a game cut off under an
 * older one can't go on step for step, so it starts anew against the same number, and the row is kept. (1, or nothing: the first 24 men.)
 * Also when the court's own rules change under everybody. 3: Cory's court rules (Dec 27, 2026): a check up top after every score, nothing
 * taken back after one, over the line is the other man's ball, gold is in. 4: defense on the ball (Dec 26, 2026): his man slides with the
 * ball and stops a drive he is in front of, so the same thumbs no longer give the same game. 5: the check up top is one pass from
 * twelve feet (Dec 28, 2026), so the men set off from other spots.
 */
export const PLAYS = 5;
/** No row is longer than this on a phone that tells the truth. */
const MOST = 500;

const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
const over = (s: readonly [number, number]) => Math.max(s[0], s[1]) >= ONE.to;
function scoreOf(v: unknown): OneScore | null {
  return Array.isArray(v) && v.length === 2 && whole(v[0]) && whole(v[1]) ? [v[0], v[1]] : null;
}
function rowOf(v: unknown): OneRow {
  const r = v as Partial<OneRow> | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.won)) return NO_ROW;
  const won = r.won.map(scoreOf);
  // (A win he didn't win, or anything odd: no row. His best stands if it is a number.)
  const best = whole(r.best) ? Math.min(MOST, r.best) : 0;
  if (won.length > MOST || won.some((s) => !s || s[0] <= s[1])) return { won: [], best };
  return { won: won as OneScore[], best };
}
function gameOf(v: unknown, row: OneRow): OneGame | null {
  const g = v as Partial<OneGame> | null;
  // (The man is the row's next one, whatever the store says.)
  if (!g || typeof g !== "object" || !whole(g.seed) || (g.number !== row.won.length + 1 && g.number !== numberOf(row))) return null;
  const s = g.save as Partial<ParkSave> | null | undefined;
  const score = s ? scoreOf(s.score) : null;
  const save: ParkSave | null =
    s && s.v === 1 && whole(s.n) && score && (s.off === 0 || s.off === 1)
      ? { v: 1, n: s.n, ...(whole(s.ago) && s.ago > 0 ? { ago: s.ago } : {}), score: [score[0], score[1]], off: s.off, on: [true], ...(s.aim === 1 ? { aim: 1 as const } : {}) }
      : null;
  // (Begun under an older way of playing: the same man from 0. One that was already over still counts as it ended.)
  const goes = g.plays === PLAYS || (!!save && over(save.score));
  return { number: g.number, seed: g.seed, you: whole(g.you) ? g.you : null, save: goes ? save : null, plays: PLAYS };
}
/** The wins a loss ended, if they are wins and there are some. */
function offerOf(v: unknown): readonly OneScore[] | null {
  if (!Array.isArray(v) || !v.length || v.length > MOST) return null;
  const won = v.map(scoreOf);
  return won.some((s) => !s || s[0] <= s[1]) ? null : (won as OneScore[]);
}
const NONE = { used: false, offer: null } as const;
function write(s: Store | null, v: OneKept) {
  try {
    s?.setItem(KEY, JSON.stringify(v));
  } catch {
    /* Full, or a phone that keeps nothing: not remembered, still played. */
  }
}

/** His row and the game he is in. Anything odd in the store is no row and no game. */
export function keptOne(s: Store | null): OneKept {
  let v: Partial<OneKept> | null = null;
  try {
    v = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<OneKept> | null;
  } catch {
    v = null;
  }
  if (!v || typeof v !== "object") return { row: NO_ROW, game: null, ...NONE };
  const row = rowOf(v.row);
  const game = gameOf(v.game, row);
  const used = v.used === true;
  // (Kept after its last basket and never closed: it is over, and counts as it ended. He isn't at its end, so nothing is run back.)
  if (game?.save && over(game.save.score)) {
    const next = afterOne(row, game.save.score).next;
    const k: OneKept = { row: next, game: null, used: used && next.won.length > 0, offer: null };
    write(s, k);
    return k;
  }
  // (An offer stands only beside an ended row with no game in it, and only once.)
  const offer = !game && !row.won.length && !used ? offerOf(v.offer) : null;
  return { row, game, used, offer };
}
/** A game opens: the one he was in if there is one, else a new one against the row's next man, written down before it is played. */
export function beginOne(s: Store | null, seed: number, you: number | null): OneKept & { game: OneGame } {
  const k = keptOne(s);
  if (k.game) return { ...k, game: k.game };
  // (A new game is not the one run back: the offer is gone.)
  const game: OneGame = { number: numberOf(k.row), seed, you, save: null, plays: PLAYS };
  const v = { row: k.row, game, used: k.used, offer: null };
  write(s, v);
  return v;
}
/**
 * RUN IT BACK: the man who has just beaten him, again, from 0, with the row he had. Null if there is nothing to run back (then it is "Again").
 * From here the row has used its one: lose and it is over.
 */
export function backOne(s: Store | null, seed: number, you: number | null): (OneKept & { game: OneGame }) | null {
  const k = keptOne(s);
  if (!k.offer) return null;
  const row: OneRow = { won: k.offer, best: k.row.best };
  const v = { row, game: { number: numberOf(row), seed, you, save: null, plays: PLAYS }, used: true, offer: null };
  write(s, v);
  return v;
}
/** After a basket, and as the app goes away: where the game stands. Nothing if he isn't in one. */
export function keepOne(s: Store | null, save: ParkSave) {
  const k = keptOne(s);
  if (k.game) write(s, { ...k, game: { ...k.game, save } });
}
/** The game he is in is over: `score` his points and the other man's, null = he walked out, which is a loss. What to show, and the row is kept. */
export function endOne(s: Store | null, score: OneScore | null): ReturnType<typeof afterOne> & { best: number; back: boolean } {
  const k = keptOne(s);
  const r = afterOne(k.row, score);
  // (`back`: he lost it by play, this row hasn't had its one yet, and there is a row to save: he may run it back.)
  const back = !!r.lost && !!score && !k.used && k.row.won.length > 0;
  write(s, { row: r.next, game: null, used: !r.lost && k.used, offer: back ? k.row.won : null });
  // (`best`: his best row before this one, as the end's balls want it.)
  return { ...r, best: k.row.best, back };
}
