/**
 * Rebuild — the play-by-play game engine. Pure and seeded: the same two
 * lineups and the same seed always produce the same game.
 *
 * Every game is simulated one snap at a time, even an instant sim, so the
 * score, the box score and the play list always agree. Each snap is decided by
 * the specific players involved: the pass rush against the line, the receiver
 * against the man covering him, the back against the run defense. Numbers are
 * tuned so league-wide results land on real NFL averages (see realism.ts).
 */
import { fourthCall, SHORT_THROWN } from "./fourths";
import type { DefStyle } from "./play/style";
import { goesForTwo, kicksNow, spikesAfter, takesTimeout, TWO_GOOD } from "./coach-clock";
import { blockedBy, KICK_BLOCKS, PUNT_ALL_THE_WAY } from "./kick-block";
import { makeRng, mixSeed, type Rng } from "../games/rng";
import type { Lineup } from "./depth";
import { spotlightLift, spotlightMoment } from "./spotlight";
import type { AttrKey, Player, StatLine } from "./types";

// ---------------------------------------------------------------- shapes

export type PlayKind =
  | "run"
  | "pass"
  | "inc"
  | "sack"
  | "int"
  | "fum"
  | "scr"
  | "fg"
  | "fgx"
  | "punt"
  | "ko"
  | "xp"
  | "xpx"
  | "two"
  | "twox"
  | "pen"
  | "kneel"
  | "safety"
  | "end"
  | "turnover";

export interface PlayLog {
  /** Quarter (5+ = overtime) and seconds left in it when the snap happened. */
  q: number;
  t: number;
  /** Offense: 0 home, 1 away. */
  o: 0 | 1;
  /** Down and distance (0 for kicks), yard line from the offense's own goal (0–100). */
  dn: number;
  tg: number;
  yl: number;
  k: PlayKind;
  y: number;
  txt: string;
  /** Score after the play [home, away]; set on scoring plays only. */
  s?: [number, number];
  /** Touchdown on this play. */
  td?: boolean;
  /** A kick that was blocked: the place in the line of the one who got it (kick-block.ts). */
  blk?: string;
  /** For the field view: formation, air yards, lane (−1 left … 1 right), the play called, the defense's call, the ball carrier/target id. */
  f?: Formation;
  a?: number;
  ln?: number;
  pid?: string;
  dc?: string;
  w?: string;
}

export interface TeamBox {
  pts: number;
  q: number[];
  fd: number;
  yds: number;
  py: number;
  ry: number;
  plays: number;
  to: number;
  pen: number;
  peny: number;
  top: number;
  d3c: number;
  d3a: number;
  sacks: number;
}

export interface GameResult {
  hs: number;
  as: number;
  ot: boolean;
  team: [TeamBox, TeamBox];
  /** Stat lines for every player who recorded something, by player id. */
  players: Record<string, StatLine>;
  /** Player id → side (0 home, 1 away), for box-score grouping. */
  side: Record<string, 0 | 1>;
  plays?: PlayLog[];
}

/** What a team brings besides its players: playbook, scheme fit, coaching. All centered so an average team adds nothing. */
export interface SideCtx {
  /** Offensive playbook grades (schemes.ts O order) and defensive (D order), 1–99, 75 = average. */
  off: number[];
  def: number[];
  /** Scheme fit by player id (−2…+3). */
  fit: Record<string, number>;
  /** Coordinator boosts to the offense and defense (rating points). */
  unitOff: number;
  unitDef: number;
  /** Head coach 4th-down aggressiveness, −1 (cautious) … +1 (aggressive). */
  aggr: number;
  /** Penalty rate multiplier (discipline). */
  pen: number;
  /** Defensive coordinator's grade (reads tendencies and doubles hot receivers) and how much he plays man (0–1). */
  iq?: number;
  man?: number;
  /** The team's game plan (the user's team only; AI teams play their coordinators' defaults). */
  plan?: PlanCtx | undefined;
}

/** A game plan the coordinators follow all game, sims included. */
export interface PlanCtx {
  /** Featured players (up to 3, first = the focus). */
  feature: string[];
  /** Share of running back carries for RB1 (0.5–0.9). */
  rb1: number;
  /** Designed QB runs: −1 fewer … +1 more. */
  qbRun: number;
  /** −1 run-heavy … +1 pass-heavy. */
  balance: number;
  /** Deep shots: −1 fewer … +1 more. */
  deep: number;
  /** 4th-down nerve override (−1 … +1), null = the head coach's own. */
  fourth: number | null;
  /** −1 slow … +1 hurry-up. */
  tempo: number;
  /** Red zone: feed the featured player, pound it, or the coordinator's choice. */
  rz: "feature" | "run" | "auto";
  /** Defense: your best corner follows their best receiver. */
  shadow: boolean;
  /** Defense: blitz −1 less … +1 more. */
  blitz: number;
  /** Defense: spy mobile quarterbacks −1 never, 0 when needed, 1 always. */
  spy: number;
}

export type Formation = "gun" | "uc" | "pistol" | "empty" | "heavy";
export type Coverage = "man" | "zone" | "deep";
export type Pressure = "four" | "blitz" | "spy" | "box";

/** An offensive call: concept plus (optionally) formation, target, the play's id and late-game controls. */
export interface OffPlay {
  c: OffCall;
  f?: Formation | undefined;
  t?: string | undefined;
  id?: string | undefined;
  /** Hurry up / run the clock after this play. */
  tempo?: "h" | "m" | undefined;
  /** Use a timeout after the play. */
  to?: boolean | undefined;
  spike?: boolean | undefined;
  kneel?: boolean | undefined;
}

/** A defensive call: coverage + pressure, and optionally a receiver to double. */
export interface DefPlay {
  cov: Coverage;
  pres: Pressure;
  dbl?: string | undefined;
}

const OLD_DEF: Record<DefCall, DefPlay> = { base: { cov: "zone", pres: "four" }, blitz: { cov: "man", pres: "blitz" }, deep: { cov: "deep", pres: "four" }, run: { cov: "zone", pres: "box" }, spy: { cov: "man", pres: "spy" } };

/** Calls travel as plain strings (saved with the game): "o|concept|formation|target|play|flags" and "d|coverage|pressure|double". */
export function encodeOff(o: OffPlay): string {
  return ["o", o.c, o.f ?? "", o.t ?? "", o.id ?? "", `${o.tempo ?? ""}${o.to ? "t" : ""}${o.spike ? "s" : ""}${o.kneel ? "k" : ""}`].join("|");
}
export function encodeDef(d: DefPlay): string {
  return ["d", d.cov, d.pres, d.dbl ?? ""].join("|");
}
export function parseOff(a: unknown): OffPlay | null {
  if (typeof a !== "string") return null;
  if (OFF_CALLS.includes(a as OffCall)) return { c: a as OffCall };
  const [k, c, f, t, id, fl = ""] = a.split("|");
  if (k !== "o" || !OFF_CALLS.includes(c as OffCall)) return null;
  return { c: c as OffCall, f: (f || undefined) as Formation | undefined, t: t || undefined, id: id || undefined, tempo: fl.includes("h") ? "h" : fl.includes("m") ? "m" : undefined, to: fl.includes("t"), spike: fl.includes("s"), kneel: fl.includes("k") };
}
export function parseDef(a: unknown): DefPlay | null {
  if (typeof a !== "string") return null;
  if (a in OLD_DEF) return OLD_DEF[a as DefCall];
  const [k, cov, pres, dbl] = a.split("|");
  if (k !== "d" || !["man", "zone", "deep"].includes(cov ?? "") || !["four", "blitz", "spy", "box"].includes(pres ?? "")) return null;
  return { cov: cov as Coverage, pres: pres as Pressure, dbl: dbl || undefined };
}

/**
 * A down the user played with their own thumbs (Jump In): what happened on the
 * field. It's given as the offense's answer, saved with the game's other
 * calls, and the engine books it (downs, clock, stats, play list) instead of
 * rolling a result.
 */
export interface Played {
  k: "run" | "pass" | "inc" | "int" | "sack" | "away" | "fum";
  /** Yards gained (negative for a loss). */
  y: number;
  /** Air yards past the line (passes). */
  air: number;
  /** Ball carrier or intended receiver. */
  who?: string | undefined;
  /** Tackler, sacker, or the defender who broke it up or picked it. */
  by?: string | undefined;
  td?: boolean | undefined;
  /** Ended out of bounds (stops the clock). */
  oob?: boolean | undefined;
  /** Jump In play id. */
  pid?: string | undefined;
  /** An interception run back by hand: the yards (100 = all the way). Left out, the engine rolls the return. */
  ret?: number | undefined;
}
export function encodePlayed(p: Played): string {
  return ["j", p.k, Math.round(p.y), Math.round(p.air), p.who ?? "", p.by ?? "", `${p.td ? "t" : ""}${p.oob ? "o" : ""}`, p.pid ?? "", p.ret == null ? "" : Math.round(p.ret)].join("|");
}
export function parsePlayed(a: unknown): Played | null {
  if (typeof a !== "string" || !a.startsWith("j|")) return null;
  const [, k, y, air, who, by, flags, pid, ret] = a.split("|");
  if (!k || !["run", "pass", "inc", "int", "sack", "away", "fum"].includes(k)) return null;
  return { k: k as Played["k"], y: Number(y) || 0, air: Number(air) || 0, who: who || undefined, by: by || undefined, td: !!flags?.includes("t"), oob: !!flags?.includes("o"), pid: pid || undefined, ret: ret ? Number(ret) || 0 : undefined };
}

export type OffCall = "inside" | "outside" | "quick" | "medium" | "deep" | "pa" | "screen" | "qbrun";
export type DefCall = "base" | "blitz" | "deep" | "run" | "spy";
export type FourthCall = "go" | "fg" | "punt";

export interface Question {
  /** "xp" and "fg" (an extra point; a field goal as the half runs out) are only asked with `hand` on (career/nfl/engine/my-kick.ts). "kick" = a kickoff by the side being asked, late and behind: kick deep or try the onside kick (Jump In only; live.ts asks). */
  kind: "off" | "def" | "fourth" | "kick" | "xp" | "fg" | "two" | "ret";
  /** "ret": a kick coming to the side being asked, which he may run back by hand. `at`: his own yard line where it comes down; `seed`: the run's. Answers: "ret:<yards>", "ret:td", "ret:fc" (fair catch), or nothing. */
  back?: { kind: "ko" | "punt"; at: number; seed: number };
  /** The one down for two points (`tries`). "two" itself asks which: "kick", "go", or nothing for the coach. */
  two?: true;
  /** The side being asked (the user's side). */
  side: 0 | 1;
  q: number;
  clock: number;
  down: number;
  togo: number;
  /** Yard line from the offense's own goal. */
  yl: number;
  score: [number, number];
  /** Offense side for this snap. */
  off: 0 | 1;
  /** What the defense is showing before the snap (may be a disguise). */
  look?: DefPlay | undefined;
  /** Timeouts left for the side being asked, and seconds left in the half. */
  to?: number;
  half?: number;
}

/** A call: an OffCall/DefCall name, a FourthCall, or an encoded OffPlay/DefPlay string. */
export type Answer = string;

export interface SimOptions {
  /** Start the game late, mid-drive, and end it with that drive (the two-minute drill, drill.ts). Left out: a whole game. */
  from?: { q: number; clock: number; yl: number; off: 0 | 1; score: [number, number]; timeouts: number } | undefined;
  /** Both coaches know the clock at the end of a half (coach-clock.ts). Left out: as before. */
  wise?: boolean | undefined;
  /** How each defense plays, home and away (play/style.ts). Left out: as before. */
  styles?: [DefStyle, DefStyle] | undefined;
  /** Fourth down as a coach weighs it (fourths.ts). Left out: as before. */
  fourths?: boolean | undefined;
  /** Two-point tries by the coach's card, without dice (coach-clock.ts). And the side whose person chooses, and plays it, after his own offense's touchdown. */
  card?: boolean | undefined;
  tries?: 0 | 1 | undefined;
  /** The side whose passer calls timeouts and spikes himself (two-minute.tsx). Only with `wise`. */
  calls?: 0 | 1 | undefined;
  /** Keep the play-by-play list (the user's games; other games skip it to stay small). */
  keepPlays?: boolean;
  /** Playoff game: overtime never ends in a tie. */
  playoff?: boolean;
  /** Never ends level: overtime goes on until somebody leads (Career's school games and play-offs). */
  noTie?: boolean;
  /** Neutral field (Super Bowl): no home-field edge. */
  neutral?: boolean;
  /** Playbooks, scheme fit and coaching for [home, away]. */
  ctx?: [SideCtx, SideCtx] | undefined;
  /**
   * Play calling: asked before a snap. Return an answer, `null` to let the
   * coordinator decide, or `undefined` to pause the game until `answer()`.
   */
  ask?: (q: Question) => Answer | null | undefined;
  /** Every kick is asked about, the extra point too, for somebody who kicks for his team himself (Career). */
  hand?: boolean | undefined;
  /** Kicks can be blocked (kick-block.ts, its own switch): the seed it is rolled from. Left out: never, and no roll. */
  blocks?: number | undefined;
  /** Kicks to the person's side can be run back by hand (return-hand.ts): the seed each one's place and run come from. Left out: never, and no question. */
  returns?: number | undefined;
  /** Spotlight's rating lift (default SPOT_LIFT). Tests turn it up to see its direction clearly. */
  spotLift?: number | undefined;
}

