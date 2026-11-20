/**
 * Stat Showdown (pure): a two-player card game on real player-seasons.
 * Each player is dealt five player-season cards. Players take turns calling:
 * the caller lays one card face down and names a stat; the other player sees
 * only the stat and answers with one of their cards. Higher number takes the
 * round, both cards are spent. First to three rounds wins (five rounds at most).
 * Replayable from the seed and the move list, like every other room game.
 */
import { makeRng, mixSeed } from "./rng";
import type { PackIndex } from "./pack";
import { statEntries, statPacks, type StatEntry } from "./knowledge";

export const SHOWDOWN_HAND = 5;
export const SHOWDOWN_WINS = 3;

export interface ShowdownCard {
  p: number;
  season: number;
  team: string;
}

export type ShowdownAction =
  | { by: number; t: "call"; card: number; stat: string }
  | { by: number; t: "answer"; card: number };

export interface ShowdownRound {
  caller: number;
  stat: string;
  /** Hand index played by each seat. */
  cards: [number, number];
  /** Each seat's number in the stat (null = that player-season doesn't qualify). */
  values: [number | null, number | null];
  /** Seat that took the round, or null for a tie. */
  winner: number | null;
}

export interface ShowdownState {
  hands: [ShowdownCard[], ShowdownCard[]];
  used: [number[], number[]];
  wins: [number, number];
  rounds: ShowdownRound[];
  /** A call waiting for its answer. */
  pending: { by: number; card: number; stat: string } | null;
  /** Whose move it is; null when the match is over. */
  turn: number | null;
  /** Stats already called (each can be called once a match). */
  called: string[];
  done: boolean;
  winner: number | null;
}

export class ShowdownError extends Error {}

const valueCache = new WeakMap<PackIndex, Map<string, Map<string, number>>>();

function valuesFor(index: PackIndex, stat: string): Map<string, number> {
  let byStat = valueCache.get(index);
  if (!byStat) { byStat = new Map(); valueCache.set(index, byStat); }
  let m = byStat.get(stat);
  if (!m) {
    m = new Map();
    for (const e of statEntries(index, stat)) m.set(`${e.p}:${e.season}`, e.value);
    byStat.set(stat, m);
  }
  return m;
}

/** A card's number in a stat, or null when that player-season doesn't qualify for it. */
export function cardValue(index: PackIndex, card: ShowdownCard, stat: string): number | null {
  const v = valuesFor(index, stat).get(`${card.p}:${card.season}`);
  return v === undefined ? null : v;
}

/** Stats that can be called in this sport. */
export function showdownStats(index: PackIndex): string[] {
  return statPacks(index.pack.sport).map((s) => s.key);
}

function strong(index: PackIndex, stat: string): StatEntry[] {
  const all = statEntries(index, stat);
  return all.slice(0, Math.max(40, Math.round(all.length * 0.25)));
}

/**
 * Deal both hands. Five stat categories are drawn; for each, both players get a
 * different standout season in it, so the hands are built from the same mix.
 * No player appears twice across the two hands.
 */
export function dealShowdown(index: PackIndex, seed: number): [ShowdownCard[], ShowdownCard[]] {
  const stats = showdownStats(index).filter((s) => strong(index, s).length >= 12);
  if (!stats.length) throw new ShowdownError("This sport doesn't have the stats for a showdown yet.");
  const rng = makeRng(mixSeed(seed, "showdown-deal"));
  const order = [...stats];
  for (let i = order.length - 1; i > 0; i--) { const j = rng.int(i + 1); [order[i], order[j]] = [order[j]!, order[i]!]; }
  const hands: [ShowdownCard[], ShowdownCard[]] = [[], []];
  const taken = new Set<number>();
  for (let c = 0; c < SHOWDOWN_HAND; c++) {
    const pool = strong(index, order[c % order.length]!);
    for (const seat of [0, 1] as const) {
      let pick: StatEntry | undefined;
      for (let t = 0; t < 80 && !pick; t++) {
        const e = pool[rng.int(pool.length)];
        if (e && !taken.has(e.p)) pick = e;
      }
      pick ??= pool.find((e) => !taken.has(e.p)) ?? pool[0]!;
      taken.add(pick.p);
      hands[seat].push({ p: pick.p, season: pick.season, team: pick.team });
    }
  }
  // Shuffle each hand so card order doesn't give away which stat it was dealt for.
  for (const seat of [0, 1] as const) {
    const h = hands[seat];
    const r = makeRng(mixSeed(seed, `showdown-hand-${seat}`));
    for (let i = h.length - 1; i > 0; i--) { const j = r.int(i + 1); [h[i], h[j]] = [h[j]!, h[i]!]; }
  }
  return hands;
}

