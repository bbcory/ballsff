/**
 * Picks from the arcade catalog's packs (scripts/athlete/football/two_*.py): releases, cuts, catches, coverage and celebrations. Each gives null when
 * the switch is off or the pack isn't here yet, and football-moves.ts picks as it always has. The same rules as there: only
 * things both phones know, never Math.random, never the same one twice running for one man.
 */
import { arcadeFootball } from "../athlete/football-set";
import { has } from "../athlete/packs";
import { HANDS_AT, SWAT_AT } from "./hands-at";
import { choose, LAID_OUT, ONE_HAND, TUCK, WAIST_UP, type Choice, type Man } from "./football-moves";

export { HANDS_AT, SWAT_AT };
const up = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));
const pick = (of: readonly Choice[], m: Man, when: number, last: string | undefined) => {
  if (!arcadeFootball()) return null;
  const got = of.filter(([id, w]) => w > 0 && has(id, "nfl"));
  return got.length > 1 ? choose(got, m, when, last) : null;
};

/** Off the line. `won` = he beat the man in his face, `held` = he was slowed by him, `free` = nobody touched him. */
export function release2(m: Man, when: number, last: string | undefined, how: "won" | "held" | "free"): string | null {
  const quick = up(m.agi, 68, 92);
  const strong = up(m.wt, 200, 250);
  if (how === "held") return pick([["rlSwipe", 1], ["rlHop", 0.7 + quick * 0.4], ["rlUnder", 0.6 + strong * 0.6]], m, when, last);
  if (how === "won") return pick([["rlOver", 0.8 + strong * 0.4], ["rlUnder", 0.8 + strong * 0.4], ["rlSell", 0.7 + quick * 0.7], ["rlSwipe", 0.8], ["rlStack", 0.6]], m, when, last);
  return pick([["rlBlast", 1.2], ["rlHop", 0.5 + quick * 0.6], ["rlSkip", 0.7], ["rlSell", 0.3 + quick * 0.5]], m, when, last);
}

export interface Cut {
  /** Radians round, either way. */
  turn: number;
  /** Yards past the line. */
  deep: number;
  /** He settles there and waits for the ball. */
  sits: boolean;
  /** The second corner of a double move. */
  again: boolean;
}
/** A corner in his route. */
export function cut2(m: Man, when: number, last: string | undefined, c: Cut): string | null {
  const a = Math.abs(c.turn);
  const quick = up(m.agi, 68, 92);
  const long = c.deep > 9;
  if (c.sits && a > 1) return pick(c.deep > 10 ? [["brBrake", 1.2], ["brTurf", 0.4 + quick * 0.6], ["brCurl", 1], ["brPivot", 0.6]] : [["brHitch", 1.2], ["brCurl", 1], ["brPivot", 0.5 + quick * 0.4]], m, when, last);
  if (c.again) return pick([["brGo", 1], ["brIdle", 0.8], ["brDuck", 0.5], ["brWhip", 0.4]], m, when, last);
  if (a > 2.1) return pick([["brWhip", 1], ["brDuck", 0.8], ["brTurf", 0.8], ["brBrake", 0.6]], m, when, last);
  if (a > 1.25) return pick([["brOut", 1.1], ["brLean", 0.8], ["brClub", 0.8], ["brCross", 0.8], ["brShake", long ? 0.6 + quick * 0.5 : 0.3], ["brRock", long ? 0.3 + quick * 0.4 : 0]], m, when, last);
  return pick(long ? [["brPost", 1.1], ["brCorner", 1], ["brBound", 0.8], ["brSlant", 0.4]] : [["brSlant", 1.3], ["brChop", 0.9], ["brBound", 0.4], ["brCorner", 0.3], ["brLean", 0.5]], m, when, last);
}

/** He has got where he was going and nobody has thrown it: how he stands there, open. `long` = he has been waiting a while. Until the pack is here he
 *  stands as a receiver lines up. */