/** Who can get to it: the three in the middle of the line. */
const BLOCKERS = ["DL2", "DL3", "DL4"] as const;

// ---------------------------------------------------------------- tuning

/** Every number the engine is tuned with, in one place (realism.ts checks them). */
export const TUNE = {
  homeEdge: 1.6,
  /** QB passing ratings below this count at qbSqueeze per point (see Q). */
  qbFloor: 76,
  qbSqueeze: 0.4,
  form: 6.5,
  passBase: 0.53,
  sackBase: 0.064,
  sackSlope: 0.03,
  pressureBase: 0.2,
  scrambleBase: 0.22,
  comp: { s: 0.785, m: 0.6, d: 0.41 },
  intBase: { s: 0.013, m: 0.022, d: 0.04 },
  depthShare: { WR: [0.55, 0.28, 0.17], TE: [0.7, 0.24, 0.06], RB: [0.93, 0.06, 0.01] } as Record<string, [number, number, number]>,
  air: { s: [-3, 9], m: [10, 19], d: [20, 10] },
  yac: { s: 3.9, m: 2.7, d: 3.8 },
  runMean: 4.9,
  runSd: 2.9,
  stuffBase: 0.17,
  breakBase: 0.06,
  fumbleBase: 0.012,
  penOff: 0.032,
  penDef: 0.026,
  playTime: 6,
  huddle: 32,
  hurry: 13,
  milk: 39,
  fgCenter: 52,
  fgScale: 5.4,
  touchback: 0.62,
};

// ---------------------------------------------------------------- helpers

/**
 * Spotlight (spotlight.ts): the rating points certain players add on this snap, by player id.
 * Set by Game.snap() for the length of one snap in a spotlight moment and cleared after it.
 */
let LIFT: Map<string, Partial<Record<AttrKey, number>>> | null = null;

const A = (p: Player | undefined, k: keyof Player["a"], fallback = 55) => ((p?.a[k] ?? fallback) as number) + (LIFT && p ? (LIFT.get(p.id)?.[k] ?? 0) : 0);

/**
 * A quarterback's passing ratings with the bottom squeezed: below TUNE.qbFloor
 * each point counts less. Real backup QBs lose games, but not every game —
 * linear ratings made teams starting a backup average 1–2 wins.
 */
const Q = (p: Player | undefined, k: keyof Player["a"], fallback = 55) => {
  const v = A(p, k, fallback);
  return v >= TUNE.qbFloor ? v : TUNE.qbFloor - (TUNE.qbFloor - v) * TUNE.qbSqueeze;
};
const avg = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : 60);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const logit = (p: number) => Math.log(p / (1 - p));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** "Josh Allen" → "J.Allen" (the way play-by-play sheets print names). */
export function shortName(n: string): string {
  const parts = n.trim().split(/\s+/);
  if (parts.length < 2) return n;
  const first = parts[0] as string;
  const rest = parts.slice(1).filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
  return `${first[0]}.${rest.join(" ") || parts[1]}`;
}

const yardText = (n: number) => (n === 1 || n === -1 ? `${n} yard` : `${n} yards`);

/** Ratings each unit brings to the field (computed once per game). */
interface Units {
  passBlock: number;
  runBlock: number;
  passRush: number;
  runStop: number;
  coverage: number;
  qbPocket: number;
  /** This game's offensive form (rating points), applied to the QB's throws too. */
  form: number;
}

const fitOf = (c: SideCtx | undefined, ps: (Player | undefined)[]) => {
  if (!c) return 0;
  const xs = ps.filter((p): p is Player => !!p).map((p) => c.fit[p.id] ?? 0);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
};
const book = (c: SideCtx | undefined, side: "off" | "def", i: number) => (c ? (c[side][i] ?? 75) - 75 : 0);

function units(l: Lineup, home: boolean, neutral: boolean, rng: Rng, c?: SideCtx): Units {
  const edge = home && !neutral ? TUNE.homeEdge : 0;
  // Game-day form: every unit has better and worse days (keeps upsets at real NFL rates).
  const offForm = rng.normal() * TUNE.form;
  const defForm = rng.normal() * TUNE.form;
  const ol = [...l.OT, ...l.IOL];
  const pb = ol.map((p) => A(p, "pbk"));
  const rb = ol.map((p) => A(p, "rbk"));
  const te = l.TE[0];
  const passBlock = 0.72 * avg(pb) + 0.28 * Math.min(...pb, 99) + edge + offForm;
  const runBlock = 0.85 * (0.75 * avg(rb) + 0.25 * Math.min(...rb, 99)) + 0.15 * A(te, "rbk") + edge + offForm;
  const rush = [...l.EDGE.map((p) => Math.max(A(p, "prf"), A(p, "prp")) * 0.85 + 0.15 * Math.min(A(p, "prf"), A(p, "prp"))), ...l.IDL.map((p) => 0.6 * A(p, "prp") + 0.4 * A(p, "prf"))];
  const passRush = 0.32 * (rush[0] ?? 60) + 0.32 * (rush[1] ?? 60) + 0.18 * (rush[2] ?? 60) + 0.18 * (rush[3] ?? 60) + edge + defForm;
  const runStop = 0.4 * avg(l.IDL.map((p) => A(p, "rsh"))) + 0.3 * avg(l.EDGE.map((p) => A(p, "rsh"))) + 0.3 * avg(l.LB.map((p) => 0.5 * A(p, "tak") + 0.5 * A(p, "rsh"))) + edge + defForm;
  const coverage = 0.55 * avg(l.CB.map((p) => 0.5 * A(p, "man") + 0.5 * A(p, "zon"))) + 0.3 * avg(l.S.map((p) => A(p, "zon"))) + 0.15 * avg(l.LB.map((p) => A(p, "zon"))) + edge + defForm;
  const qb = l.QB;
  const qbPocket = 0.5 * Q(qb, "tup") + 0.3 * Q(qb, "awr") + 0.2 * Q(qb, "elu") + offForm;
  const u = { passBlock, runBlock, passRush, runStop, coverage, qbPocket, form: offForm };
  if (c) {
    // Scheme fit of each unit, coordinator boosts, and the playbook's run defense / rush / coverage.
    const o = c.unitOff;
    const d = c.unitDef;
    u.passBlock += fitOf(c, ol) + o;
    u.runBlock += fitOf(c, [...ol, te]) + o;
    u.qbPocket += fitOf(c, [qb]);
    u.passRush += fitOf(c, [...l.EDGE, ...l.IDL]) + d + book(c, "def", 1) * 0.12;
    u.runStop += fitOf(c, [...l.IDL, ...l.EDGE, ...l.LB]) + d + book(c, "def", 0) * 0.12;
    u.coverage += fitOf(c, [...l.CB, ...l.S]) + d + (book(c, "def", 3) + book(c, "def", 4)) * 0.06;
    u.form += o * 0.5;
  }
  return u;
}

/** A team's units in a spotlight moment: the base units plus what its Spotlight players add (same weights as units()). */
function spotUnits(l: Lineup, base: Units, lift: Map<string, Partial<Record<AttrKey, number>>>): Units {
  const g = (p: Player | undefined, k: AttrKey) => (p ? (lift.get(p.id)?.[k] ?? 0) : 0);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : 0);
  const ol = [...l.OT, ...l.IOL];
  const rush = [...l.EDGE.map((p) => Math.max(g(p, "prf"), g(p, "prp"))), ...l.IDL.map((p) => 0.6 * g(p, "prp") + 0.4 * g(p, "prf"))];
  return {
    ...base,
    passBlock: base.passBlock + 0.72 * mean(ol.map((p) => g(p, "pbk"))),
    runBlock: base.runBlock + 0.85 * 0.75 * mean(ol.map((p) => g(p, "rbk"))) + 0.15 * g(l.TE[0], "rbk"),
    passRush: base.passRush + 0.32 * (rush[0] ?? 0) + 0.32 * (rush[1] ?? 0) + 0.18 * (rush[2] ?? 0) + 0.18 * (rush[3] ?? 0),
    runStop: base.runStop + 0.4 * mean(l.IDL.map((p) => g(p, "rsh"))) + 0.3 * mean(l.EDGE.map((p) => g(p, "rsh"))) + 0.3 * mean(l.LB.map((p) => 0.5 * g(p, "tak") + 0.5 * g(p, "rsh"))),
    coverage: base.coverage + 0.55 * mean(l.CB.map((p) => 0.5 * g(p, "man") + 0.5 * g(p, "zon"))) + 0.3 * mean(l.S.map((p) => g(p, "zon"))) + 0.15 * mean(l.LB.map((p) => g(p, "zon"))),
    qbPocket: base.qbPocket + 0.5 * g(l.QB, "tup") + 0.3 * g(l.QB, "awr") + 0.2 * g(l.QB, "elu"),
  };
}

const fieldOf = (l: Lineup): (Player | undefined)[] => [l.QB, ...l.RB, ...l.WR, ...l.TE, ...l.OT, ...l.IOL, ...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S];

// ---------------------------------------------------------------- engine

/** (The scheme's lean to man is in `man` already: here it counts half as much again.) */
const manOf = (man: number, st: DefStyle | undefined) => (st ? clamp(man * Math.sqrt(st.man / st.zone), 0.12, 0.78) : man);

class Game {
  rng: Rng;
  L: [Lineup, Lineup];
  U: [Units, Units];
  /** Spotlight: who adds what in a spotlight moment, each team's units in one, and whether this snap is one. */
  lift = new Map<string, Partial<Record<AttrKey, number>>>();
  US: [Units, Units];
  hot = false;
  opts: SimOptions;
  score: [number, number] = [0, 0];
  q = 1;
  clock = 900;
  off: 0 | 1 = 0;
  yl = 25;
  down = 1;
  togo = 10;
  timeouts: [number, number] = [3, 3];
  over = false;
  ot = false;
  receivedFirst: 0 | 1 = 0;
  otPossessions = 0;
  team: [TeamBox, TeamBox];
  stats: Record<string, StatLine> = {};
  side: Record<string, 0 | 1> = {};
  plays: PlayLog[] = [];
  driveStartClock = 0;
  twoMinWarned = false;
  /** A question waiting for the user (the game is paused until answer()). */
  waiting: Question | null = null;
  /** Answers already given for the snap about to run. */
  given: Partial<Record<Question["kind"], Answer | null>> = {};
  /** A kickoff that is waiting on the user's answer (kick deep or onside); advance() kicks it once answered. */
  pendingKick: 0 | 1 | null = null;
  /** A kick in the air that waits to hear how he ran it back; advance() finishes it. The dice before it are drawn already. */
  private pendingBack: (() => void) | null = null;
  /** An extra point that is waiting for the one who kicks it. */
  pendingTry: 0 | 1 | null = null;
  /** One or two points is being asked, and the one down for two. */
  pendingTwo: 0 | 1 | null = null;
  private twoDown: 0 | 1 | null = null;
  /** Calls in force for the current snap. */
  offPlay: OffPlay | null = null;
  defPlay: DefPlay | null = null;
  /** Defensive call that holds for the whole drive (Full Game sets one per drive). */
  driveDef: DefPlay | null = null;
  /** The AI defense's call for the snap being asked about, and the look it shows. */
  snapDef: DefPlay | null = null;
  shown: DefPlay | null = null;
  /** Clock control asked for on this snap. */
  tempoFlag: "h" | "m" | null = null;
  timeoutAfter = false;
  /** Extra fields for this snap's play log (field view). */
  logExtra: Partial<PlayLog> = {};

  constructor(home: Lineup, away: Lineup, rng: Rng, opts: SimOptions) {
    this.rng = rng;
    this.L = [home, away];
    this.U = [units(home, true, !!opts.neutral, rng, opts.ctx?.[0]), units(away, false, !!opts.neutral, rng, opts.ctx?.[1])];
    this.opts = opts;
    for (const p of [...fieldOf(home), ...fieldOf(away)]) {
      const up = spotlightLift(p, opts.spotLift);
      if (p && up) this.lift.set(p.id, up);
    }
    this.US = this.lift.size ? [spotUnits(home, this.U[0], this.lift), spotUnits(away, this.U[1], this.lift)] : this.U;
    const box = (): TeamBox => ({ pts: 0, q: [0, 0, 0, 0], fd: 0, yds: 0, py: 0, ry: 0, plays: 0, to: 0, pen: 0, peny: 0, top: 0, d3c: 0, d3a: 0, sacks: 0 });
    this.team = [box(), box()];
  }

  // ------------------------------------------------ stats

  stat(p: Player | undefined, side: 0 | 1, k: keyof StatLine, v = 1) {
    if (!p) return;
    const line = (this.stats[p.id] ??= {});
    (line[k] as number | undefined) = ((line[k] as number | undefined) ?? 0) + v;
    this.side[p.id] = side;
  }

  maxStat(p: Player, side: 0 | 1, k: "rl" | "wl" | "fgl", v: number) {
    const line = (this.stats[p.id] ??= {});
    if ((line[k] ?? -99) < v) line[k] = v;
    this.side[p.id] = side;
  }

