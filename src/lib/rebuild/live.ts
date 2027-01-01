/**
 * Rebuild — watching and calling your games. Pure.
 *
 * Three ways to play your game: Sim (instant), Key Moments (the game stops
 * 12–18 times at the snaps that decide it — red zone, third and fourth downs,
 * the last two minutes — and you call the play) and Full Game (you call every
 * offensive snap, and the defense at the start of each drive and on third
 * downs). "Coordinator's pick" hands any snap back.
 *
 * Every call is saved in save.call before the snap runs. The engine is seeded,
 * so the same calls always give the same game: leaving the game screen hands
 * the rest to your coordinators (finishCall replays your calls, then lets them
 * decide), which means a game can't be restarted to try different calls.
 */
import { SHADOW } from "./play/shadow";
import { FOURTHS } from "./fourths";
import { LANE } from "./play/sight";
import { defStyle, type DefStyle, STYLES } from "./play/style";
import { TWO_TRIES } from "./coach-clock";
import { wetOf } from "./play/weather";
import { DRILL } from "./drill";
import { makeRng, mixSeed } from "../games/rng";
import { lineupFrom } from "./depth";
import { gameLineup } from "./game-lineup";
import { applyResult, beginWeek, blocksIn, depthOf, gamesInWeek, isPlayed, isUserGame, rosterOf, type RebuildSave } from "./season";
import { sideCtx } from "./staff";
import { Game, TUNE, type Answer, type DefCall, type GameResult, type OffCall, type PlayLog, type Question, type SimOptions } from "./sim";
import type { ScheduledGame } from "./types";
import { teamOverall } from "./season";

/** "jump" = Jump In: you play every offensive snap yourself (4th downs are yours to decide) and the key defensive downs (isJumpDefense) as one defender. */
/** "jumpoff" = Jump In, offense only (your coordinator runs every defensive snap). "jumpdef" = defense only: you play every defensive snap as one defender and your coordinator runs the offense and makes the fourth-down calls. */
export type CallMode = "moments" | "full" | "jump" | "jumpoff" | "jumpdef";

export const OFF_CALL_LABEL: Record<OffCall, string> = {
  inside: "Inside run",
  outside: "Outside run",
  quick: "Quick pass",
  medium: "Medium pass",
  deep: "Deep shot",
  pa: "Play action",
  screen: "Screen",
  qbrun: "QB keeper",
};

export const OFF_CALL_NOTE: Record<OffCall, string> = {
  inside: "Between the tackles. Good on short yardage, beats a deep zone.",
  outside: "To the edge. Big plays against a blitz, stuffed by a stacked box.",
  quick: "Out in under three seconds. Beats the blitz, few big plays.",
  medium: "10–19 yards downfield. The bread and butter.",
  deep: "Going for it. Burned by a deep zone, great against a stacked box.",
  pa: "Fake the run, throw deep. Kills a defense stacked against the run.",
  screen: "Let the rush come, dump it to the back. Best against a blitz.",
  qbrun: "Your quarterback keeps it. Only as good as his legs; a spy shuts it down.",
};

export const DEF_CALL_LABEL: Record<DefCall, string> = {
  base: "Base",
  blitz: "Blitz",
  deep: "Cover deep",
  run: "Stack the box",
  spy: "Spy the QB",
};

export const DEF_CALL_NOTE: Record<DefCall, string> = {
  base: "Balanced. No big weakness.",
  blitz: "Send extra rushers: more sacks, but screens and quick throws hurt.",
  deep: "Keep everything in front: stops shots, gives up runs and short passes.",
  run: "Eight in the box: stops the run, play action burns it.",
  spy: "A man on the quarterback: takes away scrambles and keepers.",
};

export const FOURTH_LABEL = { go: "Go for it", fg: "Kick the field goal", punt: "Punt" } as const;

/** The most a Key Moments game stops. */
export const MOMENT_MAX = 18;