export const waitsOpen = (m: Man, when: number, long: boolean) => (has("brReady", "nfl") ? pick([["brReady", 1.4], ["brCall", long ? 1 : 0.4]], m, when, undefined) : null) ?? "stWr2";

// ── catching ────────────────────────────────────────────────────────────────
// (The ball is in his hands at CATCH_AT in every one of them, as in football-moves.ts.)
/** Between which frames each is put away. */
const AWAY: Record<string, readonly [number, number]> = {
  ctPunch: [15, 22], ctBelly: [18, 26], ctSky: [18, 26], ctPeek: [17, 25], ctLace: [18, 26], ctHip: [17, 25],
  ctPluck: [16, 24], ctUpfield: [14, 20], ctBucket: [18, 26], ctFinger: [18, 26], ctDropIn: [17, 25], ctTrap: [17, 25],
  ctThief: [18, 26], ctReachIn: [17, 24], ctFrame: [15, 22], ctStab: [18, 26], ctRake: [20, 28], ctScoop1: [19, 27],
  ctPin: [20, 28], ctRise: [23, 30], ctSplit: [23, 30], ctAbove: [23, 30], ctTurnAir: [23, 30], ctSpear: [23, 30],
  ctFade: [23, 30], ctBackHip: [18, 25], ctTap: [18, 26], ctDrag: [18, 26], ctLean1: [19, 27], ctBrace: [24, 31],
  ctMoss: [23, 30], ctPickOne: [23, 30], ctRipAway: [20, 27], ctThread: [21, 28], ctPickSky: [23, 30], ctPickCut: [16, 23], ctPickLow: [20, 28], ctDiveFar: [24, 32], ctDiveOne: [24, 32], ctSlideIn: [24, 32],
  ctLotOver: [23, 30], ctLotFence: [13, 19], ctLotPop: [15, 20],
  ctFarWide: [20, 28], ctFarLow: [20, 28], ctFarOne: [20, 28], ctTurnBack: [20, 28], ctTurnLow: [20, 28], ctOutFront: [20, 28], ctOutLow: [20, 28], ctHighBack: [23, 30], ctDiveSide: [24, 32],
};
Object.assign(TUCK, AWAY);
for (const id of ["ctStab", "ctRake", "ctScoop1", "ctPin", "ctSpear", "ctLean1", "ctDiveOne", "ctPickOne", "ctFarOne", "ctLotOver"]) ONE_HAND.add(id);
for (const id of ["ctPunch", "ctBelly", "ctSky", "ctPeek", "ctLace", "ctHip", "ctPluck", "ctUpfield", "ctBucket", "ctFinger", "ctDropIn", "ctTrap", "ctThief", "ctReachIn", "ctFrame", "ctStab", "ctRake", "ctScoop1", "ctPin"]) WAIST_UP.add(id);
for (const id of ["ctDiveFar", "ctDiveOne", "ctSlideIn", "ctDiveSide"]) LAID_OUT.add(id);
/** With his feet in by the sideline. */
const TOES = new Set(["ctToe", "ctTap", "ctDrag", "ctLean1"]);
/** What an interception is made with. */
const STEALS = new Set(["ctPickSky", "ctPickOne", "ctPickCut", "ctPickLow", "ctRise", "ctSplit", "ctAbove", "ctPunch", "ctUpfield"]);
/** Up in the air for it. */
const UP = new Set(["ctJump", "ctClimb", "ctOneUp", "ctBack", "ctMoss", "ctRise", "ctSplit", "ctAbove", "ctTurnAir", "ctSpear", "ctFade", "ctHighBack", "ctPickSky", "ctPickOne"]);
/** Made for a ball on his left. (`catchFor` goes by where the hands really are; this is for when nobody says where the ball will be.) */
const LEFT = new Set(["ctPluck", "ctUpfield", "ctFinger", "ctDropIn", "ctThief", "ctReachIn", "ctFrame", "ctTurnAir", "ctFade", "ctBackHip", "ctTurnBack"]);
/** Made for a ball on his right that takes both hands. */
const RIGHT = new Set(["ctPeek", "ctHip"]);