  log(k: PlayKind, y: number, txt: string, extra: Partial<PlayLog> = {}) {
    if (!this.opts.keepPlays) return;
    this.plays.push({ q: this.q, t: Math.max(0, Math.round(this.clock)), o: this.off, dn: this.down, tg: this.togo, yl: Math.round(this.yl), k, y, txt, ...this.logExtra, ...extra });
  }

  get d(): 0 | 1 {
    return this.off === 0 ? 1 : 0;
  }

  /** Points the offense trails by (negative = leads). */
  get deficit() {
    return this.score[this.d] - this.score[this.off];
  }

  /** Seconds left in the half (or game in the second half). */
  get halfLeft() {
    if (this.q <= 2) return (2 - this.q) * 900 + this.clock;
    if (this.q <= 4) return (4 - this.q) * 900 + this.clock;
    return this.clock;
  }

  get late() {
    return this.q === 4 || this.q >= 5;
  }

  // ------------------------------------------------ clock

  /** Burn clock after a snap. `running` = the clock keeps going until the next snap. */
  tick(running: boolean, outOfBounds = false) {
    // (The ball changed hands: the clock stands.)
    if (this.opts.wise && this.off !== this.snapOff) running = outOfBounds = false;
    const playTime = TUNE.playTime + this.rng.int(3) - 1;
    this.team[this.off].top += playTime;
    this.clock -= playTime;
    let between = 0;
    if (running || (outOfBounds && !this.oobStops())) {
      between = this.tempoFlag === "h" ? TUNE.hurry : this.tempoFlag === "m" ? TUNE.milk : this.tempo();
      if (outOfBounds) between = Math.min(between, 18);
      // The play-caller asked for a timeout after the play.
      if (this.timeoutAfter && this.timeouts[this.off] > 0 && between > 0) {
        this.timeouts[this.off]--;
        between = 0;
      }
      // The team that needs time calls a timeout.
      if (between > 6 && !this.tempoFlag && this.wantsTimeout()) between = 0;
      else if (this.opts.wise && between === TUNE.hurry && !this.tempoFlag && this.needsKick() && this.inKick()) {
        const s = spikesAfter(this.clock, this.timeouts[this.off], this.down);
        if (s !== null) (between = s), (this.spikeNext = true);
      }
    }
    this.timeoutAfter = false;
    this.ran = between > 0 && this.clock > 0 && this.off === this.snapOff ? { at: this.clock, secs: between } : null;
    // Two-minute warning stops the clock once a half.
    const before = this.clock;
    this.clock -= between;
    this.team[this.off].top += Math.max(0, Math.min(between, before));
    if ((this.q === 2 || this.q === 4) && !this.twoMinWarned && before > 120 && this.clock <= 120) {
      this.clock = Math.max(this.clock, 120);
      this.twoMinWarned = true;
    }
  }

  oobStops() {
    return (this.q === 2 && this.clock <= 120) || (this.q >= 4 && this.clock <= 300);
  }

  tempo() {
    const lead = -this.deficit;
    if ((this.halfLeft <= 120 && lead <= 0 && (this.q === 2 || this.late)) || this.goesForMore()) return TUNE.hurry;
    if (this.late && lead < -8 && this.clock < 600) return TUNE.hurry + 6;
    if (this.late && lead > 0 && this.clock < 420) return TUNE.milk;
    const plan = this.cOff?.plan;
    return TUNE.huddle + this.rng.int(7) - 3 - (plan ? Math.round(plan.tempo * 9) : 0);
  }

  /** The clock went on after the last play: where it stood when that ended, and the seconds since. */
  private ran: { at: number; secs: number } | null = null;
  /** Can the side with the ball still stop the clock: in the last two minutes of a half, and it is running? */
  get running(): boolean {
    return !!this.ran && this.halfLeft <= 120 && (this.q === 2 || this.late) && this.ran.at <= 120 && this.clock > 0 && !this.over;
  }
  /** A timeout called by the person, before the next snap: the clock stands where the last play ended. False: there is none to call. */
  callTimeout(): boolean {
    if (!this.running || !this.ran || this.timeouts[this.off] <= 0) return false;
    this.timeouts[this.off]--;
    this.team[this.off].top -= Math.max(0, this.ran.at - this.clock);
    this.clock = this.ran.at;
    this.ran = null;
    this.spikeNext = false;
    if (this.waiting) (this.waiting.clock = Math.round(this.clock)), (this.waiting.half = Math.round(this.halfLeft)), (this.waiting.to = this.timeouts[this.waiting.side]);
    return true;
  }
  /** Whose ball it was at the snap, and whether they run up now to spike it (coach-clock.ts). */
  private snapOff: 0 | 1 = 0;
  private spikeNext = false;
  /** Ahead before halftime and over midfield: they want these points as well (they let the half run out with three timeouts in hand). */
  private goesForMore(): boolean {
    return !!this.opts.wise && this.q === 2 && this.halfLeft <= 120 && this.yl >= 48;
  }
  /** A field goal helps them before this half is over. */
  private needsKick(): boolean {
    return this.q === 2 || (this.late && this.deficit >= 0 && this.deficit <= 3);
  }
  private inKick(): boolean {
    return this.fgDistance() <= this.fgRange() + 3;
  }

  wantsTimeout(): boolean {
    if (this.opts.wise && this.halfLeft <= 120 && (this.q === 2 || this.late) && (this.deficit >= 0 || this.goesForMore())) {
      if (!takesTimeout(this.halfLeft, this.timeouts[this.off], this.down === 1, this.opts.calls === this.off)) return false;
      this.timeouts[this.off]--;
      return true;
    }
    // Offense in a late drive while trailing or tied.
    if (this.timeouts[this.off] > 0 && this.halfLeft <= 120 && this.deficit >= 0 && (this.q === 2 || this.late) && this.halfLeft > 8) {
      this.timeouts[this.off]--;
      return true;
    }
    // Defense trailing late saves time while the offense runs the clock.
    if (this.timeouts[this.d] > 0 && this.late && this.deficit < 0 && !(this.opts.wise && this.deficit < -16) && this.halfLeft <= 150 && this.halfLeft > 5) {
      this.timeouts[this.d]--;
      return true;
    }
    return false;
  }

  // ------------------------------------------------ flow

  started = false;
  steps = 0;

  /** Start the game (coin toss and opening kickoff). */
  start() {
    if (this.started) return;
    this.started = true;
    const from = this.opts.from;
    if (from) {
      this.q = from.q;
      this.clock = from.clock;
      this.score = [...from.score];
      // (The box score adds up: the earlier quarters as if they had been played.)
      for (const i of [0, 1] as const) [this.team[i].pts, this.team[i].q] = [from.score[i], i === from.off ? [7, 3, from.score[i] - 10, 0] : [7, 7, from.score[i] - 14, 0]];
      this.timeouts = [from.timeouts, from.timeouts];
      this.twoMinWarned = from.clock <= 120;
      this.newPossession(from.off, from.yl);
      this.driveStartClock = from.clock;
      return;
    }
    this.receivedFirst = this.rng.next() < 0.5 ? 0 : 1;
    this.kickoff(this.receivedFirst === 0 ? 1 : 0);
  }

  /** Play until the game ends or a question needs an answer. Returns true when the game is over. */
  advance(): boolean {
    this.start();
    while (!this.over && !this.waiting && this.steps++ < 600) {
      if (this.pendingTwo !== null) {
        const k = this.pendingTwo;
        this.pendingTwo = null;
        this.oneOrTwo(k);
        continue;
      }
      if (this.twoDown !== null) {
        this.playTwo(this.twoDown);
        continue;
      }
      if (this.pendingTry !== null) {
        const k = this.pendingTry;
        this.pendingTry = null;
        this.extraPoint(k);
        continue;
      }
      if (this.pendingBack !== null) {
        const finish = this.pendingBack;
        this.pendingBack = null;
        finish();
        continue;
      }
      if (this.pendingKick !== null) {
        const k = this.pendingKick;
        this.pendingKick = null;
        this.kickoff(k);
        continue;
      }
      if (this.clock <= 0) {
        this.endQuarter();
        continue;
      }
      this.snap();
    }
    if (this.steps >= 600) this.over = true;
    // (A drill ends on the play itself, before any quarter's end has tidied the clock.)
    if (this.over && this.opts.from) this.clock = Math.max(0, this.clock);
    return this.over;
  }

  /** Answer the waiting question; call advance() again to keep playing. */
  answer(a: Answer | null) {
    if (!this.waiting) return;
    this.given[this.waiting.kind] = a;
    this.waiting = null;
  }

  /** Ask the caller (if any). Returns the answer, null (coordinator decides), or "wait". */
  ask(kind: Question["kind"], side: 0 | 1, back?: Question["back"]): Answer | null | "wait" {
    if (!this.opts.ask) return null;
    if (kind in this.given) return this.given[kind] ?? null;
    const q: Question = { kind, side, q: this.q, clock: Math.round(this.clock), down: this.down, togo: this.togo, yl: Math.round(this.yl), score: [...this.score] as [number, number], off: this.off, ...(this.twoDown !== null ? { two: true as const } : {}), to: this.timeouts[side], half: Math.round(this.halfLeft) };
    if (kind === "off" && this.shown) q.look = this.shown;
    if (back) q.back = back;
    const a = this.opts.ask(q);
    if (a === undefined) {
      this.waiting = q;
      return "wait";
    }
    this.given[kind] = a;
    return a;
  }

  result(): GameResult {
    const [h, a] = this.score;
    const out: GameResult = { hs: h, as: a, ot: this.ot, team: this.team, players: this.stats, side: this.side };
    if (this.opts.keepPlays) out.plays = this.plays;
    return out;
  }

  run(): GameResult {
    while (!this.advance()) {
      // Without a caller to answer, the coordinator decides.
      this.answer(null);
    }
    return this.result();
  }

  endQuarter() {
    if (this.opts.from) {
      this.over = true;
      this.log("end", 0, "End of game");
      return;
    }
    if (this.q === 2) {
      this.log("end", 0, "End of first half");
      this.q = 3;
      this.clock = 900;
      this.timeouts = [3, 3];
      this.twoMinWarned = false;
      this.kickoff(this.receivedFirst);
      return;
    }
    if (this.q === 4 || this.q >= 5) {
      const tied = this.score[0] === this.score[1];
      if (!tied) {
        this.over = true;
        this.log("end", 0, "End of game");
        return;
      }
      if (this.q >= 5 && !this.opts.playoff && !this.opts.noTie) {
        this.over = true;
        this.log("end", 0, "End of overtime — tie");
        return;
      }
      this.startOvertime();
      return;
    }
    this.log("end", 0, `End of ${this.q === 1 ? "first" : "third"} quarter`);
    this.q++;
    this.clock = 900;
  }

  startOvertime() {
    this.ot = true;
    this.q++;
    this.clock = this.opts.playoff ? 900 : 600;
    this.timeouts = [2, 2];
    // The opening kickoff makes this 0 (first possession under way).
    this.otPossessions = -1;
    this.twoMinWarned = false;
    this.log("end", 0, `Overtime${this.q > 5 ? ` (period ${this.q - 4})` : ""}`);
    const receiver: 0 | 1 = this.rng.next() < 0.5 ? 0 : 1;
    this.kickoff(receiver === 0 ? 1 : 0);
  }

  /** Overtime: both teams get a possession; after that, a lead ends it. */
  checkOvertimeEnd() {
    if (!this.ot || this.over) return;
    if (this.otPossessions >= 2 && this.score[0] !== this.score[1]) {
      this.over = true;
      this.log("end", 0, "End of game (overtime)");
    }
  }

  newPossession(team: 0 | 1, yl: number) {
    if (this.opts.from && team !== this.opts.from.off) this.over = true;
    this.driveDef = null;
    if (this.ot) {
      this.otPossessions++;
      this.checkOvertimeEnd();
    }
    this.off = team;
    this.yl = clamp(yl, 1, 99);
    this.down = 1;
    this.togo = Math.min(10, 100 - this.yl);
  }

  /** A kick to `side` that he may run back: asked now or later, and `done` gets his answer (null: the engine's own way). */
  private offerBack(side: 0 | 1, back: NonNullable<Question["back"]>, done: (a: string | null) => void) {
    const a = this.ask("ret", side, back);
    if (a === "wait") {
      this.pendingBack = () => this.offerBack(side, back, done);
      return;
    }
    delete this.given.ret;
    done(a);
  }
  /** The roll for a kick's place and run, its own, so no roll of the game's is used up. */
  private backDice(kind: "ko" | "punt") {
    return makeRng(mixSeed(this.opts.returns!, `${kind}:${this.q}:${Math.round(this.clock)}:${Math.round(this.yl)}:${this.score.join("-")}`));
  }

