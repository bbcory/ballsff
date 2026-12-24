/**
 * Which version of a move a player shows (the versions are made in scripts/athlete/football). It goes by who he is, what is
 * happening round him and a pick that changes from play to play, and never the same one twice running for one man. The
 * pick only uses things both phones in an online game know (who he is, the spot of the ball, how many moves he has made
 * this down), never Math.random. A Career player's chosen set always wins.
 */
import { FOOTBALL, type FootballMove } from "../athlete/football-data";

export type Choice = readonly [move: string, weight: number];
/** What matters about him here. */
export interface Man {
  /** A number of his own. */
  seed: number;
  /** Pounds, and 0…99 for how he plays. */
  wt: number;
  agi: number;
  pow: number;
}
const mixed = (a: number, b: number) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** One of them, by weight. Every man leans to a favorite or two of his own; the last one he showed is out. */
export function choose(of: readonly Choice[], who: number, when: number, last?: string): string {
  const list = of.filter(([m, w]) => w > 0 && (of.length < 2 || m !== last));
  const own = list.map(([, w], i) => w * (0.55 + 0.9 * mixed(who, i * 31 + 7)));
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
  if (kind === "juke") return set !== undefined ? (JUKE[set] ?? "juke1") : choose([["juke1", 1], ["juke2", 0.8 + quick * 0.5], ["juke3", 0.35 + quick * 0.7], ["juke4", 0.7 + light * 0.4], ["juke5", 0.5 + quick * 0.4], ["juke6", 0.6 + quick * 0.7]], m.seed, when, last);
  if (kind === "spin") return set !== undefined ? (SPIN[set] ?? "spin1") : choose([["spin1", 1], ["spin2", 0.8 + strong * 0.4], ["spin3", 0.15 + light * quick * 0.8]], m.seed, when, last);
  if (kind === "dive") return set !== undefined ? (DIVE[set] ?? "dive1") : choose([["dive1", 1], ["dive2", near.goal ? 1.4 : 0.35], ["dive3", near.goal ? 0.2 : 0.8]], m.seed, when, last);
  if (set !== undefined) return set === "stiff" && near.side ? "stiff2" : (TRUCK[set] ?? "truck1");
  return choose([["truck1", 1], ["truck2", 0.5 + strong * 0.6], ["truck3", 0.4 + strong * 0.6], ["stiff1", near.side ? 0.1 : 0.7], ["stiff2", near.side ? 1.6 : 0]], m.seed, when, last);
}

/** Hit and still going. */
export function staggerMove(m: Man, when: number, last: string | undefined, by: { low: boolean; side: boolean }): string {
  if (by.low) return "hurdle";
  return choose([["stagger1", 1], ["stagger2", 0.9], ["stagger3", 0.7], ["stagger4", 0.9], ["stiff2", by.side ? 1.1 : 0], ["stiff1", by.side ? 0 : 0.6]], m.seed, when, last);
}

/** The tackler who missed him, by what the runner did to him. */
export function missMove(beatBy: string, m: Man, when: number, last: string | undefined): string {
  if (/^truck/.test(beatBy)) return choose([["miss3", 1], ["miss4", 0.35]], m.seed, when, last);
  if (/^stiff/.test(beatBy)) return "miss4";
  if (/^spin/.test(beatBy)) return choose([["miss2", 1], ["miss1", 0.6]], m.seed, when, last);
  return choose([["miss1", 1], ["miss2", 0.8], ["miss4", 0.25]], m.seed, when, last);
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
  /** Against each other: above 0 the tackler is the heavier man (pounds). */
  heavier: number;
}
/** How they go down together. */
export function tackleMove(h: Hit, m: Man, when: number, last: string | undefined, set: string | undefined): string {
  const a = Math.abs(h.from);
  const where = a < 0.85 ? "front" : a > 2.25 ? "back" : "side";
  if (set !== undefined) {
    // His own way of tackling, from wherever he got there.
    const by: Record<string, Record<string, string[]>> = {
      wrap: { front: ["tkFront1", "tkFront4"], side: ["tkSide1", "tkSwing"], back: ["tkBack1", "tkBack3"] },
      hit: { front: ["tkFront2"], side: ["tkSide3"], back: ["sack1"] },
      "": { front: ["tkFront3"], side: ["tkSide2"], back: ["tkBack2"] },
    };
    return choose((by[set] ?? by[""]!)[where]!.map((x) => [x, 1] as const), m.seed, when, last);
  }
  const fast = up(h.runner, 3.5, 7.5);
  const charge = up(h.tackler, 3, 7);
  const big = up(h.heavier, 0, 60);
  if (where === "front") return choose([["tkFront1", 1], ["tkFront2", 0.15 + charge * 0.9], ["tkFront3", 0.25 + fast * 0.6 + (1 - big) * 0.3], ["tkFront4", 0.9 * (1 - fast)], ["tkGang1", h.help ? 1.3 : 0]], m.seed, when, last);
  if (where === "side") return choose([["tkSide1", 1], ["tkSide2", 0.3 + fast * 0.8], ["tkSide3", 0.15 + charge * 0.7 + big * 0.3], ["tkSwing", 0.8 - fast * 0.3], ["tkGang1", h.help ? 0.6 : 0]], m.seed, when, last);
  return choose([["tkBack1", 1], ["tkBack2", fast * 1.1], ["tkBack3", 1.1 - fast], ["sack1", h.sack ? 1.6 : 0.2]], m.seed, when, last);
}

export const isFootballMove = (m: string): m is FootballMove => m in FOOTBALL;
