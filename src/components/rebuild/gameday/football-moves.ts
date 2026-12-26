/**
 * Which version of a move a player shows (the versions are made in scripts/athlete/football). It goes by who he is, what is
 * happening round him and a pick that changes from play to play, and never the same one twice running for one man. The
 * pick only uses things both phones in an online game know (who he is, the spot of the ball, how many moves he has made
 * this down), never Math.random. A Career player's chosen set always wins.
 */
import { fit, FOOTBALL, type Skills } from "./fit";
import { arcadeFootball, footballRows, type SetMove } from "../athlete/football-set";
import { has, likeOf } from "../athlete/packs";
export type Choice = readonly [move: string, weight: number];
/** What matters about him here. */
export interface Man {
  /** A number of his own. */
  seed: number;
  /** Pounds, and 0…99 for how he plays. */
  wt: number;
  agi: number;
  pow: number;
  /** Arcade: how good he is at everything (fit.ts). */
  sk?: Skills | undefined;
}
const mixed = (a: number, b: number) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** One of them, by weight. Every man leans to a favorite or two of his own; the last one he showed is out. */
export function choose(of: readonly Choice[], man: number | Man, when: number, last?: string): string {
  const who = typeof man === "number" ? man : man.seed;
  const sk = typeof man === "number" ? undefined : man.sk;
  const list = of.filter(([m, w]) => w > 0 && (of.length < 2 || m !== last));
  const own = list.map(([, w], i) => w * (0.55 + 0.9 * mixed(who, i * 31 + 7)) * (sk ? fit(FOOTBALL.get(list[i]![0]), sk) : 1));
  let x = mixed(who * 17 + 3, when) * own.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((x -= own[i]!) <= 0) return list[i]![0];
  return list[list.length - 1]?.[0] ?? of[0]![0];
}
const up = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));

/** Career's names for the sets → the move drawn. "" is the plain one of each. */
const JUKE: Record<string, string> = { "": "juke1", jab: "juke2", dead: "juke3", hesi: "juke5" };
const SPIN: Record<string, string> = { "": "spin1", tight: "spin2", jump: "spin3" };
const TRUCK: Record<string, string> = { "": "truck1", stiff: "stiff1" };
const DIVE: Record<string, string> = { "": "dive1", leap: "dive2" };

/** A move with the ball. `set` = the Career player's pick (undefined for everybody else). Sideways moves come back
 *  without their direction: add L or R. */
export function ballMove(kind: "juke" | "spin" | "truck" | "dive", m: Man, when: number, last: string | undefined, set: string | undefined, near: { side: boolean; goal: boolean }): string {
  const quick = up(m.agi, 66, 92);
  const strong = up(m.pow, 62, 90);
  const light = 1 - up(m.wt, 205, 245);
  // (Arcade: a lot more of each. Which one goes by who he is: the shifty have the footwork, the strong the rest.)
  if (arcadeFootball() && set === undefined) {
    if (kind === "juke") return choose([["juke1", 1], ["juke2", 0.8 + quick * 0.5], ["juke3", 0.35 + quick * 0.5], ["juke4", 0.7 + light * 0.4], ["juke5", 0.5 + quick * 0.4], ["juke6", 0.6 + quick * 0.7], ["juke7", 0.3 + quick * 0.6], ["juke8", 0.9], ["juke9", 0.3 + quick * 0.8], ["juke10", 0.3 + quick * 0.5], ["juke11", 0.25 + light * 0.6]], m, when, last);
    if (kind === "spin") return choose([["spin1", 1], ["spin2", 0.8 + strong * 0.4], ["spin3", 0.15 + light * quick * 0.8], ["spin4", 0.4 + quick * 0.5]], m, when, last);
    if (kind === "truck") return choose([["truck1", 1], ["truck2", 0.4 + strong * 0.6], ["truck3", 0.4 + strong * 0.6], ["truck4", 0.6], ["stiff1", near.side ? 0.1 : 0.6], ["stiff3", near.side ? 0.1 : 0.6], ["stiff2", near.side ? 1 : 0], ["stiff4", near.side ? 1 : 0]], m, when, last);
  }
  if (kind === "juke") return set !== undefined ? (JUKE[set] ?? "juke1") : choose([["juke1", 1], ["juke2", 0.8 + quick * 0.5], ["juke3", 0.35 + quick * 0.7], ["juke4", 0.7 + light * 0.4], ["juke5", 0.5 + quick * 0.4], ["juke6", 0.6 + quick * 0.7]], m, when, last);
  if (kind === "spin") return set !== undefined ? (SPIN[set] ?? "spin1") : choose([["spin1", 1], ["spin2", 0.8 + strong * 0.4], ["spin3", 0.15 + light * quick * 0.8]], m, when, last);
  if (kind === "dive") return set !== undefined ? (DIVE[set] ?? "dive1") : choose([["dive1", 1], ["dive2", near.goal ? 1.4 : 0.35], ["dive3", near.goal ? 0.2 : 0.8]], m, when, last);
  if (set !== undefined) return set === "stiff" && near.side ? "stiff2" : (TRUCK[set] ?? "truck1");
  return choose([["truck1", 1], ["truck2", 0.5 + strong * 0.6], ["truck3", 0.4 + strong * 0.6], ["stiff1", near.side ? 0.1 : 0.7], ["stiff2", near.side ? 1.6 : 0]], m, when, last);
}