  kickoff(kicking: 0 | 1) {
    // (A drill is one drive: whatever would be kicked off ends it.)
    if (this.opts.from) {
      this.over = true;
      return;
    }
    // The kicking side may be asked (Jump In, late and behind): "deep", "onside+" (they kicked it themselves and got
    // it back), "onside-" (they didn't). No caller, or an answer of null, and the engine decides as it always has.
    const ka = this.ask("kick", kicking);
    if (ka === "wait") {
      this.pendingKick = kicking;
      return;
    }
    delete this.given.kick;
    const receiving: 0 | 1 = kicking === 0 ? 1 : 0;
    const K = this.L[kicking].K;
    const savedOff = this.off;
    this.off = kicking;
    // Onside kick when trailing late.
    const trail = this.score[receiving] - this.score[kicking];
    if (ka === "onside+" || ka === "onside-" || (ka !== "deep" && this.late && this.clock < 150 && trail > 0 && trail <= 16)) {
      // (The roll is drawn either way, so the rest of the game's dice don't shift.)
      const roll = this.rng.next() < 0.1;
      const got = ka === "onside+" ? true : ka === "onside-" ? false : roll;
      this.log("ko", 0, `${shortName(K.n)} onside kick ${got ? "recovered by the kicking team" : "recovered by the return team"}`);
      this.tick(false);
      this.off = savedOff;
      this.newPossession(got ? kicking : receiving, got ? 55 : 45);
      return;
    }
    // (Kicked by hand: where they have it now came with it. The engine's own roll isn't drawn.)
    const byHand = typeof ka === "string" ? /^ko:([tsr]):(\d{1,2})$/.exec(ka) : null;
    if (byHand) {
      const at = clamp(Number(byHand[2]), 1, 99);
      if (byHand[1] === "r") this.tick(false);
      this.log("ko", 0, `${shortName(K.n)} kicks off, ${byHand[1] === "t" ? "touchback" : byHand[1] === "s" ? "short or out of bounds" : `returned to the ${at > 50 ? "opponent " + (100 - at) : at}`}`, byHand[1] === "r" ? {} : { y: at });
      this.off = savedOff;
      this.newPossession(receiving, at);
      return;
    }
    // (His to run back: the same share of kickoffs as ever come back, each from its own place.)
    const engines = () => this.kickoffBack(kicking, savedOff);
    // (Not the one that opens the game: that begins with the scene everybody sees, as ever.)
    if (this.opts.returns !== undefined && this.plays.length > 0) {
      const dice = this.backDice("ko");
      if (dice.next() > TUNE.touchback + (A(K, "kpw") - 80) * 0.006) {
        const at = Math.round(clamp(3 + dice.normal() * 2.5, 1, 9)), seed = dice.int(0x7fffffff);
        this.off = savedOff;
        this.offerBack(receiving, { kind: "ko", at, seed }, (a) => {
          const ran = /^ret:(td|\d{1,3})$/.exec(a ?? "")?.[1];
          if (ran === undefined) {
            this.off = kicking;
            return engines();
          }
          const end = ran === "td" ? 100 : clamp(at + Number(ran), 1, 99);
          if (end >= 100) {
            this.off = receiving;
            this.log("ko", 100, `Kickoff returned for a touchdown!`, { td: true });
            this.touchdown(receiving, null, null);
            return;
          }
          this.off = kicking;
          this.tick(false);
          this.log("ko", 0, `${shortName(K.n)} kicks off, returned to the ${end > 50 ? "opponent " + (100 - end) : end}`);
          this.off = savedOff;
          this.newPossession(receiving, end);
        });
        return;
      }
    }
    engines();
  }

  /** A kickoff as the engine rolls it. */
  private kickoffBack(kicking: 0 | 1, savedOff: 0 | 1) {
    const receiving: 0 | 1 = kicking === 0 ? 1 : 0;
    const K = this.L[kicking].K;
    let yl = 35;
    let txt = `${shortName(K.n)} kicks off, touchback`;
    if (this.rng.next() > TUNE.touchback + (A(K, "kpw") - 80) * 0.006) {
      const ret = Math.round(clamp(20 + this.rng.normal() * 7 + this.rng.next() * 8, 8, 60));
      yl = ret;
      if (this.rng.next() < 0.004) {
        this.off = receiving;
        this.log("ko", 100, `Kickoff returned for a touchdown!`, { td: true });
        this.touchdown(receiving, null, null);
        return;
      }
      txt = `${shortName(K.n)} kicks off, returned to the ${ret > 50 ? "opponent " + (100 - ret) : ret}`;
      this.tick(false);
    }
    this.log("ko", 0, txt);
    this.off = savedOff;
    this.newPossession(receiving, yl);
  }

  // ------------------------------------------------ the snap

  /** One snap. In a spotlight moment the players who have Spotlight play above their ratings for it. */
  snap() {
    this.hot = this.lift.size > 0 && spotlightMoment({ q: this.q, margin: this.score[0] - this.score[1], playoff: this.opts.playoff });
    LIFT = this.hot ? this.lift : null;
    try {
      this.snapPlay();
    } finally {
      LIFT = null;
    }
  }

  snapPlay() {
    const L = this.L[this.off];
    const U = (this.hot ? this.US : this.U)[this.off];
    const D = (this.hot ? this.US : this.U)[this.d];
    this.snapOff = this.off;
    if (this.spikeNext) {
      this.spikeNext = false;
      if (this.down < 4) return this.spike();
    }
    // (A play he has already called for this snap is run: his timeout, taken while it was asked, must not turn it into the kick below. The game played again agrees.)
    const called = "off" in this.given || "fourth" in this.given;
    // End-of-half field goal with time running out.
    if (!called && (this.opts.wise ? kicksNow(this.clock, this.timeouts[this.off]) : this.clock <= 6) && this.needsKick() && this.inKick()) {
      if (this.opts.hand) {
        const a = this.ask("fg", this.off);
        if (a === "wait") return;
        delete this.given.fg;
        this.handKick = a === "fg+" || a === "fg-" ? { good: a === "fg+" } : null;
      }
      this.fieldGoal();
      return;
    }
    if (!called && this.shouldKneel()) {
      this.kneel();
      return;
    }
    // The AI defense picks its call before anyone is asked (and keeps it through a pause).
    this.logExtra = {};
    if (this.opts.ctx && !this.snapDef) {
      this.snapDef = this.pickAiDef();
      this.shown = this.snapDef ? this.disguise(this.snapDef) : null;
    }
    // Questions for a play-caller come next (a pause here is clean: the same calls replay the same game).
    let fourth: FourthCall | null = null;
    if (this.down === 4) {
      const a = this.ask("fourth", this.off);
      if (a === "wait") return;
      // A kick taken by hand (Jump In) arrives with its result: "fg+" made, "fg-" missed, "punt:41" = 41 gross yards.
      this.handKick = null;
      if (a === "fg+" || a === "fg-") {
        fourth = "fg";
        this.handKick = { good: a === "fg+" };
      } else if (typeof a === "string" && /^punt:\d{1,2}$/.test(a)) {
        fourth = "punt";
        this.handKick = { gross: Number(a.slice(5)) };
      } else if (typeof a === "string" && /^punt:\d{1,2}:(t|\d{1,2}):\d{1,2}$/.test(a)) {
        // (With what became of it: yards, brought back so many or into the end zone, and where they have it.)
        const [, gross, back, at] = a.split(":");
        fourth = "punt";
        this.handKick = { gross: Number(gross), back: back === "t" ? null : Number(back), at: clamp(Number(at), 1, 99) };
      } else fourth = a === "go" || a === "fg" || a === "punt" ? a : null;
    }
    const oa = fourth === "punt" || fourth === "fg" ? null : this.ask("off", this.off);
    if (oa === "wait") return;
    const da = this.ask("def", this.d);
    if (da === "wait") return;
    this.given = {};
    const op = parseOff(oa);
    const dp = parseDef(da);
    this.offPlay = op;
    if (dp) this.driveDef = dp;
    this.defPlay = dp ?? this.driveDef ?? this.snapDef;
    this.snapDef = null;
    this.shown = null;
    this.tempoFlag = op?.tempo ?? null;
    this.timeoutAfter = !!op?.to;
    if (op?.f) this.logExtra.f = op.f;
    if (op?.id) this.logExtra.pid = op.id;
    if (this.defPlay && this.opts.keepPlays) this.logExtra.dc = defLabel(this.defPlay);
    // A down someone played: on offense it arrives as the offense's answer, on defense as the defense's.
    const jp = parsePlayed(oa) ?? parsePlayed(da);
    if (jp && !(this.down === 4 && (fourth === "punt" || fourth === "fg"))) return this.applyPlayed(jp, L);
    if (op?.kneel && this.down < 4) return this.kneel();
    if (op?.spike && this.down < 4) return this.spike();
    if (this.down === 4) {
      const call = fourth ?? this.fourthDown();
      if (call === "punt") return this.punt();
      if (call === "fg") return this.fieldGoal();
    }
    // Penalties before the snap resolves.
    const pr = this.rng.next();
    const penMul = this.opts.ctx ? (this.opts.ctx[this.off]?.pen ?? 1) : 1;
    const penMulD = this.opts.ctx ? (this.opts.ctx[this.d]?.pen ?? 1) : 1;
    if (pr < TUNE.penOff * penMul) return this.penalty(true);
    if (pr < TUNE.penOff * penMul + TUNE.penDef * penMulD) return this.penalty(false);

    const call = op?.c;
    if (call) {
      if (call === "inside" || call === "outside" || call === "qbrun") return this.runPlay(L, U, D, call);
      return this.pass(L, U, D, false, call);
    }
    const passRate = this.passRate(L);
    if (this.clock <= 8 && this.late && this.deficit > 0 && this.deficit <= 8 && this.yl >= 45) return this.pass(L, U, D, true);
    if (this.rng.next() < passRate) this.pass(L, U, D, false);
    else this.runPlay(L, U, D);
  }

  /** Book a down the user played (see Played): the same stat lines and play list a simulated snap writes. */
  applyPlayed(j: Played, L: Lineup) {
    const side = this.off;
    const def = this.d;
    const DL = this.L[def];
    const find = (l: Lineup, id: string | undefined): Player | undefined => (id ? [l.QB, ...l.RB, ...l.WR, ...l.TE, ...l.OT, ...l.IOL, ...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S].find((p) => p?.id === id) : undefined);
    const QB = L.QB;
    const who = find(L, j.who);
    const by = find(DL, j.by);
    const qbName = shortName(QB.n);
    const room = 100 - this.yl;
    if (j.pid) this.logExtra.pid = j.pid;
    this.team[side].plays++;
    if (j.k === "fum") {
      // A fumble the defense recovered: the ball changes hands where it came out.
      const carrier = who ?? QB;
      const yards = Math.max(-this.yl + 1, Math.min(room - 1, j.y));
      this.stat(carrier, side, "fum");
      if (by) this.stat(by, def, "ff");
      this.team[side].to++;
      this.yl += yards;
      this.log("fum", yards, `${shortName(carrier.n)} FUMBLES${by ? `, forced by ${shortName(by.n)}` : ""}, recovered by the defense`);
      this.tick(false);
      return this.turnover(100 - this.yl);
    }
    if (j.k === "run") {
      const carrier = who ?? L.RB[0] ?? QB;
      const yards = Math.max(-this.yl, Math.min(room, j.y));
      this.stat(carrier, side, "ra");
      this.stat(carrier, side, "ry", yards);
      this.maxStat(carrier, side, "rl", yards);
      this.team[side].ry += yards;
      this.team[side].yds += yards;
      if (by && yards < room) {
        this.stat(by, def, "tk");
        if (yards < 0) this.stat(by, def, "tfl");
      }
      if (this.opts.keepPlays) this.logExtra.w = carrier.id;
      return this.gain(yards, carrier, "run", `${shortName(carrier.n)} runs for ${yardText(yards)}${by && yards < room ? ` (${shortName(by.n)})` : ""}`, !!j.oob);
    }
    if (j.k === "sack") {
      const lossYds = Math.min(Math.max(1, -j.y), this.yl);
      this.stat(QB, side, "sk");
      this.stat(QB, side, "sky", lossYds);
      if (by) {
        this.stat(by, def, "sks");
        this.stat(by, def, "tk");
        this.stat(by, def, "tfl");
      }
      this.team[def].sacks++;
      this.team[side].py -= lossYds;
      this.team[side].yds -= lossYds;
      return this.gain(-lossYds, null, "sack", `${qbName} sacked${by ? ` by ${shortName(by.n)}` : ""} for a loss of ${yardText(lossYds)}`, false);
    }
    // Passes.
    this.stat(QB, side, "pa");
    if (who) this.stat(who, side, "tg");
    if (this.opts.keepPlays) {
      if (who) this.logExtra.w = who.id;
      this.logExtra.a = j.air;
    }
    const tName = who ? shortName(who.n) : "";
    const deep = j.air >= 20 ? "deep " : "";
    if (j.k === "pass" && who) {
      const yards = Math.max(-this.yl, Math.min(room, j.y));
      this.stat(QB, side, "pc");
      this.stat(QB, side, "py", yards);
      this.stat(who, side, "rc");
      this.stat(who, side, "wy", yards);
      this.maxStat(who, side, "wl", yards);
      this.team[side].py += yards;
      this.team[side].yds += yards;
      if (by && yards < room) this.stat(by, def, "tk");
      return this.gain(yards, who, "pass", `${qbName} pass ${deep}to ${tName} for ${yardText(yards)}`, !!j.oob, QB);
    }
    if (j.k === "int") {
      const picker = by ?? DL.S[0];
      this.stat(QB, side, "int");
      this.stat(picker, def, "dint");
      this.stat(picker, def, "pd");
      this.team[side].to++;
      const spot = clamp(this.yl + Math.max(0, j.air), 1, 99);
      const ret = j.ret != null ? clamp(j.ret, 0, 100) : Math.round(clamp(this.rng.next() * 18 + this.rng.normal() * 4, 0, 100));
      const newYl = 100 - spot + ret;
      this.log("int", 0, `${qbName} pass ${deep}intended for ${tName} INTERCEPTED by ${shortName(picker?.n ?? "")}, returned ${yardText(ret)}`);
      this.tick(false);
      if (newYl >= 100) {
        this.stat(picker, def, "dtd");
        this.off = def;
        this.touchdown(def, null, null);
        return;
      }
      return this.turnover(newYl);
    }
    if (by) this.stat(by, def, "pd");
    this.log("inc", 0, j.k === "away" ? `${qbName} throws it away` : `${qbName} pass ${deep}incomplete${tName ? ` to ${tName}` : ""}${by ? ` (${shortName(by.n)})` : ""}`);
    this.advanceDown(0);
    this.tick(false);
  }

