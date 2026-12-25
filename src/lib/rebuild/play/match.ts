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
import { autoKick, fgGood, puntNet, type KickInput } from "./kick";
import { bookHeat, startOf, type ArcadeStart, type Heat } from "./arcade";
import type { PlayResult } from "./sim";

export const MATCH_DRIVES = 3;
export const MATCH_OT_ROUNDS = 3;

/**
 * What the two players agreed to play. Ranked games always use the defaults; a game you invite a friend to can
 * change any of it. `clean()` is the only way in, so a made-up value from another phone can't break a match.
 */
export interface MatchRules {
  /** Drives per side in regulation (1–6). */
  drives: number;
  /** Seconds to pick a play or a coverage (10–45). */
  pick: number;
  /** Where a fresh drive starts: your own 25, midfield, or already in the red zone. */
  start: "own25" | "midfield" | "redzone";
  /** Fourth down: normal, or no kicking at all (always go for it). */
  fourth: "normal" | "go";
  /** Who the game leans toward. */
  style: "normal" | "shootout" | "defense";
  /** Everyone runs faster. */
  turbo: boolean;
  /** Tied after regulation: overtime drives, or call it a draw. */
  overtime: boolean;
  /** The arcade way to play (arcade.ts), the same on both phones. Only there when it's on: ranked games are played without it. */
  arcade?: true;
}
export const DEFAULT_RULES: MatchRules = { drives: MATCH_DRIVES, pick: 20, start: "own25", fourth: "normal", style: "normal", turbo: false, overtime: true };
export function cleanRules(r: unknown): MatchRules {
  const x = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const pickOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
  return {
    drives: n(x["drives"], 1, 6, DEFAULT_RULES.drives),
    pick: n(x["pick"], 10, 45, DEFAULT_RULES.pick),
    start: pickOf(x["start"], ["own25", "midfield", "redzone"] as const, "own25"),
    fourth: pickOf(x["fourth"], ["normal", "go"] as const, "normal"),
    style: pickOf(x["style"], ["normal", "shootout", "defense"] as const, "normal"),
    turbo: x["turbo"] === true,
    overtime: x["overtime"] !== false,
    ...(x["arcade"] === true ? { arcade: true as const } : {}),
  };
}
/** The yard line a fresh drive starts on. */
export const startYl = (r: MatchRules) => (r.start === "midfield" ? 50 : r.start === "redzone" ? 80 : 25);
/** How a style leans each down (added to the down's `ease`): + helps the offense. */
export const styleEase = (r: MatchRules) => (r.style === "shootout" ? 0.9 : r.style === "defense" ? -0.7 : 0);
/** One line describing anything that isn't standard ("" for a standard game). */
export function rulesLine(r: MatchRules): string {
  const out: string[] = [];
  if (r.drives !== DEFAULT_RULES.drives) out.push(`${r.drives} ${r.drives === 1 ? "drive" : "drives"} each`);
  if (r.start !== "own25") out.push(r.start === "midfield" ? "start at midfield" : "start in the red zone");
  if (r.fourth === "go") out.push("no kicking");
  if (r.style !== "normal") out.push(r.style === "shootout" ? "shootout" : "defense wins");
  if (r.turbo) out.push("turbo speed");
  if (r.arcade) out.push("arcade");
  if (!r.overtime) out.push("no overtime");
  if (r.pick !== DEFAULT_RULES.pick) out.push(`${r.pick}s to pick`);
  return out.join(" · ");
}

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
  /** The last ten plays each seat called, newest first: what the other side's defense has seen (ai.ts keyOn). */
  recent: [string[], string[]];
  /** The settings this match is played under (older saved matches have none: defaults). */
  rules?: MatchRules;
  /** Arcade: how full each seat's meter is. */
  heat?: Heat;
  /** Arcade: this seat has just scored a touchdown (6) and has its try: kick it for 1, or one down from the 5 for 2. */
  tryFor?: true;
}

const rulesOf = (m: MatchState): MatchRules => m.rules ?? { ...DEFAULT_RULES, drives: m.drives };

export type FourthChoice = "go" | "punt" | "fg";

const other = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);

export function newMatch(seed: number, drivesOrRules: number | MatchRules = MATCH_DRIVES): MatchState {
  const rules = typeof drivesOrRules === "number" ? { ...DEFAULT_RULES, drives: drivesOrRules } : cleanRules(drivesOrRules);
  const yl = startYl(rules);
  return { seed, score: [0, 0], poss: (seed & 1) as 0 | 1, yl, down: 1, togo: Math.min(10, 100 - yl), drive: 0, snap: 0, drives: rules.drives, over: false, log: [], recent: [[], []], rules, ...(rules.arcade ? { heat: [0, 0] as Heat } : {}) };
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
    if (m.score[0] !== m.score[1] || !rulesOf(m).overtime || m.drive >= reg + MATCH_OT_ROUNDS * 2) {
      m.over = true;
      return;
    }
  }
  // In overtime the trailing side's drive is pointless once it can't matter: handled by the pair rule above.
  m.poss = other(m.poss);
  m.yl = m.drive >= reg ? Math.max(65, startYl(rulesOf(m))) : yl == null ? startYl(rulesOf(m)) : Math.max(1, Math.min(99, Math.round(yl)));
  m.down = 1;
  m.togo = Math.min(10, 100 - m.yl);
}
/** What an arcade down of this match starts with: both meters as they stand. */
export function arcadeOf(m: MatchState): ArcadeStart {
  return startOf(m.heat ?? [0, 0], m.poss, null, m.down, m.yl);
}