/** Where the ball will be as it gets to him, from where he stands and the way he faces, in his heights. `up` is left out when nobody knows. */
export interface BallAt {
  ahead: number;
  right: number;
  up?: number | undefined;
}
/** An arm finds the rest of the way by itself from this near (heights): all of those are as good as each other. */
const NEAR = 0.15;
/** One of those that come about as near as the nearest does: they take turns, the nearer the more often. */
function near<T extends { id: string; far: number }>(of: T[], m: Man, when: number, last: string | undefined): T {
  const best = Math.max(NEAR, Math.min(...of.map((c) => c.far)));
  const each = new Map<string, T>();
  for (const c of [...of].sort((a, b) => a.far - b.far)) if (c.far < best + 0.1 && !each.has(c.id)) each.set(c.id, c);
  const all = [...each.values()];
  return all.length > 1 ? each.get(choose(all.map((c) => [c.id, Math.exp(-((Math.max(0, c.far - best) / 0.07) ** 2))] as const), m, when, last))! : all[0]!;
}
/** Nobody knows how high it comes: then it comes about chest high, and a hand by the grass has to be the only one that gets there. */
const plain = (h: number, usual: number) => Math.max(0, Math.abs(h - usual) - 0.25);
/** How far a waist-up catch's hands are from their place in HANDS_AT when he runs at an angle to the way he faces: his hips and trunk lean with the run, and
 *  the higher and the further out the hands, the more they go along. `hands`: [ahead, right, up] as he holds them (right turned over for a flipped one);
 *  `angle`: from the way he faces to the way he runs, + to his right (radians); `speed`: heights a second. To add. Fitted to all 27 of them
 *  (scripts/athlete/football/hands-angle.ts); good to about 0.03. */
export function swung(hands: readonly [number, number, number], angle: number, speed: number): { ahead: number; right: number; up: number } {
  const [f, r, u] = hands;
  // (Further round than this he backs up, and his hips face the other way.)
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  const h = Math.max(-1.35, Math.min(1.35, Math.abs(a) > 1.95 ? a - Math.sign(a) * Math.PI : a));
  const k = Math.min(1, speed / 2.4);
  return { ahead: k * (h * h * (0.07 - 0.168 * u) - 0.241 * h * r), right: k * h * (0.22 * u + 0.288 * f - 0.114), up: k * (0.01 * h * h - 0.302 * h * r) };
}

/** The catches whose hands are where the ball will be, the nearest ones taking turns; `off` = how far the ball still is from those hands. */
export function catchFor(look: string, m: Man, when: number, last: string | undefined, at: { line: number; hands: number; ball: BallAt; steal?: boolean }): { id: string; flip: boolean; off: { ahead: number; right: number; up: number } } | null {
  const soft = up(at.hands, 72, 94);
  const { ahead, right, up: high } = at.ball;
  const toe = look === "toe";
  const jump = look === "jump";
  const of: { id: string; flip: boolean; off: { ahead: number; right: number; up: number }; far: number }[] = [];
  for (const [id, [f, r, h]] of Object.entries(HANDS_AT)) {
    // (`steal`: a defender's, off his own feet or in front of the man.)
    // (Park's own are picked in park-moves.ts.)
    if ((at.steal ? !STEALS.has(id) : /^ct(Pick|Lot)/.test(id)) || !has(id, "nfl")) continue;
    // (Off his feet only for one he can't get to on them; by the line only the ones that keep his feet in.)
    if (!at.steal && (LAID_OUT.has(id) !== (look === "dive") || TOES.has(id) !== toe)) continue;
    // (Up in the air when it is that kind of ball, or known to be that high; and no jump ball is taken down by his knees.)
    if (UP.has(id) ? !jump && (high ?? 0) < 1.1 : jump && high === undefined) continue;
    for (const flip of [false, true]) {
      if (toe && flip !== (id === "ctLean1" ? at.line < 0 : at.line > 0)) continue;
      const off = { ahead: ahead - f, right: right - (flip ? -r : r), up: high === undefined ? 0 : high - h };
      // (One hand is for good hands, or for when nothing else gets there.)
      of.push({ id, flip, off, far: Math.hypot(off.ahead, off.right, off.up) + (ONE_HAND.has(id) ? 0.12 * (1 - soft) : 0) + (high === undefined && !jump && look !== "dive" ? plain(h, 0.7) : 0) });
    }
  }
  if (!of.length) return null;
  const c = near(of, m, when, last);
  return { id: c.id, flip: c.flip, off: c.off };
}