  get cOff(): SideCtx | undefined {
    return this.opts.ctx?.[this.off];
  }

  get cDef(): SideCtx | undefined {
    return this.opts.ctx?.[this.d];
  }

  /** The defensive coordinator's call for this snap (AI teams, and yours on snaps you don't call). */
  pickAiDef(): DefPlay | null {
    const cd = this.cDef;
    if (!cd) return null;
    const plan = cd.plan;
    const { down, togo } = this;
    const long = togo >= 7;
    let blitz = down === 3 ? (long ? 0.26 : 0.16) : down === 2 && long ? 0.15 : 0.1;
    blitz += book(cd, "def", 2) * 0.006 + (plan ? plan.blitz * 0.12 : 0);
    const st = this.opts.styles?.[this.d];
    if (st) blitz *= st.blitz;
    const box = clamp((togo <= 2 ? 0.3 : down === 1 ? 0.12 : 0.06) + book(cd, "def", 0) * 0.003, 0.02, 0.45);
    const mobile = A(this.L[this.off].QB, "spd") >= 85;
    let spy = mobile ? 0.12 : 0.01;
    if (plan) spy = plan.spy < 0 ? 0 : plan.spy > 0 ? (mobile ? 0.45 : 0.15) : spy;
    const lead = this.score[this.d] - this.score[this.off];
    const deep = down === 3 && togo >= 10 ? 0.42 : this.late && lead > 0 && this.clock < 300 ? 0.45 : this.yl >= 85 ? 0.03 : 0.14;
    const x = this.rng.next();
    const pres: Pressure = x < blitz ? "blitz" : x < blitz + spy ? "spy" : x < blitz + spy + box ? "box" : "four";
    const y = this.rng.next();
    const cov: Coverage = y < deep * (st?.deep ?? 1) ? "deep" : this.rng.next() < manOf(cd.man ?? 0.4, st) ? "man" : "zone";
    // Double the receiver the offense keeps feeding (smart coordinators catch on sooner).
    const feat = this.cOff?.plan?.feature[0];
    let dbl: string | undefined;
    const z = this.rng.next();
    if (feat) {
      const share = this.shareOf(feat);
      if (z < clamp((share - 0.24) * 2.5 + ((cd.iq ?? 75) - 75) * 0.008, 0, 0.45)) dbl = feat;
    } else if (down === 3 && long && z < 0.06) dbl = this.L[this.off].WR[0]?.id;
    return { cov, pres, dbl };
  }

  /** Target share of a player so far this game (after a few throws). */
  shareOf(id: string): number {
    const att = this.team[this.off].plays > 0 ? Object.entries(this.stats).reduce((t, [pid, l]) => t + (this.side[pid] === this.off ? (l.pa ?? 0) : 0), 0) : 0;
    if (att < 6) return 0.25;
    return (this.stats[id]?.tg ?? 0) / att;
  }

  /** What the defense shows before the snap: good disguise grades fake it more often. */
  disguise(d: DefPlay): DefPlay {
    const cd = this.cDef;
    const p = clamp(0.12 + (cd ? book(cd, "def", 6) * 0.01 : 0), 0.04, 0.35);
    if (this.rng.next() >= p) return d;
    const pres: Pressure = d.pres === "blitz" ? "four" : d.pres === "four" ? "blitz" : d.pres === "box" ? "four" : "four";
    const cov: Coverage = d.cov === "deep" ? "zone" : d.cov === "man" ? "zone" : "man";
    return { cov, pres, dbl: d.dbl };
  }

  spike() {
    const QB = this.L[this.off].QB;
    this.stat(QB, this.off, "pa");
    this.log("inc", 0, `${shortName(QB.n)} spikes the ball to stop the clock`);
    this.clock -= 2;
    this.ran = null;
    this.advanceDown(0);
  }

  passRate(L: Lineup): number {
    let p = TUNE.passBase;
    const { down, togo } = this;
    if (down === 1) p -= 0.04;
    if (down === 2) p += togo >= 7 ? 0.07 : togo <= 3 ? -0.12 : 0;
    if (down === 3) p = togo >= 5 ? 0.86 : togo <= 2 ? 0.42 : 0.68;
    if (down === 4) p = togo >= 3 ? 0.85 : 0.45;
    if (this.yl >= 97 && togo <= 3) p -= 0.15;
    const lead = -this.deficit;
    if (this.q >= 3 && lead <= -9) p += 0.14;
    if (this.late && lead >= 9) p -= 0.22;
    if (this.late && lead > 0 && this.clock < 300) p -= 0.18;
    if (this.halfLeft <= 120 && lead <= 0 && (this.q === 2 || this.late)) p = Math.max(p, 0.84);
    else if (this.goesForMore()) p = Math.max(p, 0.66);
    if (this.opts.wise && this.late && lead > 0 && this.halfLeft <= 120 && down <= 2) p = 0.15;
    // (A yard to go: mostly run, also late. Watched, Dec 31, 2026: nearly half were thrown, and 67 in 100 made it, the league 71.)
    if (this.opts.fourths && down === 4 && togo <= 1 && this.halfLeft > 20) p = Math.min(p, SHORT_THROWN);
    const qb = L.rating.get(L.QB.id) ?? L.QB.ovr;
    const rb = L.RB[0] ? (L.rating.get(L.RB[0].id) ?? L.RB[0].ovr) : 70;
    p += clamp((qb - rb) * 0.004, -0.06, 0.06);
    const c = this.cOff;
    if (c) {
      // Teams lean on what their playbook does best.
      const passStr = (book(c, "off", 2) + book(c, "off", 3) + book(c, "off", 4) + book(c, "off", 5)) / 4;
      const runStr = (book(c, "off", 0) + book(c, "off", 1)) / 2;
      p += clamp((passStr - runStr) * 0.003, -0.05, 0.05);
      if (c.plan) {
        p += c.plan.balance * 0.07;
        if (this.yl >= 80 && c.plan.rz === "run") p -= 0.15;
      }
    }
    return clamp(p, 0.15, 0.95);
  }

  shouldKneel(): boolean {
    if (!this.late || this.deficit >= 0) return false;
    const downsLeft = 4 - this.down + 1;
    const defTo = this.timeouts[this.d];
    // Each kneel burns ~40s unless the defense stops the clock.
    // (Wise: after the fourth the ball is theirs and the clock stands, so that one burns only the play.)
    const runs = this.opts.wise ? downsLeft - 1 : downsLeft;
    const killable = 40 * Math.max(0, runs - defTo) + 2 * Math.min(runs, defTo) + (this.opts.wise ? 4 : 0);
    return this.halfLeft <= killable && this.halfLeft > 0;
  }

  kneel() {
    const QB = this.L[this.off].QB;
    this.stat(QB, this.off, "ra");
    this.stat(QB, this.off, "ry", -1);
    // The team's rushing yards lose it too, so they stay the sum of the runners'.
    this.team[this.off].ry -= 1;
    this.team[this.off].yds -= 1;
    this.log("kneel", -1, `${shortName(QB.n)} kneels`);
    this.yl -= 1;
    this.team[this.off].plays++;
    this.advanceDown(-1);
    this.tick(true);
  }

  fgDistance() {
    return 100 - this.yl + 17;
  }

  fgRange() {
    const K = this.L[this.off].K;
    return 54 + (A(K, "kpw") - 80) * 0.3;
  }

  fourthDown(): "go" | "fg" | "punt" {
    const { togo, yl } = this;
    if (this.opts.fourths) return fourthCall({ togo, yl, q: this.q, left: this.halfLeft, behind: this.deficit, timeouts: this.timeouts[this.off], kick: this.fgDistance(), range: this.fgRange(), nerve: this.cOff?.plan?.fourth ?? this.cOff?.aggr ?? 0 }, this.rng.next());
    const deficit = this.deficit;
    const left = this.halfLeft;
    const inRange = this.fgDistance() <= this.fgRange();
    // Desperation: trailing late.
    if (this.opts.wise && this.q >= 5 && deficit > 0) return deficit <= 3 && inRange ? "fg" : "go"; // (Overtime, and they are behind: this is the last of it.)
    if (this.late && deficit > 0) {
      if (deficit <= 3 && inRange) return "fg";
      if (left < 300 || (deficit > 8 && left < 600)) return "go";
    }
    // End of first half: kick if in range.
    if (this.q === 2 && left < 30) return inRange ? "fg" : "punt";
    const aggr = this.cOff?.plan?.fourth ?? this.cOff?.aggr ?? 0;
    if (aggr > 0.5 && togo <= 1 && yl >= 30) return "go";
    if (togo <= 1 && yl >= 38) return "go";
    if (togo <= 2 && yl >= 45 && yl < 60 && this.rng.next() < 0.45 + aggr * 0.25) return "go";
    if (togo <= 2 && yl >= 60 && this.fgDistance() > 38) return "go";
    if (togo <= 4 && yl >= 64 && !inRange) return "go";
    if (togo <= 3 && yl >= 50 && yl < 64 && !inRange && this.rng.next() < 0.4) return "go";
    if (inRange) return "fg";
    return "punt";
  }

  // ------------------------------------------------ run

  runPlay(L: Lineup, U: Units, D: Units, call?: "inside" | "outside" | "qbrun") {
    const c = this.cOff;
    const cd = this.cDef;
    const r = this.rng.next();
    let qbRuns = A(L.QB, "spd") >= 82 ? 0.09 : A(L.QB, "spd") >= 76 ? 0.04 : 0.015;
    if (c) qbRuns *= 1 + book(c, "off", 7) * 0.02 + (c.plan ? c.plan.qbRun * 0.6 : 0);
    const rb1 = c?.plan?.rb1 ?? 0.64;
    let carrier: Player = r < qbRuns ? L.QB : (L.RB[r < qbRuns + rb1 * (1 - qbRuns) ? 0 : 1] ?? L.RB[0] ?? L.QB);
    if (call === "qbrun") carrier = L.QB;
    else if (call) carrier = L.RB[0] ?? L.QB;
    if (!call && this.rng.next() < 0.02 && L.WR[0]) carrier = L.WR[0];
    const skill = carrier === L.QB ? 0.4 * A(carrier, "spd") + 0.3 * A(carrier, "elu") + 0.3 * A(carrier, "acc") : 0.3 * A(carrier, "vis") + 0.25 * A(carrier, "elu") + 0.2 * A(carrier, "pow") + 0.15 * A(carrier, "acc") + 0.1 * A(carrier, "spd");
    const boxBonus = this.togo <= 2 ? 3 : 0;
    let edge = (U.runBlock - D.runStop - boxBonus) * 0.042 + (skill - 78) * 0.03;
    if (c) {
      const inside = call ? call !== "outside" : this.rng.next() >= 0.45 + (book(c, "off", 1) - book(c, "off", 0)) * 0.004;
      edge += book(c, "off", carrier === L.QB ? 7 : inside ? 0 : 1) * 0.012 + (c.fit[carrier.id] ?? 0) * 0.03;
      if (this.yl >= 80) edge += (book(c, "off", 8) - book(cd, "def", 5)) * 0.01;
    }
    if (cd) edge -= book(cd, "def", 0) * 0.008;
    edge += matchUp(this.defPlay, call ?? "inside").run + formEffect(this.offPlay?.f, call ?? "inside", this.togo).run;
    if (this.opts.keepPlays) {
      this.logExtra.w = carrier.id;
      this.logExtra.ln = call === "outside" ? (this.plays.length % 2 ? 1 : -1) : carrier === L.QB ? 0.3 : (this.plays.length % 3) * 0.3 - 0.3;
    }
    let yards: number;
    if (this.rng.next() < clamp(TUNE.stuffBase - 0.035 * edge, 0.06, 0.32)) {
      yards = -Math.round(this.rng.next() * 3);
    } else {
      yards = Math.round(TUNE.runMean + 0.9 * edge + this.rng.normal() * TUNE.runSd);
      yards = Math.max(yards, 0);
      if (this.rng.next() < clamp(TUNE.breakBase + 0.012 * edge + 0.0018 * (A(carrier, "spd") - 85), 0.01, 0.14)) {
        yards += 8 + Math.round(-Math.log(Math.max(1e-6, this.rng.next())) * (9 + (A(carrier, "spd") - 80) * 0.25));
      }
    }
    yards = Math.min(yards, 100 - this.yl);
    const side = this.off;
    const def = this.d;
    this.team[side].plays++;
    this.stat(carrier, side, "ra");
    this.stat(carrier, side, "ry", yards);
    this.maxStat(carrier, side, "rl", yards);
    this.team[side].ry += yards;
    this.team[side].yds += yards;
    const tackler = this.pickTackler(true);
    const name = shortName(carrier.n);
    // Fumble.
    if (this.rng.next() < TUNE.fumbleBase * Math.exp(-(A(carrier, "bsc", 75) - 75) * 0.04) && yards < 100 - this.yl) {
      this.yl += yards;
      const lost = this.rng.next() < 0.55;
      this.stat(tackler, def, "ff");
      if (lost) {
        this.stat(carrier, side, "fum");
        this.team[side].to++;
        this.log("fum", yards, `${name} runs for ${yardText(yards)}, FUMBLES, recovered by the defense`);
        this.tick(false);
        this.turnover(100 - this.yl);
        return;
      }
    }
    if (tackler && yards < 100 - this.yl) {
      this.stat(tackler, def, "tk");
      if (yards < 0) this.stat(tackler, def, "tfl");
    }
    this.gain(yards, carrier, "run", `${name} runs for ${yardText(yards)}${tackler && yards < 100 - this.yl ? ` (${shortName(tackler.n)})` : ""}`, this.rng.next() < 0.07);
  }