/** Is this snap a key moment for the user's side? */
export function isMoment(q: Question): boolean {
  const lead = q.score[q.side] - q.score[q.side === 0 ? 1 : 0];
  const close = Math.abs(lead) <= 8;
  const late = q.q >= 4 || (q.q === 2 && q.clock <= 120);
  if (q.kind === "fourth") return q.yl >= 35 || (late && close);
  if (q.kind === "off") {
    if (q.yl >= 80 && (q.down === 1 || q.down === 3)) return true;
    if (q.down === 3 && q.togo >= 3 && (q.q >= 3 || late)) return close || lead < 0;
    if (late && q.q >= 4 && q.clock <= 150 && (close || lead < 0)) return true;
    return false;
  }
  // defense
  if (q.yl >= 80 && (q.down === 1 || q.down === 3)) return true;
  if (q.down === 3 && q.togo >= 3 && q.q >= 4 && close) return true;
  if (q.q >= 4 && q.clock <= 120 && close && q.down <= 2) return true;
  return false;
}

/**
 * Jump In: the defensive downs you play yourself. The ones that decide drives:
 * third downs, the red zone, and the last two minutes of a half in a one-score
 * game. Never fourth down (the offense may be punting or kicking). The rest
 * your coordinator handles and you get a line about it.
 */
export function isJumpDefense(q: Question): boolean {
  if (q.kind !== "def" || q.down >= 4) return false;
  const lead = q.score[q.side] - q.score[q.side === 0 ? 1 : 0];
  return q.down === 3 || q.yl >= 80 || ((q.half ?? 999) <= 120 && Math.abs(lead) <= 8);
}

/** Does the play-caller ask on this snap? */
export function asks(mode: CallMode, q: Question, asked: number, newDrive: boolean, kicks = false, /** He kicks them himself (`save.call.xp`). */ hand = false, /** Every kickoff of his (`save.call.ko`). */ off = false, /** He runs kicks to him back by hand (`save.call.rt`). */ back = false): boolean {
  if (q.kind === "ret") return back && (mode === "jump" || mode === "jumpoff");
  if (off && q.kind === "kick" && (mode === "jump" || mode === "jumpoff")) return true;
  // (An extra point, and a field goal as the half runs out: only where he plays the downs himself.)
  // (One point or two: only a game that has the choice asks at all.)
  if (q.kind === "two") return mode === "jump" || mode === "jumpoff";
  if (q.kind === "xp" || q.kind === "fg") return hand && (mode === "jump" || mode === "jumpoff");
  // Your kickoff, in the fourth quarter or overtime, when you're behind by two scores or less: deep or onside is your call.
  // Only in Jump In games started since Dec 22, 2026 (`kicks`), so a game saved mid-way before that replays as it was played.
  if (q.kind === "kick") return kicks && (mode === "jump" || mode === "jumpoff") && q.q >= 4 && q.score[q.side] < q.score[q.side === 0 ? 1 : 0] && q.score[q.side === 0 ? 1 : 0] - q.score[q.side] <= 16;
  if (mode === "moments") return asked < MOMENT_MAX && isMoment(q);
  if (mode === "jump") return q.kind !== "def" || isJumpDefense(q);
  if (mode === "jumpoff") return q.kind !== "def";
  if (mode === "jumpdef") return q.kind === "def" && q.down < 4;
  if (q.kind === "off" || q.kind === "fourth") return true;
  return newDrive || q.down === 3 || isMoment(q);
}

export interface CallSession {
  game: Game;
  g: ScheduledGame;
  /** Which side the user is (0 home, 1 away). */
  side: 0 | 1;
  mode: CallMode;
}

function setup(save: RebuildSave, g: ScheduledGame): { home: ReturnType<typeof lineupFrom>; away: ReturnType<typeof lineupFrom>; opts: SimOptions } {
  const home = gameLineup(save, g.h);
  const away = gameLineup(save, g.a);
  const c0 = sideCtx(save, g.h);
  const c1 = sideCtx(save, g.a);
  const mine: 0 | 1 = g.h === save.team ? 0 : 1;
  const from = g.drill ? { q: DRILL.q, clock: DRILL.clock, yl: DRILL.yl, off: mine, score: (mine === 0 ? [DRILL.me, DRILL.them] : [DRILL.them, DRILL.me]) as [number, number], timeouts: DRILL.timeouts } : undefined;
  const st = !!save.call?.st && save.call.g === g.id, d = (t: number, l: typeof home) => defStyle(l, save.staff?.[t]?.def, save.staff?.[t]?.book.def);
  return { home, away, opts: { ...(save.call?.fd && save.call.g === g.id ? { fourths: true } : {}), ...(save.call?.rt && save.call.g === g.id ? { returns: mixSeed(save.seed, `${g.id}:returns`) } : {}), ...(from ? { from } : {}), ...(st ? { styles: [d(g.h, home), d(g.a, away)] as [DefStyle, DefStyle] } : {}), keepPlays: true, playoff: !!g.po, neutral: g.po === 4, ctx: c0 && c1 ? [c0, c1] : undefined, ...blocksIn(save, g), ...(save.call?.xp && save.call.g === g.id ? { hand: true } : {}), ...(save.call?.w && save.call.g === g.id ? { wise: true } : {}), ...(save.call?.tm && save.call.g === g.id ? { calls: g.h === save.team ? (0 as const) : (1 as const) } : {}), ...(save.call?.tt && save.call.g === g.id ? { card: true, ...(save.call.mode === "jump" || save.call.mode === "jumpoff" ? { tries: g.h === save.team ? (0 as const) : (1 as const) } : {}) } : {}) } };
}