/** Hit and still going. */
export function staggerMove(m: Man, when: number, last: string | undefined, by: { low: boolean; side: boolean }): string {
  if (by.low) return arcadeFootball() ? choose([["hurdle", 1], ["hurdle2", 0.9], ["hurdle3", 0.8]], m, when, last) : "hurdle";
  return choose([["stagger1", 1], ["stagger2", 0.9], ["stagger3", 0.7], ["stagger4", 0.9], ["stiff2", by.side ? 1.1 : 0], ["stiff1", by.side ? 0 : 0.6]], m, when, last);
}

/** The tackler who missed him, by what the runner did to him. */
export function missMove(beatBy: string, m: Man, when: number, last: string | undefined): string {
  if (/^truck/.test(beatBy)) return choose([["miss3", 1], ["miss4", 0.35]], m, when, last);
  if (/^stiff/.test(beatBy)) return "miss4";
  if (/^spin/.test(beatBy)) return choose([["miss2", 1], ["miss1", 0.6]], m, when, last);
  return choose([["miss1", 1], ["miss2", 0.8], ["miss4", 0.25]], m, when, last);
}

/** Arcade's timed moves: a tackler cleanly beaten, by what beat him. He is left lying there (Stage gets him up). */
export function beatMove(by: string, m: Man, when: number, last: string | undefined): string {
  const of: [string, number][] =
    by === "hurdle" ? [["tkWhLow", 1]] : by === "juke" ? [["tkWhSquare", 1], ["tkWhSide", 0.5]] : by === "spin" ? [["tkWhSide", 1], ["tkWhSquare", 0.5]] : [["miss4", 1], ["miss3", 0.7]];
  return choose(of, m.seed, when, last);
}
/** The big hit: from in front, from the side, or the hurdle that went wrong. From behind there is no such thing: the hardest of the others. */
export function bigHit(from: number, flipped: boolean): string {
  const a = Math.abs(from);
  return flipped ? "tkFlipOver" : a < 0.85 ? "tkHit" : a > 2.25 ? "sack1" : "tkHitSide";
}