  pickTackler(run: boolean, cover?: Player): Player | undefined {
    const D = this.L[this.d];
    const r = this.rng.next();
    if (!run && cover && r < 0.55) return cover;
    if (run) {
      if (r < 0.45) return this.rng.pick(D.LB);
      if (r < 0.6) return this.rng.pick(D.S);
      if (r < 0.8) return this.rng.pick(D.IDL);
      if (r < 0.95) return this.rng.pick(D.EDGE);
      return this.rng.pick(D.CB);
    }
    if (r < 0.8) return this.rng.pick(D.S);
    return this.rng.pick(D.LB);
  }

  // ------------------------------------------------ pass

  pass(L: Lineup, U: Units, D: Units, hailMary: boolean, call?: "quick" | "medium" | "deep" | "pa" | "screen") {
    const side = this.off;
    const def = this.d;
    const QB = L.QB;
    const DL = this.L[def];
    const qbName = shortName(QB.n);
    const c = this.cOff;
    const cd = this.cDef;
    // Play action off a run game; screens to the back.
    const pa = call === "pa" || (!call && !!c && !hailMary && this.down <= 2 && this.rng.next() < 0.18 * (1 + book(c, "off", 5) * 0.02));
    const match = matchUp(this.defPlay, call ?? (pa ? "pa" : "medium"));
    const form = formEffect(this.offPlay?.f, call ?? (pa ? "pa" : "medium"), this.togo);
    this.team[side].plays++;
    const rushEdge = D.passRush - U.passBlock + (cd ? book(cd, "def", 2) * 0.05 : 0);
    const pocket = (U.qbPocket - 75) * 0.015;
    const sackP = clamp(TUNE.sackBase * Math.exp(TUNE.sackSlope * rushEdge - pocket) * (pa ? 1.12 : 1) * (call === "quick" || call === "screen" ? 0.55 : 1) * match.sack * form.sack, this.defPlay || call ? 0.008 : 0.015, this.defPlay || call ? 0.22 : 0.16);
    const pressured = this.rng.next() < clamp(TUNE.pressureBase * Math.exp(0.035 * rushEdge), 0.08, 0.45);
    // Sack.
    if (this.rng.next() < sackP) {
      const loss = Math.round(clamp(4 + this.rng.next() * 6 + this.rng.normal(), 1, 14));
      const lossYds = Math.min(loss, this.yl);
      const r = this.rng.next();
      // Credit spreads like the NFL's: edges get the most, but blitzing linebackers and DBs get some (one roll either way, so results don't change).
      const sacker = r < 0.47 ? this.rng.pick(DL.EDGE) : r < 0.77 ? this.rng.pick(DL.IDL) : r < 0.92 ? this.rng.pick(DL.LB) : this.rng.pick([...DL.S, ...DL.CB]);
      this.stat(QB, side, "sk");
      this.stat(QB, side, "sky", lossYds);
      this.stat(sacker, def, "sks");
      this.stat(sacker, def, "tk");
      this.stat(sacker, def, "tfl");
      this.team[def].sacks++;
      this.team[side].py -= lossYds;
      this.team[side].yds -= lossYds;
      if (this.rng.next() < 0.08 * Math.exp(-(Q(QB, "bsc", 70) - 70) * 0.03)) {
        this.stat(sacker, def, "ff");
        if (this.rng.next() < 0.5) {
          this.stat(QB, side, "fum");
          this.team[side].to++;
          this.yl -= lossYds;
          this.log("fum", -lossYds, `${qbName} sacked by ${shortName(sacker?.n ?? "")}, FUMBLES, recovered by the defense`);
          this.tick(false);
          if (this.yl <= 0) return this.touchdownByDefense();
          this.turnover(100 - this.yl);
          return;
        }
      }
      this.gain(-lossYds, null, "sack", `${qbName} sacked by ${shortName(sacker?.n ?? "")} for a loss of ${yardText(lossYds)}`, false);
      return;
    }
    // Scramble.
    if (pressured && !hailMary && call !== "screen" && this.rng.next() < TUNE.scrambleBase * clamp((A(QB, "spd") - 62) / 18, 0.15, 1.6) * (this.defPlay?.pres === "spy" ? 0.5 : 1)) {
      const yards = Math.min(100 - this.yl, Math.max(-1, Math.round(4 + (A(QB, "spd") - 75) * 0.15 + this.rng.normal() * 4 + (this.rng.next() < 0.08 ? 10 + this.rng.next() * 15 : 0))));
      this.stat(QB, side, "ra");
      this.stat(QB, side, "ry", yards);
      this.maxStat(QB, side, "rl", yards);
      this.team[side].ry += yards;
      this.team[side].yds += yards;
      const t = this.pickTackler(true);
      if (yards < 100 - this.yl) this.stat(t, def, "tk");
      this.gain(yards, QB, "scr", `${qbName} scrambles for ${yardText(yards)}`, this.rng.next() < 0.3);
      return;
    }
    // Throwaway under pressure.
    if (pressured && !hailMary && this.rng.next() < 0.12) {
      this.stat(QB, side, "pa");
      this.log("inc", 0, `${qbName} throws it away under pressure`);
      this.advanceDown(0);
      this.tick(false);
      return;
    }
    // Target and depth.
    const force = call === "quick" ? "s" : call === "medium" ? "m" : call === "deep" || (pa && this.rng.next() < 0.45) ? "d" : undefined;
    const wanted = this.offPlay?.t;
    const picked = call === "screen" && L.RB[0] && (!wanted || wanted === L.RB[0].id) ? { target: L.RB[0], cover: DL.LB[0], depth: "s" as const, ln: -0.4 } : this.chooseTarget(L, DL, hailMary, force, wanted);
    const { target, cover, depth } = picked;
    const doubled = this.defPlay?.dbl;
    if (this.opts.keepPlays) {
      this.logExtra.w = target.id;
      this.logExtra.ln = picked.ln;
    }
    const tName = shortName(target.n);
    const acc = depth === "s" ? Q(QB, "ths") : depth === "m" ? Q(QB, "thm") : Q(QB, "thd");
    const recWin =
      depth === "d" ? 0.45 * A(target, "spd") + 0.3 * A(target, "rte") + 0.25 * A(target, "rel") : 0.45 * A(target, "rte") + 0.3 * A(target, "rel") + 0.25 * A(target, "acc");
    const covSkill = cover ? (cover.p === "CB" ? 0.55 * A(cover, "man") + 0.25 * A(cover, "zon") + 0.2 * A(cover, "spd") : 0.6 * A(cover, "zon") + 0.25 * A(cover, "man") + 0.15 * A(cover, "spd")) : 55;
    const sep = (recWin - covSkill) * 0.01 + (depth === "d" ? -(D.coverage - 75) * 0.01 : 0);
    let lg = logit(TUNE.comp[depth]) + (acc + U.form - 76) * 0.013 + sep + (A(target, "cth") - 76) * 0.008 + (Q(QB, "awr") - 76) * 0.006;
    if (depth === "d") lg += (Q(QB, "thp") - 78) * 0.01;
    if (pressured) lg -= 0.55 - (Q(QB, "tup") - 75) * 0.01;
    if (c) {
      const area = call === "screen" ? 6 : pa ? 5 : depth === "s" ? 2 : depth === "m" ? 3 : 4;
      lg += book(c, "off", area) * 0.005 + (c.fit[target.id] ?? 0) * 0.012 + (c.fit[QB.id] ?? 0) * 0.008;
      if (this.yl >= 80) lg += (book(c, "off", 8) - book(cd, "def", 5)) * 0.006;
      if (this.halfLeft <= 120 && this.deficit >= 0 && (this.q === 2 || this.late)) lg += book(c, "off", 9) * 0.004;
    }
    if (cd) lg -= (depth === "s" ? book(cd, "def", 4) : book(cd, "def", 3)) * 0.004;
    lg += match.comp + form.comp;
    // A doubled receiver is hard to hit; everyone else has one less man on him.
    if (doubled) lg += doubled === target.id ? -0.45 : 0.07;
    if (hailMary) lg = logit(0.12);
    const pComp = sigmoid(lg);
    let pInt = TUNE.intBase[depth] * Math.exp(-(Q(QB, "awr") - 76) * 0.02 - (acc - 76) * 0.012 + (A(cover, "bsk", 60) - 70) * 0.018) * (pressured ? 1.55 : 1);
    if (cd) pInt *= 1 + book(cd, "def", 6) * 0.012;
    pInt *= match.int * (doubled && doubled === target.id ? 1.3 : 1);
    if (hailMary) pInt = 0.15;
    this.stat(QB, side, "pa");
    this.stat(target, side, "tg");
    const roll = this.rng.next();
    if (roll < pInt) {
      const picker = this.rng.next() < 0.7 && cover ? cover : this.rng.pick(DL.S);
      this.stat(QB, side, "int");
      this.stat(picker, def, "dint");
      this.stat(picker, def, "pd");
      this.team[side].to++;
      const airAt = this.yl + this.airYards(depth);
      const spot = clamp(airAt, 1, 99);
      const ret = Math.round(clamp(this.rng.next() * 18 + this.rng.normal() * 4, 0, 100));
      const newYl = 100 - spot + ret;
      this.log("int", 0, `${qbName} pass ${depth === "d" ? "deep" : "short"} intended for ${tName} INTERCEPTED by ${shortName(picker?.n ?? "")}, returned ${yardText(ret)}`);
      this.tick(false);
      if (newYl >= 100 || this.rng.next() < 0.025) {
        this.stat(picker, def, "dtd");
        this.off = def;
        this.touchdown(def, null, null);
        return;
      }
      this.turnover(newYl);
      return;
    }
    if (roll < pInt + pComp * (1 - pInt)) {
      const air = call === "screen" ? -1 - this.rng.int(3) : this.airYards(depth);
      if (this.opts.keepPlays) this.logExtra.a = air;
      let yac = this.yacYards(depth, target);
      if (call === "screen" || (c && target.p === "RB" && depth === "s")) yac = Math.round(yac * (1 + book(c, "off", 6) * 0.02) * (call === "screen" ? 1.35 * match.yac : 1));
      else yac = Math.round(yac * match.yac);
      let yards = Math.min(100 - this.yl, air + yac);
      if (hailMary) yards = 100 - this.yl;
      this.stat(QB, side, "pc");
      this.stat(QB, side, "py", yards);
      this.stat(target, side, "rc");
      this.stat(target, side, "wy", yards);
      this.maxStat(target, side, "wl", yards);
      this.team[side].py += yards;
      this.team[side].yds += yards;
      const tackler = this.pickTackler(false, cover);
      if (yards < 100 - this.yl) this.stat(tackler, def, "tk");
      // Fumble after the catch.
      if (yards < 100 - this.yl && this.rng.next() < 0.004 * Math.exp(-(A(target, "bsc", 75) - 75) * 0.04)) {
        this.yl += yards;
        this.stat(target, side, "fum");
        this.stat(tackler, def, "ff");
        this.team[side].to++;
        this.log("fum", yards, `${qbName} pass to ${tName} for ${yardText(yards)}, FUMBLES, recovered by the defense`);
        this.tick(false);
        this.turnover(100 - this.yl);
        return;
      }
      const dir = this.rng.pick(["left", "middle", "right"]);
      const depthWord = depth === "s" ? "short" : depth === "m" ? "" : "deep";
      this.gain(yards, target, "pass", `${qbName} pass ${depthWord ? `${depthWord} ` : ""}${dir} to ${tName} for ${yardText(yards)}`, this.rng.next() < 0.17, QB);
      return;
    }
    if (cover && this.rng.next() < 0.38) this.stat(cover, def, "pd");
    this.log("inc", 0, `${qbName} pass ${depth === "d" ? "deep " : ""}incomplete to ${tName}${cover ? ` (${shortName(cover.n)})` : ""}`);
    this.advanceDown(0);
    this.tick(false);
  }