/** The user's game this week, if it hasn't been played. */
export function userGameNow(save: RebuildSave): ScheduledGame | undefined {
  return gamesInWeek(save, save.week).find((g) => isUserGame(save, g) && !isPlayed(g));
}

/**
 * Start (or resume) calling the user's game. Replays calls already made, then
 * stops at the next question. `mode` is fixed once the game starts.
 */
export function startCall(save: RebuildSave, mode: CallMode, /** He kicks extra points himself, in a game that begins now. */ hand = false, /** The coaches know the clock, in a game that begins now (coach-clock.ts). */ wise = false, /** And kicks off. */ off = false, /** And runs kicks back. */ back = false): CallSession | null {
  const g = userGameNow(save);
  if (!g) return null;
  beginWeek(save);
  // (The two-minute drill: his offense, the clock his to stop. drill.ts.)
  if (g.drill) [mode, wise] = ["jumpoff", true];
  const wet = wetOf(save.teams[g.h]?.nick ?? "", save.teams[g.a]?.nick ?? "");
  if (!save.call || save.call.g !== g.id) save.call = { g: g.id, answers: [], mode, k: 1, ...(hand ? { xp: 1 as const } : {}), ...(wise && TWO_TRIES.on ? { tt: 1 as const } : {}), ...(wise && STYLES.on ? { st: 1 as const } : {}), ...(wise && LANE.honest ? { ln: 1 as const } : {}), ...(wise && FOURTHS.on ? { fd: 1 as const } : {}), ...(wise && SHADOW.on ? { sh: 1 as const } : {}), ...(wise ? { w: 1 as const, ...(mode === "jump" || mode === "jumpoff" ? { tm: 1 as const, ...(wet ? { wet } : {}) } : {}) } : {}), ...(off ? { ko: 1 as const } : {}), ...(back && (mode === "jump" || mode === "jumpoff") ? { rt: 1 as const } : {}) };
  const kicks = !!save.call.k;
  const m = (save.call.mode ?? mode) as CallMode;
  const side: 0 | 1 = g.h === save.team ? 0 : 1;
  const { home, away, opts } = setup(save, g);
  let asked = 0;
  let lastOff: 0 | 1 | null = null;
  const answers = save.call.answers;
  const game = new Game(home, away, makeRng(mixSeed(save.seed, g.id)), {
    ...opts,
    ask: (q) => {
      if (q.side !== side) return null;
      const newDrive = q.kind === "def" && lastOff !== q.off;
      if (q.kind !== "fourth" && q.kind !== "kick" && q.kind !== "ret") lastOff = q.off;
      if (!asks(m, q, asked, newDrive, kicks, !!save.call?.xp, !!save.call?.ko, !!save.call?.rt)) return null;
      const i = asked++;
      if (i < answers.length) return heard(game, answers[i]);
      // Pause; the screen answers through answerCall (this question stays counted).
      return undefined;
    },
  });
  game.advance();
  // (The app was closed with a down in the air: that down is the coordinators', not his to run again.)
  if (game.waiting && save.call.snapped === answers.length) {
    delete save.call.snapped;
    if (save.call.tp) game.callTimeout();
    answers.push(save.call.tp ? TIME : null);
    delete save.call.tp;
    game.answer(null);
    game.advance();
  } else if (game.waiting && save.call.tp) game.callTimeout();
  return { game, g, side, mode: m };
}