export interface Hit {
  /** Where the tackler is from the runner's own point of view: 0 straight in front, ±π behind. */
  from: number;
  /** Yards a second. */
  runner: number;
  tackler: number;
  sack: boolean;
  /** Somebody else is right there on the other side. */
  help: boolean;
  /** And another one still (arcade). */
  more?: boolean;
  /** Arcade: how much of a load the runner is (0…1). 0 too where falling forward would look like the yard he didn't get. */
  load?: number;
  /** Arcade: a line he didn't reach is right in front of him. None of those that leave him lying a yard or two past the spot. */
  close?: boolean;
  /** Against each other: above 0 the tackler is the heavier man (pounds). */
  heavier: number;
}
/** Tackles he comes down in ahead of the spot: his hips over a yard, his helmet up to two and a half. */
const AHEAD = new Set(["tkBack1", "tkBack2", "tkBack3", "sack1", "tkTrip", "tkSide2"]);
/** How they go down together. */
export function tackleMove(h: Hit, m: Man, when: number, last: string | undefined, set: string | undefined): string {
  const a = Math.abs(h.from);
  // (A passer looks upfield and meets nearly everybody in front of him: at him the side begins sooner, or he is only ever sacked one way.)
  const where = a < (h.sack && arcadeFootball() ? 0.6 : 0.85) ? "front" : a > 2.25 ? "back" : "side";
  if (set !== undefined) {
    // His own way of tackling, from wherever he got there.
    const by: Record<string, Record<string, string[]>> = {
      wrap: { front: ["tkFront1", "tkFront4"], side: ["tkSide1", "tkSwing"], back: ["tkBack1", "tkBack3"] },
      hit: { front: ["tkFront2"], side: ["tkSide3"], back: ["sack1"] },
      "": { front: ["tkFront3"], side: ["tkSide2"], back: ["tkBack2"] },
    };
    return choose((by[set] ?? by[""]!)[where]!.map((x) => [x, 1] as const), m, when, last);
  }
  const fast = up(h.runner, 3.5, 7.5);
  const charge = up(h.tackler, 3, 7);
  const big = up(h.heavier, 0, 60);
  if (arcadeFootball()) {
    // Everybody who is there gets in on it.
    if (h.more && where !== "back") return "tkGang2";
    if (h.help && mixed(m.seed + 3, when) < 0.8) return where === "back" ? "tkGang3" : "tkGang1";
    // The big ones, when somebody is really moving.
    if (where === "side" && fast * charge > 0.25 && last !== "tkHitSide" && mixed(m.seed + 9, when) < Math.min(0.8, 0.4 * fit(FOOTBALL.get("tkHitSide"), m.sk))) return "tkHitSide";
    if (where === "front" && charge > 0.45 && last !== "tkHit" && mixed(m.seed + 9, when) < Math.min(0.8, 0.35 * fit(FOOTBALL.get("tkHit"), m.sk))) return "tkHit";
    // The rest, with the ones only arcade has. (Big men throw and drive; small ones trip and haul.)
    const down = (of: Choice[]) => choose(h.close ? of.map(([id, w]) => [id, AHEAD.has(id) ? 0 : w] as Choice) : of, m, when, last);
    if (h.sack) return down(where === "front" ? [["sack2", 1], ["tkFront4", 0.5]] : where === "side" ? [["sack3", 1], ["tkSide1", 0.5], ["tkSide3", charge * 0.6]] : [["sack1", 1], ["tkBack3", 0.6], ["tkHaul", 0.6], ["tkSling", h.close && has("tkSling", "nfl") ? 0.6 : 0]]);
    if (where === "front") return down([["rbDrag", Math.max(0, (h.load ?? 0) - 0.45) * (0.5 + fast) * 1.6 * (1 - big)], ["tkFwd", (h.load ?? 0) * (0.4 + fast) * (1 - big * 0.7)], ["tkFront1", 0.9], ["tkFront2", 0.15 + charge * 0.7], ["tkFront3", 0.25 + fast * 0.6 + (1 - big) * 0.3], ["tkFront4", 0.8 * (1 - fast)], ["tkDrive", (0.4 + big * 0.8) * (1 - fast * 0.7)], ["tkTrip", 0.15 + fast * 0.7]]);
    if (where === "side") return down([["tkSide1", 0.9], ["tkSide2", 0.3 + fast * 0.7], ["tkSide3", 0.15 + charge * 0.6 + big * 0.3], ["tkSwing", 0.7 - fast * 0.3], ["tkToss", 0.2 + big * 0.8]]);
    return down([["tkBack1", 1], ["tkBack2", fast], ["tkBack3", 1 - fast * 0.8], ["tkHaul", 1 - fast * 0.4], ["tkSling", has("tkSling", "nfl") ? 0.8 : 0]]);
  }
  if (where === "front") return choose([["tkFront1", 1], ["tkFront2", 0.15 + charge * 0.9], ["tkFront3", 0.25 + fast * 0.6 + (1 - big) * 0.3], ["tkFront4", 0.9 * (1 - fast)], ["tkGang1", h.help ? 1.3 : 0]], m, when, last);
  if (where === "side") return choose([["tkSide1", 1], ["tkSide2", 0.3 + fast * 0.8], ["tkSide3", 0.15 + charge * 0.7 + big * 0.3], ["tkSwing", 0.8 - fast * 0.3], ["tkGang1", h.help ? 0.6 : 0]], m, when, last);
  return choose([["tkBack1", 1], ["tkBack2", fast * 1.1], ["tkBack3", 1.1 - fast], ["sack1", h.sack ? 1.6 : 0.2]], m, when, last);
}

