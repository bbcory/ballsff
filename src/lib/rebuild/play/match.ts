/**
 * Jump In online — the rules of a head-to-head match, pure and seeded.
 *
 * No clock: each side gets the same number of drives, taking turns. A drive
 * starts on your own 25 (or where the ball was turned over) and ends on a
 * score, a punt, a missed kick, a turnover or downs. Tied after that, each
 * side gets one more drive from the other 35 until someone is ahead (three
 * extra rounds at most, then it's a draw).
 *
 * The match never touches a Rebuild save. Both phones can run these
 * functions on the same inputs and get the same state.
 */
import { makeRng, mixSeed } from "../../games/rng";
import type { PlayResult } from "./sim";

export const MATCH_DRIVES = 3;
export const MATCH_OT_ROUNDS = 3;

export interface MatchState {
  seed: number;
  /** Points by seat. */
  score: [number, number];
  /** Which seat has the ball. */
  poss: 0 | 1;
  /** Yard line from the offense's own goal. */
  yl: number;
  down: number;
  togo: number;
  /** Drives started so far (both sides). */
  drive: number;
  /** Downs played so far (seeds the next one). */
  snap: number;
  /** Regulation drives per side. */
  drives: number;
  over: boolean;
  /** The last few things that happened, newest last. */
  log: string[];
  /** The last two plays each seat called (they can't be dealt again). */
  recent: [string[], string[]];
}

export type FourthChoice = "go" | "punt" | "fg";

const other = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);

export function newMatch(seed: number, drives = MATCH_DRIVES): MatchState {
  return { seed, score: [0, 0], poss: (seed & 1) as 0 | 1, yl: 25, down: 1, togo: 10, drive: 0, snap: 0, drives, over: false, log: [], recent: [[], []] };
}

/** Overtime round (0 in regulation). */
export const otRound = (m: MatchState) => (m.drive < m.drives * 2 ? 0 : Math.floor((m.drive - m.drives * 2) / 2) + 1);
/** "Drive 2 of 3" or "Overtime". */
export const driveLabel = (m: MatchState) => (otRound(m) ? (otRound(m) > 1 ? `Overtime ${otRound(m)}` : "Overtime") : `Drive ${Math.floor(m.drive / 2) + 1} of ${m.drives}`);

/** The drive is over: the other side gets the ball at `yl` (their own yard line), or the match ends. */
function nextDrive(m: MatchState, yl: number | null) {
  m.drive++;
  const reg = m.drives * 2;
  const pairDone = m.drive % 2 === 0;
  if (m.drive >= reg && pairDone) {
    if (m.score[0] !== m.score[1] || m.drive >= reg + MATCH_OT_ROUNDS * 2) {
      m.over = true;
      return;
    }
  }
  // In overtime the trailing side's drive is pointless once it can't matter: handled by the pair rule above.
  m.poss = other(m.poss);
  m.yl = m.drive >= reg ? 65 : yl == null ? 25 : Math.max(1, Math.min(99, Math.round(yl)));
  m.down = 1;
  m.togo = Math.min(10, 100 - m.yl);
}

const say = (m: MatchState, text: string) => {
  m.log.push(text);
  if (m.log.length > 6) m.log.shift();
};

/** Book one played down. `playId` is what the offense called (for the can't-repeat rule). */
export function applyDown(m: MatchState, r: PlayResult, playId?: string): MatchState {
  if (m.over) return m;
  const o = m.poss;
  const d = other(o);
  m.snap++;
  if (playId) m.recent[o] = [playId, ...m.recent[o]].slice(0, 2);
  if (r.kind === "int") {
    const spot = Math.max(1, Math.min(99, m.yl + Math.max(0, r.air)));
    if (r.defTd || 100 - spot + (r.ret ?? 0) >= 100) {
      m.score[d] += 7;
      say(m, "Pick six");
      nextDrive(m, null);
    } else {
      say(m, `Intercepted${r.ret ? `, ${r.ret} back` : ""}`);
      nextDrive(m, 100 - spot + (r.ret ?? 0));
    }
    return m;
  }
  if (r.kind === "fum") {
    const spot = Math.max(1, Math.min(99, m.yl + r.yards));
    say(m, "Fumble lost");
    nextDrive(m, 100 - spot);
    return m;
  }
  const yards = r.kind === "pass" || r.kind === "run" || r.kind === "sack" ? r.yards : 0;
  if (r.td || m.yl + yards >= 100) {
    m.score[o] += 7;
    say(m, "Touchdown");
    nextDrive(m, null);
    return m;
  }
  if (m.yl + yards <= 0) {
    m.score[d] += 2;
    say(m, "Safety");
    nextDrive(m, null);
    return m;
  }
  m.yl += yards;
  if (yards >= m.togo) {
    m.down = 1;
    m.togo = Math.min(10, 100 - m.yl);
    say(m, r.kind === "run" || r.kind === "pass" ? `${yards} yards, first down` : "First down");
  } else {
    m.togo -= yards;
    say(m, r.kind === "inc" || r.kind === "away" ? "Incomplete" : r.kind === "sack" ? `Sack, ${yards}` : `${yards >= 0 ? "+" : ""}${yards}`);
    if (m.down >= 4) {
      say(m, "Stopped on downs");
      nextDrive(m, 100 - m.yl);
    } else m.down++;
  }
  return m;
}

/** A field goal from here: how long, and the chance it's good (the same kicker for everyone). */
export function fieldGoal(yl: number): { dist: number; p: number } {
  const dist = 100 - yl + 17;
  return { dist, p: Math.max(0.03, Math.min(0.99, 0.99 - Math.max(0, dist - 30) * 0.012 - Math.max(0, dist - 50) * 0.03)) };
}

/** Fourth down without snapping it: punt or kick. ("go" is just the next snap.) */
export function applyFourth(m: MatchState, choice: Exclude<FourthChoice, "go">): MatchState {
  if (m.over || m.down !== 4) return m;
  const rng = makeRng(mixSeed(m.seed, `fourth:${m.snap}:${m.drive}`));
  m.snap++;
  if (choice === "punt") {
    const net = Math.round(38 + rng.normal() * 5);
    const land = m.yl + net;
    say(m, land >= 100 ? "Punt, touchback" : `Punt, ${net} yards`);
    nextDrive(m, land >= 100 ? 20 : 100 - land);
    return m;
  }
  const { dist, p } = fieldGoal(m.yl);
  if (rng.next() < p) {
    m.score[m.poss] += 3;
    say(m, `${dist}-yard field goal is good`);
    nextDrive(m, null);
  } else {
    say(m, `${dist}-yard field goal is no good`);
    nextDrive(m, Math.max(20, 100 - m.yl));
  }
  return m;
}

/** 1 = seat 0 won, 0 = seat 1 won, 0.5 = draw. */
export const matchOutcome = (m: MatchState): number => (m.score[0] > m.score[1] ? 1 : m.score[0] < m.score[1] ? 0 : 0.5);

/** Ladder points after a match (Elo, K = 32). `a` is seat 0's rating. */
export function ladderAfter(a: number, b: number, outcome: number): [number, number] {
  const ea = 1 / (1 + 10 ** ((b - a) / 400));
  const da = Math.round(32 * (outcome - ea));
  return [Math.max(100, a + da), Math.max(100, b - da)];
}

/** The seed for one down of a match (same on both phones). */
export const downSeed = (m: MatchState, extra = "") => mixSeed(m.seed, `down:${m.snap}:${m.drive}:${extra}`);