/** Who calls round n (0-based): seats alternate, seat 0 first. */
export const callerOf = (round: number) => round % 2;

export function replayShowdown(index: PackIndex, seed: number, actions: readonly ShowdownAction[]): ShowdownState {
  const hands = dealShowdown(index, seed);
  const stats = showdownStats(index);
  const state: ShowdownState = { hands, used: [[], []], wins: [0, 0], rounds: [], pending: null, turn: 0, called: [], done: false, winner: null };
  for (const a of actions) {
    if (state.done) throw new ShowdownError("The match is over.");
    if (a.by !== state.turn) throw new ShowdownError("Not your turn.");
    if (a.by !== 0 && a.by !== 1) throw new ShowdownError("Unknown player.");
    const hand = hands[a.by]!;
    if (!Number.isInteger(a.card) || a.card < 0 || a.card >= hand.length || state.used[a.by]!.includes(a.card)) throw new ShowdownError("Pick a card you still hold.");
    if (a.t === "call") {
      if (state.pending) throw new ShowdownError("Answer the call first.");
      if (!stats.includes(a.stat)) throw new ShowdownError("Unknown stat.");
      if (state.called.includes(a.stat)) throw new ShowdownError("That stat was already called this match.");
      if (cardValue(index, hand[a.card]!, a.stat) === null) throw new ShowdownError("That card has no number in that stat.");
      state.pending = { by: a.by, card: a.card, stat: a.stat };
      state.turn = a.by === 0 ? 1 : 0;
      continue;
    }
    const call = state.pending;
    if (!call) throw new ShowdownError("Nothing to answer yet.");
    const cards: [number, number] = call.by === 0 ? [call.card, a.card] : [a.card, call.card];
    const values: [number | null, number | null] = [cardValue(index, hands[0][cards[0]]!, call.stat), cardValue(index, hands[1][cards[1]]!, call.stat)];
    const v0 = values[0] ?? -Infinity;
    const v1 = values[1] ?? -Infinity;
    const winner = v0 === v1 ? null : v0 > v1 ? 0 : 1;
    state.rounds.push({ caller: call.by, stat: call.stat, cards, values, winner });
    state.used[0].push(cards[0]);
    state.used[1].push(cards[1]);
    state.called.push(call.stat);
    if (winner !== null) state.wins[winner]!++;
    state.pending = null;
    const over = state.wins[0] >= SHOWDOWN_WINS || state.wins[1] >= SHOWDOWN_WINS || state.rounds.length >= SHOWDOWN_HAND;
    if (over) {
      state.done = true;
      state.turn = null;
      state.winner = state.wins[0] === state.wins[1] ? null : state.wins[0] > state.wins[1] ? 0 : 1;
    } else {
      state.turn = callerOf(state.rounds.length);
    }
  }
  return state;
}

/** Stats a seat can call with a given card right now. */
export function callable(index: PackIndex, state: ShowdownState, seat: number, card: number): string[] {
  const c = state.hands[seat as 0 | 1]?.[card];
  if (!c) return [];
  return showdownStats(index).filter((s) => !state.called.includes(s) && cardValue(index, c, s) !== null);
}

/**
 * A move that always works for the seat on turn (used when someone has been
 * away too long): the caller plays their first card on its best remaining stat,
 * the answerer plays their best card for the stat called.
 */
export function autoMove(index: PackIndex, state: ShowdownState): ShowdownAction | null {
  const seat = state.turn;
  if (seat === null) return null;
  const hand = state.hands[seat as 0 | 1]!;
  const left = hand.map((_, i) => i).filter((i) => !state.used[seat as 0 | 1]!.includes(i));
  if (state.pending) {
    const best = [...left].sort((a, b) => (cardValue(index, hand[b]!, state.pending!.stat) ?? -Infinity) - (cardValue(index, hand[a]!, state.pending!.stat) ?? -Infinity))[0];
    return best === undefined ? null : { by: seat, t: "answer", card: best };
  }
  for (const card of left) {
    const stat = callable(index, state, seat, card)[0];
    if (stat) return { by: seat, t: "call", card, stat };
  }
  return null;
}

export interface ShowdownResult {
  wins: [number, number];
  winner: number | null;
  standings: number[];
  rounds: ShowdownRound[];
}

export function showdownResult(state: ShowdownState): ShowdownResult {
  return { wins: state.wins, winner: state.winner, standings: state.winner === 1 ? [1, 0] : [0, 1], rounds: state.rounds };
}