// ── catching ────────────────────────────────────────────────────────────────
/** The frame the ball lands in his hands, in every catch. */
export const CATCH_AT = 11;
/** Between which frames he puts it away. */
export const TUCK: Record<string, readonly [number, number]> = { ctChest: [16, 23], ctHigh: [17, 25], ctLow: [16, 23], ctAcross: [15, 22], ctOver: [17, 24], ctShoulder: [16, 24], ctBack: [18, 26], ctJump: [21, 28], ctClimb: [20, 27], ctOneUp: [19, 26], ctOneRun: [15, 21], ctToe: [16, 23], ctTraffic: [22, 28], ctSnatch: [14, 19], ctDive: [24, 32], ctSlide: [23, 31] };
/** Taken in one hand; only from the waist up while he runs; laid out on ground of its own. */
export const ONE_HAND = new Set(["ctOneUp", "ctOneRun"]);
export const WAIST_UP = new Set(["ctChest", "ctHigh", "ctLow", "ctAcross", "ctOver", "ctShoulder", "ctOneRun", "ctSnatch", "ctDrop1", "ctDrop2"]);
export const LAID_OUT = new Set(["ctDive", "ctSlide"]);
/** Made for a ball (or a sideline) on his left. The one-handers are made with the right hand. */
const LEFT = new Set(["ctAcross", "ctShoulder", "ctBack", "ctClimb"]);

/** How he takes this one. `from` = where the ball comes from as he sees it (0 in front, + to his right, ±π from behind);
 *  `line` = the near sideline, −1 on his left, 1 on his right. `flip` = null when either way will do. */
export function catchMove(look: string, m: Man, when: number, last: string | undefined, set: string | undefined, at: { from: number; line: number; hands: number }): { id: string; flip: boolean | null } {
  const a = Math.abs(at.from);
  const soft = up(at.hands, 72, 94);
  let id: string;
  if (set !== undefined) {
    // Career: his own way wherever it fits, the plain one of each otherwise.
    const show = set === "show" && (look === "hands" || look === "stride" || look === "onehand");
    id = show ? "ctOneRun" : (({ jump: set === "high" ? "ctJump" : "ctClimb", dive: "ctDive", toe: "ctToe", onehand: "ctOneUp", traffic: "ctTraffic", stride: "ctOver" } as Record<string, string>)[look] ?? (a < 1.1 ? "ctChest" : "ctAcross"));
  } else {
    const of: Record<string, Choice[]> = {
      jump: [["ctJump", 1], ["ctClimb", 1], ["ctOneUp", soft * 0.5], ["ctBack", a > 1.4 ? 0.9 : 0]],
      dive: [["ctDive", 1], ["ctSlide", 0.7]],
      toe: [["ctToe", 1]],
      onehand: [["ctOneUp", 1], ["ctOneRun", 1]],
      traffic: [["ctTraffic", 1], ["ctSnatch", 0.8], ["ctBack", a > 1.4 ? 0.6 : 0]],
      stride: [["ctOver", 1], ["ctShoulder", 1]],
      hands: a < 1.1 ? [["ctChest", 1], ["ctHigh", 0.8], ["ctLow", 0.5], ["ctSnatch", 0.5]] : a > 2.2 ? [["ctShoulder", 1], ["ctAcross", 0.8], ["ctHigh", 0.4]] : [["ctAcross", 1], ["ctSnatch", 0.5], ["ctShoulder", 0.5], ["ctHigh", 0.3]],
    };
    id = choose(of[look] ?? of["hands"]!, m, when, last);
  }
  if (id === "ctToe") return { id, flip: at.line > 0 };
  if (LEFT.has(id)) return { id, flip: at.from > 0 };
  if (ONE_HAND.has(id)) return { id, flip: a > 0.25 ? at.from < 0 : null };
  return { id, flip: null };
}
/** It pops up off his hands and he gets it back: now and then, more with worse hands. */
export const bobbles = (id: string, m: Man, when: number, hands: number) => (TUCK[id]?.[0] ?? 0) >= 16 && !ONE_HAND.has(id) && !LAID_OUT.has(id) && mixed(m.seed + 5, when + 11) < 0.05 + 0.14 * (1 - up(hands, 65, 92));
export const dropMove = (m: Man, when: number, last: string | undefined) => choose([["ctDrop1", 1], ["ctDrop2", 1]], m, when, last);