/** In the answers: he called a timeout before this one. */
const TIME = "T:";
const heard = (game: Game, a: string | null | undefined): Answer | null => {
  if (!a?.startsWith(TIME)) return a ?? null;
  game.callTimeout();
  return a.slice(TIME.length) || null;
};
/** The person's own timeout, before the snap. */
export function timeoutCall(save: RebuildSave, s: CallSession): boolean {
  if (!save.call?.tm || save.call.tp || s.game.off !== s.side || !s.game.waiting || !s.game.callTimeout()) return false;
  save.call.tp = 1;
  return true;
}
/** Can he call a timeout or spike it now? `left`: his timeouts, null when the clock stands. */
export function twoMinute(save: RebuildSave, s: CallSession): { left: number | null; spike: boolean } {
  const g = s.game, on = !!save.call?.tm && g.off === s.side && g.waiting?.kind === "off" && g.running;
  return { left: on ? g.timeouts[s.side] : null, spike: on && g.down < 4 };
}

/** Record the user's call (saved first, then the snap runs). Returns true when the game is over. */
export function answerCall(save: RebuildSave, s: CallSession, a: Answer | null): boolean {
  if (!save.call || !s.game.waiting) return s.game.over;
  save.call.answers.push(save.call.tp ? TIME + (a ?? "") : a);
  delete save.call.tp;
  s.game.answer(a);
  // The ask callback counts the answer when the snap is asked again.
  return s.game.advance();
}

/** Apply a finished called game to the save. */
export function completeCall(save: RebuildSave, s: CallSession): GameResult {
  const { home, away } = setup(save, s.g);
  const res = s.game.result();
  applyResult(save, s.g, res, home, away);
  delete save.call;
  return res;
}

/** A called game that was opened and nothing more: no call made, and the field still where the kickoff found it. */
export function untouchedCall(save: RebuildSave): boolean {
  const c = save.call;
  const g = c && save.schedule.find((x) => x.id === c.g);
  if (!c || !g || isPlayed(g) || c.answers.length || c.snapped !== undefined) return false;
  const side: 0 | 1 = g.h === save.team ? 0 : 1;
  const { home, away, opts } = setup(save, g);
  const mode = (c.mode ?? "moments") as CallMode;
  let lastOff: 0 | 1 | null = null;
  const game = new Game(home, away, makeRng(mixSeed(save.seed, g.id)), {
    ...opts,
    ask: (q) => {
      if (q.side !== side) return null;
      const newDrive = q.kind === "def" && lastOff !== q.off;
      if (q.kind !== "fourth" && q.kind !== "kick" && q.kind !== "ret") lastOff = q.off;
      return asks(mode, q, 0, newDrive, !!c.k, !!c.xp, !!c.ko, !!c.rt) ? undefined : null;
    },
  });
  game.advance();
  return !!game.waiting && game.plays.every((p) => p.k === "ko") && !game.score[0] && !game.score[1];
}

/** Leaving mid-game (or a stale call when the save loads): replay the calls made, coordinators call the rest. */
export function finishCall(save: RebuildSave): GameResult | null {
  const c = save.call;
  if (!c) return null;
  const g = save.schedule.find((x) => x.id === c.g);
  if (!g || isPlayed(g)) {
    delete save.call;
    return null;
  }
  const side: 0 | 1 = g.h === save.team ? 0 : 1;
  const { home, away, opts } = setup(save, g);
  let asked = 0;
  let lastOff: 0 | 1 | null = null;
  const mode = (c.mode ?? "moments") as CallMode;
  const game = new Game(home, away, makeRng(mixSeed(save.seed, g.id)), {
    ...opts,
    ask: (q) => {
      if (q.side !== side) return null;
      const newDrive = q.kind === "def" && lastOff !== q.off;
      if (q.kind !== "fourth" && q.kind !== "kick" && q.kind !== "ret") lastOff = q.off;
      if (!asks(mode, q, asked, newDrive, !!c.k, !!c.xp, !!c.ko, !!c.rt)) return null;
      const i = asked++;
      return i < c.answers.length ? heard(game, c.answers[i]) : null;
    },
  });
  const res = game.run();
  applyResult(save, g, res, home, away);
  delete save.call;
  return res;
}