/** How he takes this one: `look`, `from`, `line`, `hands` and `flip` as catchMove has them; `over` = somebody is right on him. Null: catchMove picks. */
export function catch2(look: string, m: Man, when: number, last: string | undefined, at: { from: number; line: number; hands: number; over?: boolean }): { id: string; flip: boolean | null } | null {
  const a = Math.abs(at.from);
  const soft = up(at.hands, 72, 94);
  const back = a > 1.9;
  const of: Record<string, Choice[]> = {
    jump: [["ctMoss", at.over ? 1.3 : 0], ["ctRise", 1], ["ctSplit", 0.9], ["ctAbove", 1], ["ctTurnAir", back ? 0.9 : 0.4], ["ctSpear", soft * 0.6], ["ctFade", back ? 1 : 0], ["ctJump", 0.6], ["ctClimb", 0.6]],
    dive: [["ctDiveFar", 1], ["ctDiveOne", 0.3 + soft * 0.6], ["ctSlideIn", 0.7], ["ctDive", 0.5]],
    toe: [["ctTap", 1], ["ctDrag", 1], ["ctLean1", 0.3 + soft * 0.5], ["ctToe", 0.6]],
    onehand: [["ctStab", 1], ["ctRake", back ? 0.9 : 0.3], ["ctScoop1", 0.6], ["ctFarOne", 0.6], ["ctPin", 0.5], ["ctSpear", 0.8], ["ctOneRun", 0.6]],
    traffic: [["ctBrace", 1.2], ["ctRipAway", 1], ["ctThread", 0.8], ["ctBackHip", back ? 0.5 : 0], ["ctTraffic", 0.6]],
    stride: [["ctBucket", 1], ["ctFinger", 1], ["ctDropIn", 0.7], ["ctTrap", 0.4 + (1 - soft) * 0.4], ["ctOver", 0.6], ["ctShoulder", 0.6]],
    hands: a < 1.1
      ? [["ctPunch", 1], ["ctBelly", 0.5 + (1 - soft) * 0.5], ["ctSky", 0.6], ["ctLace", 0.4], ["ctPeek", 0.5], ["ctHip", 0.3], ["ctUpfield", 0.6], ["ctChest", 0.7]]
      : back
        ? [["ctFinger", 0.9], ["ctDropIn", 0.8], ["ctThief", 0.7], ["ctTurnBack", 0.5], ["ctBackHip", 0.4], ["ctShoulder", 0.6]]
        : [["ctPluck", 1], ["ctFrame", 1], ["ctReachIn", 0.6], ["ctUpfield", 0.8], ["ctThief", 0.4], ["ctAcross", 0.6]],
  };
  const id = pick(of[look] ?? of["hands"]!, m, when, last);
  if (!id) return null;
  if (id === "ctTap" || id === "ctDrag" || id === "ctToe") return { id, flip: at.line > 0 };
  // (His right hand reaches out over a line on his right.)
  if (id === "ctLean1") return { id, flip: at.line < 0 };
  if (LEFT.has(id) || id === "ctAcross" || id === "ctShoulder" || id === "ctClimb") return { id, flip: a > 0.12 ? at.from > 0 : null };
  if (RIGHT.has(id) || ONE_HAND.has(id)) return { id, flip: a > 0.25 ? at.from < 0 : null };
  return { id, flip: null };
}
/** It was there and he hasn't got it. */
export const drop2 = (m: Man, when: number, last: string | undefined) => pick([["ctKneel", 0.7], ["ctStare", 1], ["ctSwing", 0.9], ["ctDrop1", 0.8], ["ctDrop2", 0.8]], m, when, last);