/** Off the line. `won` = he beat the man in his face, `held` = he was slowed by him. */
export function releaseMove(m: Man, when: number, last: string | undefined, how: "won" | "held" | "free"): string {
  if (how === "held") return "rlFire";
  return choose(how === "won" ? [["rlSwim", 1], ["rlRip", 1], ["rlJab", 0.9]] : [["rlFire", 1], ["rlJab", 0.8]], m, when, last);
}
/** A break in his route, `turn` radians round. */
export function breakMove(m: Man, when: number, last: string | undefined, turn: number): string {
  if (Math.abs(turn) > 2.3) return "brBack";
  return choose(Math.abs(turn) < 1.05 ? [["brSpeed", 1], ["brPlant", 0.6]] : [["brPlant", 1], ["brStutter", 0.7], ["brSpeed", 0.35]], m, when, last);
}

// ── standing his ground ──────────────────────────────────────────────────────
/** How he lines up. `wide` = yards from the ball, `deep` = yards off the line, `under` = the quarterback is under center. */
export function stance(role: string, side: "o" | "d", m: Man, when: number, at: { wide: number; deep: number; under: boolean; left: boolean }): { id: string; flip: boolean } {
  const pick = (of: readonly Choice[]) => choose(of, m.seed, when);
  if (role === "K") return { id: "kkReady", flip: false };
  if (side === "o") {
    if (role === "QB") return { id: at.under ? "stQbUnder" : "stQbGun", flip: false };
    // (The whole line does the same, and it goes by the spot of the ball, so it gives nothing away.)
    // (Arcade: five men, five ways, dealt out again on every spot of the ball. Run or pass has no say in it.)
    if (arcadeFootball() && role.startsWith("OL")) {
      const i = Number(role[2]);
      if (i === 2) return { id: "stOlC", flip: false };
      const line = ["stOl3", "stOl2b", "stOl3b", "stOl2"];
      return { id: line[((i > 2 ? i - 1 : i) + Math.floor(mixed(when, 41) * 4)) % 4]!, flip: at.left };
    }
    if (role.startsWith("OL")) return { id: role === "OL2" || mixed(when, 41) < 0.6 ? "stOl3" : "stOl2", flip: at.left };
    if (role === "TE" && at.wide < 7) return { id: "stOl3", flip: at.left };
    if (role === "RB" && at.deep > 1.5) return { id: pick([["stRb1", 1], ["stRb2", 0.8]]), flip: false };
    return { id: pick([["stWr1", 1], ["stWr2", 0.9], ["stWr3", 0.5]]), flip: at.left };
  }
  if (arcadeFootball() && role.startsWith("DL")) {
    // The same for the front: never two alike side by side.
    if (at.wide > 3.2 && m.wt < 285) return { id: mixed(m.seed, when) < 0.65 ? "stEdge" : "stDl3b", flip: at.left };
    return { id: ["stDl3", "stDl4", "stDl3b"][(Number(role[2] ?? 0) + Math.floor(mixed(when, 43) * 3)) % 3]!, flip: at.left };
  }
  if (role.startsWith("DL")) return { id: pick(at.wide > 3.2 && m.wt < 285 ? [["stEdge", 1], ["stDl3", 1]] : [["stDl3", 1], ["stDl4", 0.8]]), flip: at.left };
  if (role.startsWith("LB")) return { id: at.deep < 1.8 ? "stEdge" : pick([["stLb1", 1], ["stLb2", 0.9], ["stLb3", 0.8]]), flip: at.left };
  if (at.deep < 3.4) return { id: "stDb1", flip: false };
  return { id: pick(at.deep > 9 ? [["stSafety", 1], ["stDb2", 0.8], ["stLb2", 0.3]] : [["stDb2", 1], ["stDb1", 0.5]]), flip: at.left };
}
/** Something he does at the line, or null. */
export function gesture(role: string, side: "o" | "d", m: Man, when: number): string | null {
  if (role === "QB" && side === "o") return choose([["gsPoint", 1], ["gsCall", 1], ["gsLeg", 0.8], ["gsClap", 0.5]], m, when);
  if (side === "d" && /^LB1|^S1/.test(role)) return choose([["gsPoint", 1], ["gsCall", 0.6], ["gsSignal", 0.8]], m, when);
  return null;
}
/** Is this how a man is blocked on a run? */
export const runBlock = (id: string) => /Drive|Reach|Down|Climb|Seal|Shovel/.test(id);
/** Locked up with a man: how he fights him. */
export function lockMove(blocker: boolean, run: boolean, m: Man, when: number, set?: string): string {
  // (Arcade: each stays in one way of doing it for as long as he has this man, and men side by side seldom pick the same.)
  if (arcadeFootball() && !set) {
    if (blocker) return choose(run ? [["blDrive", 1], ["blReach", 0.7], ["blDown", 0.9], ["blClimb", 0.9], ["blSeal", 0.9], ["blShovel", 0.9]] : [["blSet", 1], ["blAnchor", 0.9], ["blHands", 1], ["blSink", 0.8], ["blRide", 0.8], ["blSnatch", 0.8], ["blMirror", 0.4 + up(m.agi, 50, 75) * 0.7], ["blPost", 0.9], ["blHug", 0.8]], m, when);
    return choose([["ruBull", 0.3 + up(m.pow, 65, 90) * 0.6], ["ruFight", 0.8], ["ruEdge", 0.3 + up(m.agi, 65, 88) * 0.6], ["ruLong", 0.9], ["ruPush", 0.3 + up(m.pow, 65, 90) * 0.7], ["ruDip", 0.3 + up(m.agi, 65, 88) * 0.7], ["ruSlap", 0.8], ["ruSkinny", 0.4 + up(m.agi, 60, 85) * 0.6], ["ruLift", 0.4 + up(m.pow, 65, 90) * 0.6], ["ruStutter", 0.3 + up(m.agi, 65, 88) * 0.6], ["ruClimb", 0.7]], m, when);
  }
  if (blocker) return choose(run ? [["blDrive", 1], ["blReach", 0.8], ["blAnchor", 0.2]] : [["blSet", 1], ["blAnchor", 0.8]], m, when);
  if (set === "bull") return "ruBull";
  return choose([["ruBull", 0.4 + up(m.pow, 65, 90) * 0.8], ["ruFight", 1], ["ruEdge", 0.4 + up(m.agi, 65, 88) * 0.8]], m, when);
}
const RUSH: Record<string, string> = { "": "rxRip", swim: "rxSwim", bull: "rxBull", spin: "rxSpin" };
/** How he gets off a block. */
export function rushMove(m: Man, when: number, last: string | undefined, set: string | undefined): string {
  if (set !== undefined) return RUSH[set] ?? "rxRip";
  const quick = up(m.agi, 62, 86);
  const strong = up(m.pow, 62, 88);
  return choose([["rxRip", 1], ["rxSwim", 0.5 + quick * 0.6], ["rxClub", 0.8], ["rxPull", 0.6], ["rxBull", 0.3 + strong * 0.8], ["rxSpin", 0.15 + quick * 0.6], ["rxHump", arcadeFootball() ? 0.4 + strong * 0.6 : 0], ["rxGhost", arcadeFootball() ? 0.3 + quick * 0.7 : 0], ...(arcadeFootball() ? ([["rxSlap", 0.8], ["rxDip", 0.3 + quick * 0.7], ["rxOver", 0.6], ["rxYank", 0.4 + strong * 0.5]] as [string, number][]) : [])], m, when, last);
}
export const beatenMove = (m: Man, when: number, by: string) => (by === "rxBull" ? "bxBack" : choose([["bxTurned", 1], ["bxBack", 0.4], ["bxKnee", arcadeFootball() ? 0.7 : 0], ["bxLunge", arcadeFootball() ? 0.8 : 0], ...(arcadeFootball() ? ([["bxReel", 0.8], ["bxSpun", 0.8], ["bxGrab", 0.8]] as [string, number][]) : [])], m, when));