  chooseTarget(L: Lineup, DL: Lineup, hailMary: boolean, force?: "s" | "m" | "d", wanted?: string): { target: Player; cover: Player | undefined; depth: "s" | "m" | "d"; ln: number } {
    const pool: { p: Player; w: number; role: "WR" | "TE" | "RB"; cover: Player | undefined; ln: number }[] = [];
    const q = (p: Player) => {
      const r = L.rating.get(p.id) ?? p.ovr;
      return (r / 80) ** 1.0;
    };
    const wrShares = [0.22, 0.18, 0.13];
    const lanes = [-1, 1, 0.6];
    L.WR.slice(0, 3).forEach((p, i) => pool.push({ p, w: (wrShares[i] ?? 0.1) * q(p), role: "WR", cover: DL.CB[i] ?? DL.S[0], ln: lanes[i] ?? 0 }));
    if (L.TE[0]) pool.push({ p: L.TE[0], w: 0.17 * q(L.TE[0]), role: "TE", cover: this.rng.next() < 0.5 ? DL.S[0] : DL.LB[0], ln: 0.3 });
    if (L.RB[0]) pool.push({ p: L.RB[0], w: 0.12 * q(L.RB[0]), role: "RB", cover: DL.LB[1] ?? DL.LB[0], ln: -0.4 });
    if (L.RB[1]) pool.push({ p: L.RB[1], w: 0.04 * q(L.RB[1]), role: "RB", cover: DL.LB[1] ?? DL.LB[0], ln: 0.4 });
    // Shadow: the defense's best corner follows the best receiver.
    if (this.cDef?.plan?.shadow && DL.CB[0]) {
      const wrs = pool.filter((x) => x.role === "WR");
      const best = [...wrs].sort((a, b) => b.p.ovr - a.p.ovr)[0];
      const onBest = wrs.find((x) => x.cover === DL.CB[0]);
      if (best && onBest && best !== onBest) [best.cover, onBest.cover] = [onBest.cover, best.cover];
    }
    if (hailMary) {
      const wr = L.WR[0] ?? pool[0]?.p ?? L.QB;
      return { target: wr, cover: DL.S[0], depth: "d", ln: 0 };
    }
    // The game plan: featured players get the ball, doubled ones less.
    const plan = this.cOff?.plan;
    if (plan) {
      plan.feature.forEach((id, i) => {
        const x = pool.find((y) => y.p.id === id);
        if (x) x.w *= (i === 0 ? 2.1 : i === 1 ? 1.6 : 1.35) * (plan.rz === "feature" && this.yl >= 80 ? 1.4 : 1);
      });
    }
    const dbl = this.defPlay?.dbl;
    if (dbl) {
      const x = pool.find((y) => y.p.id === dbl);
      if (x) x.w *= 0.45;
    }
    // The play-caller picked the receiver.
    const want = wanted ? pool.find((x) => x.p.id === wanted) : undefined;
    if (want) for (const x of pool) x.w = x === want ? 1 : 0;
    const tot = pool.reduce((t, x) => t + x.w, 0);
    let r = this.rng.next() * tot;
    let pick = pool[0];
    for (const x of pool) {
      r -= x.w;
      if (r <= 0) {
        pick = x;
        break;
      }
    }
    const chosen = pick ?? { p: L.QB, role: "WR" as const, cover: undefined, ln: 0 };
    let [s, m] = TUNE.depthShare[chosen.role] ?? [0.6, 0.27, 0.13];
    // Fast receivers and big arms go deep more; 3rd and long goes past the sticks.
    const deepTilt = ((A(chosen.p, "spd") - 85) * 0.004 + (A(L.QB, "thp") - 80) * 0.003) * (chosen.role === "RB" ? 0 : 1);
    s -= deepTilt;
    if (this.down === 3 && this.togo >= 8) {
      s -= 0.18;
      m += 0.12;
    }
    if (this.yl >= 90) {
      s += 0.15;
      m = Math.max(0, m - 0.05);
    }
    const c = this.cOff;
    if (c) s += (book(c, "off", 2) - book(c, "off", 4)) * 0.002 - (c.plan ? c.plan.deep * 0.06 : 0);
    const r2 = this.rng.next();
    const depth = force ?? (r2 < s ? "s" : r2 < s + m ? "m" : "d");
    return { target: chosen.p, cover: chosen.cover, depth: this.yl >= 85 && depth === "d" ? "m" : depth, ln: chosen.ln };
  }

  airYards(depth: "s" | "m" | "d"): number {
    const [lo, hi] = TUNE.air[depth] as [number, number];
    if (depth === "d") return Math.round(lo + -Math.log(Math.max(1e-6, this.rng.next())) * (hi - lo) * 0.7);
    return Math.round(lo + this.rng.next() * (hi - lo));
  }

  yacYards(depth: "s" | "m" | "d", r: Player): number {
    const skill = 0.4 * A(r, "yac", 70) + 0.35 * A(r, "spd") + 0.25 * A(r, "elu", 70);
    const mean = TUNE.yac[depth] * (1 + (skill - 78) * 0.015);
    let y = -Math.log(Math.max(1e-6, this.rng.next())) * Math.max(1, mean);
    if (this.rng.next() < 0.02 + (skill - 78) * 0.0015) y += 8 + this.rng.next() * 22;
    return Math.round(y);
  }

  // ------------------------------------------------ results

  /** Apply a gain from scrimmage: first downs, touchdowns, turnover on downs, clock. */
  gain(yards: number, ball: Player | null, kind: PlayKind, txt: string, oob: boolean, qb?: Player) {
    const side = this.off;
    const was3rd = this.down === 3;
    this.yl += yards;
    if (this.yl >= 100) {
      if (ball) {
        if (kind === "pass") {
          this.stat(ball, side, "wtd");
          this.stat(qb, side, "ptd");
        } else this.stat(ball, side, "rtd");
      }
      if (was3rd) {
        this.team[side].d3a++;
        this.team[side].d3c++;
      }
      this.team[side].fd++;
      this.log(kind, yards, `${txt}, TOUCHDOWN`, { td: true });
      this.tick(false);
      this.touchdown(side, ball, qb ?? null);
      return;
    }
    if (this.yl <= 0) {
      this.log("safety", yards, `${txt}, SAFETY`);
      this.tick(false);
      this.safety();
      return;
    }
    this.log(kind, yards, txt);
    this.advanceDown(yards);
    this.tick(kind !== "inc", oob);
  }

  advanceDown(yards: number) {
    const side = this.off;
    if (this.down === 3) this.team[side].d3a++;
    if (yards >= this.togo) {
      if (this.down === 3) this.team[side].d3c++;
      this.team[side].fd++;
      this.down = 1;
      this.togo = Math.min(10, 100 - this.yl);
      return;
    }
    this.togo -= yards;
    this.down++;
    if (this.down > 4) {
      this.log("turnover", 0, "Turnover on downs");
      this.turnover(100 - this.yl);
    }
  }

  turnover(newYl: number) {
    this.newPossession(this.d, newYl);
  }

  touchdown(side: 0 | 1, _ball: Player | null, _qb: Player | null) {
    this.addPoints(side, 6);
    this.off = side;
    this.ran = null;
    this.spikeNext = false;
    if (this.opts.from) {
      this.over = true;
      return;
    }
    // Extra point or two.
    const lead = this.score[side] - this.score[side === 0 ? 1 : 0];
    if (this.opts.card) return this.oneOrTwo(side);
    const goTwo = (this.late && [-2, -5, -10, 1, 5, -9, -16].includes(lead)) || (this.q >= 3 && lead === -2) || this.rng.next() < 0.035;
    if (goTwo) {
      const ok = this.rng.next() < 0.47;
      if (ok) this.addPoints(side, 2);
      this.log(ok ? "two" : "twox", 0, `Two-point try ${ok ? "is GOOD" : "fails"}`, { s: [...this.score] as [number, number] });
    } else return this.extraPoint(side);
    this.afterTry(side);
  }

  /** By the card (coach-clock.ts), or as the person says. Nobody is asked once the game is won with no time left. */
  private oneOrTwo(side: 0 | 1) {
    const lead = this.score[side] - this.score[side === 0 ? 1 : 0], his = this.opts.tries === side && side === this.snapOff && !(this.clock <= 0 && this.late && lead > 0);
    const a = his ? this.ask("two", side) : null;
    if (a === "wait") {
      this.pendingTwo = side;
      return;
    }
    delete this.given.two;
    if (a === "go") {
      // (From the five, as online: play/match.ts TRY_AT.)
      this.twoDown = side;
      [this.yl, this.down, this.togo] = [95, 1, 5];
      return;
    }
    if (a === "kick" || !goesForTwo(lead, this.q, this.clock)) return this.extraPoint(side);
    this.twoOver(side, this.rng.next() < TWO_GOOD);
  }
  /** The one down for two: played by the person, or by his coach. */
  private playTwo(side: 0 | 1) {
    const a = this.ask("off", side);
    if (a === "wait") return;
    this.given = {};
    this.twoDown = null;
    const j = parsePlayed(a);
    if (!j) return this.twoOver(side, this.rng.next() < TWO_GOOD);
    if (j.k === "int" && (j.ret ?? 0) >= 100) this.addPoints(side === 0 ? 1 : 0, 2);
    this.twoOver(side, (j.k === "run" || j.k === "pass") && (!!j.td || j.y >= 5));
  }
  private twoOver(side: 0 | 1, ok: boolean) {
    if (ok) this.addPoints(side, 2);
    this.log(ok ? "two" : "twox", 0, `Two-point try ${ok ? "is GOOD" : "fails"}`, { s: [...this.score] as [number, number] });
    this.afterTry(side);
  }

  private extraPoint(side: 0 | 1) {
    const a = this.opts.hand ? this.ask("xp", side) : null;
    if (a === "wait") {
      this.pendingTry = side;
      return;
    }
    delete this.given.xp;
    const K = this.L[side].K;
    const rolled = this.rng.next() < clamp(0.94 + (A(K, "kac") - 80) * 0.004, 0.8, 0.995);
    const block = this.blockOf("xp");
    const ok = !block && (a === "xp+" ? true : a === "xp-" ? false : rolled);
    this.stat(K, side, "xpa");
    if (ok) {
      this.stat(K, side, "xpm");
      this.addPoints(side, 1);
    }
    this.log(ok ? "xp" : "xpx", 0, `${shortName(K.n)} extra point ${ok ? "is good" : block ? `is BLOCKED${this.blocker(block.by, side)}` : "is NO GOOD"}`, { s: [...this.score] as [number, number], ...(block ? { blk: block.by } : {}) });
    this.afterTry(side);
  }

  private afterTry(side: 0 | 1) {
    if (this.overtimeScoreEnds()) return;
    if (this.clock <= 0 && (this.q === 2 || this.q >= 4)) return;
    this.kickoff(side);
  }

  /** Overtime: once the first possession is over, any score that breaks the tie ends the game. */
  overtimeScoreEnds(): boolean {
    if (!this.ot || this.otPossessions < 1 || this.score[0] === this.score[1]) return false;
    this.over = true;
    this.log("end", 0, "End of game (overtime)");
    return true;
  }

  touchdownByDefense() {
    const def = this.d;
    this.off = def;
    this.touchdown(def, null, null);
  }

  safety() {
    const def = this.d;
    this.addPoints(def, 2);
    if (this.overtimeScoreEnds()) return;
    // Free kick from the 20: the scoring team starts around its 40.
    this.newPossession(def, 40 + Math.round(this.rng.normal() * 5));
  }

  addPoints(side: 0 | 1, n: number) {
    this.score[side] += n;
    this.team[side].pts += n;
    const qi = Math.min(this.q, 5) - 1;
    const qs = this.team[side].q;
    while (qs.length <= qi) qs.push(0);
    qs[qi] = (qs[qi] ?? 0) + n;
  }

  /** A kick the person took on the meter this down: its result replaces the engine's roll (the roll is still drawn, so the rest of the game's dice don't shift). */
  private handKick: { good?: boolean; gross?: number; /** null: into the end zone. */ back?: number | null; at?: number } | null = null;

  /**
   * Is the kick that is up now blocked, and by whom? From the game's seed and where it stands, so it is known before the foot is on the ball, the same on every look and after a reload,
   * and no roll of the game's own is used up. `lost`: yards the ball rolls back from where it was kicked.
   */
  blockOf(kind: "fg" | "xp" | "punt"): { by: string; lost: number } | null {
    if (this.opts.blocks === undefined) return null;
    const seed = mixSeed(this.opts.blocks, `block:${kind}:${this.q}:${Math.round(this.clock)}:${this.down}:${Math.round(this.yl)}:${this.score.join("-")}`);
    const by = blockedBy({ kind }, seed, BLOCKERS);
    return by ? { by, lost: 1 + (seed % 8) } : null;
  }
  /** This punt is brought back: all the way? Its own roll, like the block's, and only where kicks can be blocked. */
  private get allTheWay(): boolean {
    if (this.opts.blocks === undefined || !KICK_BLOCKS.on) return false;
    return makeRng(mixSeed(this.opts.blocks, `back:${this.q}:${Math.round(this.clock)}:${Math.round(this.yl)}:${this.score.join("-")}`)).next() < PUNT_ALL_THE_WAY;
  }
  /** `ran`: how far he brought it. Written down as his team's play, as a kickoff that goes all the way is. */
  private puntBack(who: string, ran: number) {
    const side: 0 | 1 = this.off === 0 ? 1 : 0;
    this.tick(false);
    this.off = side;
    this.log("punt", 0, `${who}, returned ${yardText(ran)} for a touchdown!`, { td: true });
    this.touchdown(side, null, null);
  }
  /** The name of the man at that place (kick-unit.ts lines them up). */
  private blocker(by: string, side: 0 | 1): string {
    const l = this.L[side === 0 ? 1 : 0], p = by === "DL2" ? l.IDL[1] : by === "DL3" ? l.LB[0] : l.LB[1];
    return p ? ` by ${shortName(p.n)}` : "";
  }