// ── coverage ────────────────────────────────────────────────────────────────
/** Only from the waist up: his legs go on covering. */
export const COVER_TOP = new Set(["cvFlip", "cvWhip", "cvBreak", "cvPointBall", "cvPunch", "cvClaw"]);
/** Cuts the game doesn't carry him through the way they were drawn: his own legs run under them, and only when he stands are they the move's. */
export const CUT_TOP = new Set(["brChop", "brBrake", "brGo"]);
/** An interception: the ball is his. `high` = it came to him above his head. */
export const pick2 = (m: Man, when: number, last: string | undefined, high: boolean) => pick(high ? [["ctPickSky", 1.4], ["ctPickOne", 0.25], ["ctRise", 0.6], ["ctSplit", 0.5], ["ctAbove", 0.6]] : [["ctPickCut", 1.4], ["ctPickLow", 0.6], ["ctPunch", 0.4], ["ctUpfield", 0.4]], m, when, last);
/** A hand on a pass: `behind`, `far` as swatMove has them. */
export function swat2(m: Man, when: number, last: string | undefined, at: { behind: boolean; far: number }): string | null {
  if (at.far > 1.7) return pick([["swFly", 1], ["swTip", 0.7], ["swDive", 0.6]], m, when, last);
  return pick(at.behind ? [["swHook", 1.3], ["swUp", 0.7], ["swRake", 0.7]] : [["swUp", 1], ["swSpike", 0.8], ["swJab", 0.9], ["swHack", 0.8], ["swTip", 0.4], ["swTwo", 0.4]], m, when, last);
}
/** The hand on a pass that goes through where the ball will be. `left` = seconds until it is there: one he has no time for is not picked. `at` = seconds
 *  into the move that his palm meets it, so it has to begin that long before; `off` as in `catchFor`. `dive` = he may leave his feet. */
export function swatFor(m: Man, when: number, last: string | undefined, at: { ball: BallAt; left: number; dive?: boolean }): { id: string; flip: boolean; at: number; off: { ahead: number; right: number; up: number } } | null {
  const { ahead, right, up: high } = at.ball;
  const of: { id: string; flip: boolean; at: number; off: { ahead: number; right: number; up: number }; far: number }[] = [];
  for (const [id, [f, r, h, frame]] of Object.entries(SWAT_AT)) {
    if (!has(id, "nfl") || (!at.dive && (id === "swDive" || id === "swFly"))) continue;
    // (Up to a tenth of a second of the wind-up may be left out.)
    const late = Math.max(0, frame / 30 - 0.1 - at.left);
    for (const flip of [false, true]) {
      const off = { ahead: ahead - f, right: right - (flip ? -r : r), up: high === undefined ? 0 : high - h };
      of.push({ id, flip, at: frame / 30, off, far: Math.hypot(off.ahead, off.right, off.up) + late * 4 + (high === undefined ? plain(h, 1.1) * 0.5 : 0) });
    }
  }
  if (!of.length) return null;
  const c = near(of, m, when, last);
  return { id: c.id, flip: c.flip, at: c.at, off: c.off };
}
/** At the ball in a runner's arm. */
export const strip2 = (m: Man, when: number, last: string | undefined, behind: boolean) => pick(behind ? [["cvClaw", 1.2], ["cvPunch", 0.8]] : [["cvPunch", 1.3], ["cvClaw", 0.4]], m, when, last);
/** Hands on the man across from him as he comes off the line. */
export const press2 = (m: Man, when: number, last: string | undefined) => pick([["cvJam", 1.1], ["cvStab", 1], ["cvRide", 0.6]], m, when, last);
/** Out of his backpedal and running (`turn` = to his left by how much), or off his man as the ball is thrown his way. */
export const turn2 = (m: Man, when: number, last: string | undefined, thrown: boolean) => pick(thrown ? [["cvBreak", 1.4], ["cvPointBall", 0.7]] : [["cvFlip", 1.3], ["cvWhip", 0.6]], m, when, last);
/** Beaten by a move. */
export const lost2 = (m: Man, when: number, last: string | undefined) => pick([["cvSpun", 1], ["dbLost", 0.8]], m, when, last);