// ── throwing ────────────────────────────────────────────────────────────────
const THROW: Record<string, string> = { "": "thOver", quick: "thQuick", sidearm: "thSide", cannon: "thDeep" };
/** `across` = yards a second to his right (− left), `back` = yards a second away from the line, `heat` = nearest rusher in yards. */
export function throwMove(m: Man, when: number, last: string | undefined, set: string | undefined, t: { kind: string; far: number; across: number; back: number; heat: number }): string {
  if (Math.abs(t.across) > 3) return t.across > 0 ? "thRunR" : "thRunL";
  if (set) return THROW[set] ?? "thOver";
  if (t.heat < 2 && (t.back > 0.8 || mixed(m.seed, when + 3) < 0.45)) return "thBack";
  if (set !== undefined) return "thOver";
  if (t.kind === "lob" || t.kind === "touch") return t.far > 24 ? choose([["thDeep", 1], ["thTouch", 0.4]], m, when) : choose([["thTouch", 1], ["thOver", 0.8]], m, when, last);
  if (t.far > 28) return "thDeep";
  return choose([["thOver", 1], ["thQuick", t.far < 12 ? 1.2 : 0.4], ["thSide", t.heat < 3.5 ? 0.8 : 0.2]], m, when, last);
}

// ── at the ball ─────────────────────────────────────────────────────────────
/** A defender's hand on a pass. `behind` = he comes from behind the receiver, `far` = yards short of it. */
export function swatMove(m: Man, when: number, last: string | undefined, set: string | undefined, at: { behind: boolean; far: number }): string {
  if (set !== undefined) return set === "two" ? "swTwo" : "swOne";
  if (at.far > 1.7) return "swDive";
  return choose(at.behind ? [["swRake", 1.4], ["swOne", 0.6]] : [["swOne", 1], ["swTwo", 0.9], ["swRake", 0.3]], m, when, last);
}