/** This is the drive that can end the match: the second of a pair, with regulation used up. */
const lastDrive = (m: MatchState) => m.drive + 1 >= m.drives * 2 && m.drive % 2 === 1;

const say = (m: MatchState, text: string) => {
  m.log.push(text);
  if (m.log.length > 6) m.log.shift();
};

/** Book one played down. `playId` is what the offense called (what the defense remembers). */
export function applyDown(m: MatchState, r: PlayResult, playId?: string): MatchState {
  if (m.over) return m;
  const o = m.poss;
  const d = other(o);
  if (m.tryFor) return applyTwo(m, r, playId);
  m.snap++;
  if (m.heat) m.heat = bookHeat(o, r.heat, m.heat);
  if (playId) m.recent[o] = [playId, ...m.recent[o]].slice(0, 10);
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
    say(m, "Touchdown");
    if (m.heat) {
      m.score[o] += 6;
      // The last drive, and that wins it: there's nothing left to try for.
      if (lastDrive(m) && m.score[o] > m.score[d]) return nextDrive(m, null), m;
      [m.tryFor, m.yl, m.down, m.togo] = [true, TRY_AT, 1, 100 - TRY_AT];
      return m;
    }
    m.score[o] += 7;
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

/** Where a two-point try is snapped from. Measured: from here it's good about half the time, so neither choice is a gift. */
export const TRY_AT = 95;
/** What a try adds to its down: the defense is dug in, as if it had seen the play once (more for one it has seen more). */
export const tryOptions = (m: MatchState): { dug?: number } => (m.tryFor ? { dug: 1 } : {});
/** Arcade: the kick after a touchdown. One point, and it doesn't miss. */
export function applyTryKick(m: MatchState): MatchState {
  if (m.over || !m.tryFor) return m;
  m.snap++;
  m.score[m.poss] += 1;
  say(m, "Kick is good");
  delete m.tryFor;
  nextDrive(m, null);
  return m;
}
/** Arcade: the one down for two points. A defender who takes it all the way gets the two instead. */
function applyTwo(m: MatchState, r: PlayResult, playId?: string): MatchState {
  const o = m.poss;
  m.snap++;
  if (m.heat) m.heat = bookHeat(o, r.heat, m.heat);
  if (playId) m.recent[o] = [playId, ...m.recent[o]].slice(0, 10);
  const yards = r.kind === "pass" || r.kind === "run" || r.kind === "sack" ? r.yards : 0;
  if (r.defTd) (m.score[other(o)] += 2, say(m, "Taken back the other way for two"));
  else if (r.kind !== "int" && r.kind !== "fum" && (r.td || m.yl + yards >= 100)) (m.score[o] += 2, say(m, "Two points"));
  else say(m, "No good");
  delete m.tryFor;
  nextDrive(m, null);
  return m;
}

/** A field goal from here: how long, and the chance it's good (the same kicker for everyone). */
export function fieldGoal(yl: number): { dist: number; p: number } {
  const dist = 100 - yl + 17;
  return { dist, p: Math.max(0.03, Math.min(0.99, 0.99 - Math.max(0, dist - 30) * 0.012 - Math.max(0, dist - 50) * 0.03)) };
}

/** Every online kicker is the same solid leg, so a kick is about the meter and not which team you picked. */
export const MATCH_KICKER = { kpw: 86, kac: 86 };

/**
 * Fourth down without snapping it: punt or kick. `kick` is the meter the kicking player stopped (power, aim);
 * what it does is plain arithmetic (play/kick.ts), so the host works it out from the other phone's two numbers
 * and never takes its word for the result. With no meter (time ran out) the kick is a decent seeded one.
 */
export function applyFourth(m: MatchState, choice: Exclude<FourthChoice, "go">, kick?: KickInput): MatchState {
  if (m.over || m.down !== 4) return m;
  const rng = makeRng(mixSeed(m.seed, `fourth:${m.snap}:${m.drive}`));
  const k: KickInput = kick && Number.isFinite(kick.power) && Number.isFinite(kick.aim) ? { power: Math.max(0, Math.min(1, kick.power)), aim: Math.max(-1, Math.min(1, kick.aim)) } : autoKick(rng.next(), rng.next());
  m.snap++;
  if (choice === "punt") {
    const net = puntNet(MATCH_KICKER.kpw, k);
    const land = m.yl + net;
    say(m, land >= 100 ? "Punt, touchback" : `Punt, ${net} yards`);
    nextDrive(m, land >= 100 ? 20 : 100 - land);
    return m;
  }
  const { dist } = fieldGoal(m.yl);
  const res = fgGood(dist, MATCH_KICKER.kpw, MATCH_KICKER.kac, k);
  if (res.good) {
    m.score[m.poss] += 3;
    say(m, `${dist}-yard field goal is good`);
    nextDrive(m, null);
  } else {
    say(m, `${dist}-yard field goal is no good (${res.why})`);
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