  fieldGoal() {
    const side = this.off;
    const K = this.L[side].K;
    const dist = this.fgDistance();
    const center = TUNE.fgCenter + (A(K, "kac") - 80) * 0.22 + (A(K, "kpw") - 80) * 0.18;
    const p = sigmoid((center - dist) / TUNE.fgScale);
    const rolled = this.rng.next() < p;
    const block = this.blockOf("fg");
    const ok = !block && (this.handKick?.good ?? rolled);
    this.handKick = null;
    this.stat(K, side, "fga");
    if (ok) {
      this.stat(K, side, "fgm");
      this.maxStat(K, side, "fgl", dist);
      this.addPoints(side, 3);
    }
    this.log(ok ? "fg" : "fgx", 0, `${shortName(K.n)} ${dist}-yard field goal ${ok ? "is GOOD" : block ? `is BLOCKED${this.blocker(block.by, side)}` : "is NO GOOD"}`, ok ? { s: [...this.score] as [number, number] } : block ? { blk: block.by } : {});
    this.tick(false);
    if (ok) {
      if (this.overtimeScoreEnds()) return;
      if (this.clock <= 0 && (this.q === 2 || this.q >= 4)) return;
      this.kickoff(side);
    } else {
      // (Blocked, they have it where it is picked up; missed, where it was kicked from.)
      this.turnover(block ? 107 - this.yl + block.lost : Math.max(20, 100 - (this.yl - 7)));
    }
  }

  punt() {
    const side = this.off;
    const P = this.L[side].P;
    const rolledGross = Math.round(45 + (A(P, "kpw") - 80) * 0.25 + this.rng.normal() * 6);
    const gross = this.handKick?.gross ?? rolledGross, by = this.handKick, block = this.blockOf("punt");
    this.handKick = null;
    if (block) {
      this.stat(P, side, "pn");
      this.log("punt", 0, `${shortName(P.n)} punt is BLOCKED${this.blocker(block.by, side)}`, { blk: block.by });
      this.tick(false);
      // (He stands about ten yards back as it leaves his foot. Never in the end zone: that would be a score of its own.)
      this.turnover(Math.min(98, 110 - this.yl + block.lost));
      return;
    }
    if (by?.at !== undefined) {
      const net = by.back === null ? 100 - this.yl : gross;
      this.stat(P, side, "pn");
      this.stat(P, side, "pny", net);
      if (by.back && this.allTheWay) return this.puntBack(`${shortName(P.n)} punts ${yardText(net)}`, 100 - by.at + by.back);
      if (by.back !== null && by.at <= 20) this.stat(P, side, "pi20");
      this.log("punt", 0, `${shortName(P.n)} punts ${yardText(net)}${by.back === null ? ", touchback" : by.back ? `, returned ${yardText(by.back ?? 0)}` : ", fair catch"}`);
      this.tick(false);
      this.turnover(by.at);
      return;
    }
    // (His to run back: any punt that comes down in the field of play.)
    if (this.opts.returns !== undefined && !by && this.yl + gross < 100) {
      const dice = this.backDice("punt"), land = this.yl + gross, at = Math.max(1, 100 - land), seed = dice.int(0x7fffffff), side2: 0 | 1 = side === 0 ? 1 : 0;
      this.offerBack(side2, { kind: "punt", at, seed }, (a) => {
        const said = /^ret:(td|fc|\d{1,3})$/.exec(a ?? "")?.[1];
        if (said === undefined) return this.puntDown(side, P, gross);
        this.stat(P, side, "pn");
        this.stat(P, side, "pny", gross);
        const ran = said === "fc" ? 0 : said === "td" ? 100 - at : Math.min(99 - at, Number(said));
        if (said === "td") return this.puntBack(`${shortName(P.n)} punts ${yardText(gross)}`, ran);
        const end = at + ran;
        if (end <= 20) this.stat(P, side, "pi20");
        this.log("punt", 0, `${shortName(P.n)} punts ${yardText(gross)}${said === "fc" ? ", fair catch" : `, returned ${yardText(ran)}`}`);
        this.tick(false);
        this.turnover(end);
      });
      return;
    }
    this.puntDown(side, P, gross);
  }

  /** A punt as the engine rolls it from its length on. */
  private puntDown(side: 0 | 1, P: Player, gross: number) {
    let land = this.yl + gross;
    let txt: string;
    this.stat(P, side, "pn");
    if (land >= 100) {
      this.stat(P, side, "pny", 100 - this.yl);
      txt = `${shortName(P.n)} punts ${yardText(100 - this.yl)}, touchback`;
      land = 80;
    } else {
      this.stat(P, side, "pny", gross);
      const fair = this.rng.next() < 0.42 || land >= 88;
      const ret = fair ? 0 : Math.max(0, Math.round(8 + this.rng.normal() * 6 + (this.rng.next() < 0.03 ? 30 : 0)));
      if (ret && this.allTheWay) return this.puntBack(`${shortName(P.n)} punts ${yardText(gross)}`, land);
      land = Math.max(this.yl + 5, land - ret);
      if (100 - land <= 20) this.stat(P, side, "pi20");
      txt = `${shortName(P.n)} punts ${yardText(gross)}${fair ? ", fair catch" : `, returned ${yardText(ret)}`}`;
    }
    this.log("punt", 0, txt);
    this.tick(false);
    this.turnover(100 - land);
  }

  penalty(offense: boolean) {
    const side = this.off;
    const flagged = offense ? side : this.d;
    if (offense) {
      const holding = this.rng.next() < 0.55;
      const yds = Math.min(holding ? 10 : 5, Math.floor(this.yl / 2) || 1);
      this.yl -= yds;
      this.togo += yds;
      this.team[flagged].pen++;
      this.team[flagged].peny += yds;
      this.log("pen", -yds, `Penalty on the offense: ${holding ? "holding" : "false start"}, ${yardText(yds)}`);
    } else {
      const pi = this.rng.next() < 0.35;
      const yds = Math.min(pi ? 10 + this.rng.int(25) : 5, 99 - this.yl);
      this.yl += yds;
      this.team[flagged].pen++;
      this.team[flagged].peny += yds;
      const auto = pi || this.rng.next() < 0.5;
      if (auto || yds >= this.togo) {
        this.down = 1;
        this.togo = Math.min(10, 100 - this.yl);
      } else this.togo -= yds;
      this.log("pen", yds, `Penalty on the defense: ${pi ? "pass interference" : this.rng.next() < 0.5 ? "offside" : "holding"}, ${yardText(yds)}${auto ? ", automatic first down" : ""}`);
    }
    this.clock -= 2;
  }
}

const OFF_CALLS: OffCall[] = ["inside", "outside", "quick", "medium", "deep", "pa", "screen", "qbrun"];
const DEF_CALLS: DefCall[] = ["base", "blitz", "deep", "run", "spy"];
const isOffCall = (a: unknown): a is OffCall => OFF_CALLS.includes(a as OffCall);
const isDefCall = (a: unknown): a is DefCall => DEF_CALLS.includes(a as DefCall);

/**
 * How a defensive call meets an offensive one: run = run-edge points,
 * comp = completion logit, sack / int / yac = multipliers. Blitzes get home
 * but give up screens and quick throws; deep zones stop shots but give up the
 * run; stacking the box stops the run and gets burned by play action.
 */
export function defMatch(d: DefCall | null, o: OffCall | string): { run: number; comp: number; sack: number; int: number; yac: number } {
  const n = { run: 0, comp: 0, sack: 1, int: 1, yac: 1 };
  if (!d || d === "base") return n;
  const run = o === "inside" || o === "outside" || o === "qbrun";
  if (d === "blitz") {
    if (run) return { ...n, run: o === "outside" ? 0.6 : -0.2 };
    if (o === "screen") return { ...n, comp: 0.25, sack: 0.4, yac: 1.5 };
    if (o === "quick") return { ...n, comp: 0.12, sack: 0.7, yac: 1.2 };
    if (o === "deep" || o === "pa") return { ...n, comp: 0.1, sack: 1.7, int: 0.9 };
    return { ...n, sack: 1.45 };
  }
  if (d === "deep") {
    if (run) return { ...n, run: 0.7 };
    if (o === "deep") return { ...n, comp: -0.45, int: 1.4 };
    if (o === "pa") return { ...n, comp: -0.2 };
    if (o === "quick" || o === "screen") return { ...n, comp: 0.15, yac: 1.15 };
    return { ...n, comp: -0.05 };
  }
  if (d === "run") {
    if (run) return { ...n, run: -0.9 };
    if (o === "pa") return { ...n, comp: 0.35, yac: 1.3 };
    if (o === "deep") return { ...n, comp: 0.2 };
    return { ...n, comp: 0.05 };
  }
  // spy: the QB can't run
  if (o === "qbrun") return { ...n, run: -1.4 };
  if (run) return { ...n, run: 0.2 };
  return { ...n, sack: 0.85, comp: 0.05 };
}

/** How a coverage + pressure call meets an offensive concept (same units as defMatch). */
export function matchUp(d: DefPlay | null, o: OffCall | string): { run: number; comp: number; sack: number; int: number; yac: number } {
  const n = { run: 0, comp: 0, sack: 1, int: 1, yac: 1 };
  if (!d) return n;
  const run = o === "inside" || o === "outside" || o === "qbrun";
  // Coverage
  if (d.cov === "man") {
    if (o === "qbrun") n.run += 0.5;
    else if (o === "medium") n.comp -= 0.1;
    else if (o === "deep") n.comp -= 0.05;
    else if (o === "screen") n.comp += 0.1;
  } else if (d.cov === "zone") {
    if (run) n.run += 0.1;
    else if (o === "quick") n.comp += 0.08;
    else if (o === "medium") n.comp -= 0.05;
    else if (o === "deep") n.comp -= 0.1;
  } else {
    if (run) n.run += 0.6;
    else if (o === "deep") {
      n.comp -= 0.45;
      n.int *= 1.4;
    } else if (o === "pa") n.comp -= 0.2;
    else if (o === "quick" || o === "screen") {
      n.comp += 0.15;
      n.yac *= 1.15;
    } else n.comp -= 0.05;
  }
  // Pressure
  const p = d.pres === "four" ? null : d.pres === "box" ? "run" : d.pres;
  if (p) {
    const m = defMatch(p as DefCall, o);
    n.run += m.run;
    n.comp += m.comp;
    n.sack *= m.sack;
    n.int *= m.int;
    n.yac *= m.yac;
  }
  return n;
}

/** What the formation adds to a concept. Heavy sets win short yardage; empty sets throw well and can't run. */
export function formEffect(f: Formation | undefined, o: OffCall | string, togo: number): { run: number; comp: number; sack: number } {
  const n = { run: 0, comp: 0, sack: 1 };
  if (!f) return n;
  const run = o === "inside" || o === "outside" || o === "qbrun";
  if (f === "gun") {
    if (run) n.run -= o === "qbrun" ? 0 : 0.15;
    else n.comp += 0.04;
    n.sack = 0.95;
  } else if (f === "uc") {
    if (run) n.run += 0.2;
    else if (o === "pa") n.comp += 0.1;
    else if (o === "quick") n.comp -= 0.03;
    n.sack = 1.05;
  } else if (f === "pistol") {
    if (run) n.run += o === "qbrun" ? 0.25 : 0.1;
    else if (o === "pa") n.comp += 0.05;
  } else if (f === "empty") {
    if (run) n.run -= 0.8;
    else if (o === "quick" || o === "medium") n.comp += 0.1;
    else if (o === "screen") n.comp -= 0.1;
    n.sack = 1.25;
  } else {
    if (o === "inside" || o === "qbrun") n.run += 0.5 + (togo <= 2 ? 0.3 : 0);
    else if (o === "outside") n.run -= 0.1;
    else if (o === "pa") n.comp += 0.15;
    else n.comp -= 0.1;
    n.sack = 0.85;
  }
  return n;
}

export const COV_LABEL: Record<Coverage, string> = { man: "Man", zone: "Zone", deep: "Deep zone" };
export const PRES_LABEL: Record<Pressure, string> = { four: "4-man rush", blitz: "Blitz", spy: "QB spy", box: "Stacked box" };
export const defLabel = (d: DefPlay) => `${COV_LABEL[d.cov]} · ${PRES_LABEL[d.pres]}${d.dbl ? " · double" : ""}`;

export { Game };

/**
 * Simulate one game. `home` and `away` are game-day lineups (depth.ts
 * lineupFrom); the RNG decides everything else.
 */
export function simGame(home: Lineup, away: Lineup, rng: Rng, opts: SimOptions = {}): GameResult {
  return new Game(home, away, rng, opts).run();
}