// ── after the whistle ───────────────────────────────────────────────────────
/** He has scored. (A Career player's own celebration never comes here.) */
export function score2(m: Man, when: number, last: string | undefined): string | null {
  if (m.wt > 275) return pick([["clBelly", 1.2], ["clTwoStep", 1.2], ["clStirring", 1], ["clLift", 0.8], ["clDrum", 0.5], ["clSpike", 0.8]], m, when, last);
  const light = 1 - up(m.wt, 205, 245);
  return pick([["clSpike", 1.4], ["clKneeSlide", 0.9], ["clGuitar", 0.9], ["clSurf", 0.8], ["clLift", 0.4 + (1 - light) * 0.6], ["clRobot", 0.8], ["clWave", 0.7], ["clDust", 0.8], ["clHeel", 0.3 + light * 0.6], ["clStar", 0.9], ["clFan", 0.6], ["clDrum", 0.6], ["clPose", 0.7], ["clPlane", 0.4], ["clLeap", 0.6], ["clStomp", 0.4]], m, when, last);
}
/** Something to be glad about: his side scored, he stopped them (`took` = he has the ball they threw), he moved the chains. */
export function cheer2(m: Man, when: number, last: string | undefined, what: "score" | "stop" | "first" | "miss", took: boolean): string | null {
  const big = m.wt > 275;
  if (what === "miss") return null;
  if (what === "first") return pick([["clChop", 1.2], ["clTurnPoint", 0.8], ["clGlide", 0.9], ["clFirst", 1], ["clPump", 0.4]], m, when, last);
  if (what === "stop" && took) return pick([["clEar", 1.1], ["clPlane", 1], ["clHush", 1], ["clNoNo", 0.7], ["clHammer", 0.4]], m, when, last);
  if (what === "stop") return pick([["clBeat", 1.1], ["clNoNo", big ? 0.4 : 1], ["clAxe", 1], ["clBox", big ? 0.4 : 0.9], ["clSweep", 0.7], ["clBell", 0.7], ["clStomp", 0.6], ["clHammer", 0.6], ["clStirring", big ? 0.7 : 0]], m, when, last);
  return pick([["clArms", 1], ["clBell", 0.6], ["clBeat", 0.5], ["clStar", 0.4], ["clLeap", 0.9], ["clPump", 0.6], ["clTwoStep", big ? 1 : 0], ["clBelly", big ? 0.8 : 0], ["clDrum", 0.4], ["gsClap", 0.4]], m, when, last);
}
/** Two at once, face to face: how far apart they stand and how far each is to his own left of the line between them (heights;
 *  measured where hands, chests and hips meet). */
export const DUO: Record<string, readonly [gap: number, side: number]> = { clBump: [0.26, 0], clHighFive: [0.52, 0.12], clLowFive: [0.62, 0.06], clHip: [0.56, 0], clHug: [0.36, 0.04], clGuitar: [0.84, 0], clRobot: [0.84, 0], clDrum: [0.84, 0], clSurf: [0.84, 0], clWave: [0.84, 0] };
/** (After a touchdown also five where neither touches the other: face to face, a stride apart, the same dance in step.) */
export const duo2 = (m: Man, when: number, last: string | undefined, td = false) =>
  pick([
    ["clBump", 1.2], ["clHighFive", 1.2], ["clLowFive", 0.8], ["clHip", 0.8], ["clHug", 0.8],
    ...(td ? ([["clGuitar", 0.7], ["clRobot", 0.7], ["clDrum", 0.6], ["clSurf", 0.6], ["clWave", 0.6]] as [string, number][]) : []),
  ], m, when, last);