// ── after the whistle ───────────────────────────────────────────────────────
const TD: Record<string, string> = { "": "clSpike", flex: "clFlex", dance: "clShimmy", point: "clSky", salute: "clSalute" };
export function scoreMove(m: Man, when: number, last: string | undefined, set: string | undefined): string {
  if (set !== undefined) return TD[set] ?? "clSpike";
  if (arcadeFootball()) return choose([["clSpike", 1.2], ["clLeap", 1.2], ["clHammer", 0.8], ["clFlex", 0.8], ["clSky", 0.8], ["clStomp", 0.7], ["clShimmy", 0.6], ["clKnees", 0.5], ["clBow", 0.4], ["clRoar", 0.6], ["clSalute", 0.3]], m, when, last);
  return choose([["clSpike", 1.2], ["clFlex", 1], ["clShimmy", 0.8], ["clSky", 0.8], ["clSalute", 0.4], ["clBow", 0.5], ["clRoar", 0.8], ["clKnees", 0.6]], m, when, last);
}
export function cheer(m: Man, when: number, last: string | undefined, what: "score" | "stop" | "first" | "miss"): string {
  if (what === "first") return choose([["clFirst", 1.4], ["clPump", 0.8], ["clFlex", 0.4]], m, when, last);
  if (what === "miss") return choose([["frArms", 1], ["ctDrop2", 0.7]], m, when, last);
  if (what === "stop" && arcadeFootball()) return choose([["clStomp", 1.2], ["clHammer", 1.2], ["clRoar", 1], ["clFlex", 0.8], ["clLeap", 0.7]], m, when, last);
  if (what === "score" && arcadeFootball()) return choose([["clArms", 1.3], ["clLeap", 1.2], ["clPump", 0.8], ["clRoar", 0.6], ["clKnees", 0.3], ["gsClap", 0.5]], m, when, last);
  if (what === "stop") return choose([["clRoar", 1], ["clFlex", 0.8], ["clPump", 1]], m, when, last);
  return choose([["clArms", 1.3], ["clPump", 1], ["clRoar", 0.7], ["clKnees", 0.3], ["gsClap", 0.7]], m, when, last);
}
export const idle = (m: Man, when: number, tired: boolean) => choose([["idHips", arcadeFootball() ? 0.5 : 1.2], ["idStand", 1], ["idWalkOff", 0.6], ["idKnees", tired ? 0.45 : 0.12]], m, when);

/** A move he can be shown in: the set's own, or one from a pack (which stands in for itself until it has come: ready()). */
export const isFootballMove = (m: string): m is SetMove => m in footballRows() || (arcadeFootball() && likeOf(m, "nfl") !== m);