// ---------------------------------------------------------------- watching

/** Score after each play (play logs only carry the score on scoring plays). */
export function scoresAlong(plays: PlayLog[]): [number, number][] {
  let cur: [number, number] = [0, 0];
  return plays.map((p) => {
    if (p.s) cur = [p.s[0], p.s[1]];
    else if (p.td) {
      // The extra point/two-point try right after carries the full score.
      const d: [number, number] = [...cur];
      d[p.o] += 6;
      return d;
    }
    return [...cur] as [number, number];
  });
}

const phi = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));
function erf(x: number) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

/** Seconds left in regulation (overtime counts as its own 10-minute period). */
export const secondsLeft = (q: number, t: number) => (q <= 4 ? (4 - q) * 900 + t : t);

/**
 * Home team's chance to win: score margin, ball and field position, and the
 * pregame edge (`edge` = expected home margin), with the uncertainty
 * shrinking as the clock runs out.
 */
export function winProb(margin: number, q: number, t: number, off: 0 | 1, yl: number, edge: number): number {
  const left = q <= 4 ? secondsLeft(q, t) : t;
  const frac = Math.max(0, left / 3600);
  const ep = (yl - 30) * 0.055 + 0.5; // expected points of the possession
  const m = margin + (off === 0 ? ep : -ep) + edge * frac;
  if (left <= 0) return margin > 0 ? 1 : margin < 0 ? 0 : 0.5;
  const sd = 13.5 * Math.sqrt(frac) + 0.6;
  return Math.max(0.005, Math.min(0.995, phi(m / sd)));
}

/** Expected home margin before kickoff, from team overalls and home field. */
export function pregameEdge(save: RebuildSave, g: ScheduledGame): number {
  const h = teamOverall(save, g.h).ovr;
  const a = teamOverall(save, g.a).ovr;
  // (The new overalls' team numbers are spread 1.27 times as wide; a point of them is worth that much less.)
  return (h - a) * (save.ratings === 2 ? 0.9 / 1.27 : 0.9) + (g.po === 4 ? 0 : TUNE.homeEdge);
}

/** Win probability after every play. */
export function wpSeries(plays: PlayLog[], edge: number): number[] {
  const sc = scoresAlong(plays);
  return plays.map((p, i) => {
    const s = sc[i] as [number, number];
    return winProb(s[0] - s[1], p.q, p.t, p.o, p.yl, edge);
  });
}

export interface Drive {
  o: 0 | 1;
  from: number;
  to: number;
  /** Starting yard line (own goal = 0). */
  start: number;
  plays: number;
  yards: number;
  result: string;
  q: number;
}

/** Group plays into drives for the drive chart. */
export function drives(plays: PlayLog[]): Drive[] {
  const out: Drive[] = [];
  let cur: Drive | null = null;
  plays.forEach((p, i) => {
    if (p.k === "ko" || p.k === "end" || p.k === "xp" || p.k === "xpx" || p.k === "two" || p.k === "twox") {
      if (cur && p.k !== "ko") cur.to = i;
      return;
    }
    if (!cur || cur.o !== p.o) {
      cur = { o: p.o, from: i, to: i, start: p.yl - (p.y ?? 0), plays: 0, yards: 0, result: "", q: p.q };
      out.push(cur);
    }
    cur.to = i;
    if (p.k !== "punt" && p.k !== "fg" && p.k !== "fgx" && p.k !== "pen") cur.plays++;
    if (p.k !== "punt" && p.k !== "fg" && p.k !== "fgx") cur.yards += p.y ?? 0;
    cur.result = p.td ? "Touchdown" : p.k === "fg" ? "Field goal" : p.k === "fgx" ? "Missed FG" : p.k === "punt" ? "Punt" : p.k === "int" ? "Interception" : p.k === "fum" ? "Fumble" : p.k === "turnover" ? "Downs" : p.k === "safety" ? "Safety" : p.k === "kneel" ? "End of half" : cur.result || "";
  });
  return out.map((d) => ({ ...d, result: d.result || "End of half" }));
}

/** Watch speeds (milliseconds between plays). */
export const SPEEDS = [
  { k: "slow", label: "1×", ms: 1600 },
  { k: "fast", label: "2×", ms: 700 },
  { k: "faster", label: "4×", ms: 250 },
] as const;
