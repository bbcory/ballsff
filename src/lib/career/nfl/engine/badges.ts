/**
 * Career · Football · badges. About 40 skill badges in five rarities, plus the 13 signature abilities the game
 * engine already had (rebuild/play/stars.ts) as heat-up badges. Character badges belong to the shared core.
 *
 * Every skill badge is ONE number in the game engine (a "perk", read by rebuild/play/sim.ts `pk`), and each rarity
 * is one exact value of it. `PERKS` below says what each perk does and where. A badge is earned by doing its own job
 * in games (`feats`, counted by down.ts), needs the ratings (and sometimes the body) for each rarity, and only works
 * when it is in his loadout. Real players get theirs worked out from their ratings (`badgesOf`), best five.
 */
import { BREAK } from "@/lib/rebuild/play/sim";
import { ABILITY, type Ability } from "@/lib/rebuild/play/stars";
import { wornTier } from "../../badge-points";
import { carried } from "../../pie";
import { badgeSlice, bodyOf, SKILL } from "./slices";
import type { Player } from "@/lib/rebuild/types";
import type { AbilityEffect, BadgeDef, Body, CareerPlayer, CareerPos, FootballPos, Ratings, Tier } from "../../contract";

type V5 = [number, number, number, number, number];
type BodyNeed = NonNullable<BadgeDef["tiers"][number]["body"]>;

/** What each perk is, in the engine's own terms. The numbers in a badge's five rarities are values of these. */
export const PERKS: Record<string, string> = {
  pressAcc: "share of the accuracy lost under pressure that he keeps",
  moveAcc: "share of the accuracy lost throwing on the move that he keeps",
  deepAcc: "less scatter on throws of 20 yards and more (share)",
  shortAcc: "less scatter on throws under 10 yards (share)",
  window: "added to the catch odds of his contested throws, at full tightness",
  scramble: "faster as a quarterback who has taken off (share of top speed)",
  juke: "added to the chance a tackler misses during his juke",
  spin: "added to the chance a tackler misses during his spin",
  truck: "added to the chance a tackler misses when he lowers the shoulder",
  stiff: "taken off every tackler's chance to bring him down",
  secure: "share of his fumbles that don't happen",
  breakaway: "faster once he has run for more than a second (share of top speed)",
  fallFwd: "yards added when he is tackled",
  hands: "added to the catch odds of a ball nobody is contesting",
  contest: "added to the catch odds of a contested ball, at full tightness",
  possession: "added to the catch odds of a contested ball under 10 yards",
  sideline: "added to the catch odds of a contested ball within 3.5 yards of the sideline",
  route: "added to his side of the battle at each break in his route",
  release: "added to his side of the battle with a pressing corner at the snap",
  yac: "share of his speed kept through the catch",
  pblock: "seconds longer his pass block holds",
  rblock: "seconds longer his run block holds",
  rushWin: "seconds sooner he beats his blocker",
  shed: "seconds sooner he gets off any block",
  tackle: "added to his chance to make the tackle",
  bigHit: "more fumbles forced by his tackles (share)",
  cover: "added to his side of the battle at each break by the man he is covering",
  recover: "share of the time he would have been beaten that he gets back",
  react: "quicker to break on a throw (share of his reaction time)",
  press: "added to his side of the battle when he presses at the snap",
  picks: "more of his chances at an interception come off (share)",
  breakup: "taken off the catch odds of a ball he is contesting, at full tightness",
  burst: "added to his acceleration (yards a second, each second)",
};

interface Spec {
  id: string;
  name: string;
  group: string;
  note: string;
  earn: string;
  positions: FootballPos[];
  perk: string;
  vals: V5;
  /** How a rarity's number reads to a person. */
  say: (v: number) => string;
  /** The rating that gates it, then one that has to be within 10 of the same mark. */
  attrs: [string, string?];
  body?: (tier: number) => BodyNeed | undefined;
  /** Things he does that fill it (down.ts feats) and what each is worth. */
  feats: Record<string, number>;
  /** Never on a real player: they keep the badges they always had. */
  mine?: true;
}

const pct = (what: string) => (v: number) => `${v < 0.1 ? Math.round(v * 1000) / 10 : Math.round(v * 100)}% ${what}`;
const pts = (what: string) => (v: number) => `+${Math.round(v * 1000) / 10} points ${what}`;
const secs = (what: string) => (v: number) => `${v.toFixed(2)} seconds ${what}`;
const OFF_BALL: FootballPos[] = ["RB", "WR", "TE"];
const RUNNERS: FootballPos[] = ["QB", "RB", "WR", "TE"];
const FRONT: FootballPos[] = ["EDGE", "LB"];
const BACK: FootballPos[] = ["CB", "S", "LB"];
const ALL_D: FootballPos[] = ["EDGE", "LB", "CB", "S"];

const SPECS: Spec[] = [
  // ---- Passing
  { id: "poise", name: "Pocket Poise", group: "Passing", note: "Stays accurate with a rusher in his face.", earn: "Complete passes under pressure", positions: ["QB"], perk: "pressAcc", vals: [0.1, 0.18, 0.26, 0.34, 0.45], say: pct("of the accuracy lost under pressure kept"), attrs: ["tup", "awr"], feats: { "pass.pressure": 3 } },
  { id: "deepball", name: "Deep Ball", group: "Passing", note: "Long throws land where he wants them.", earn: "Complete throws of 20 yards and more", positions: ["QB"], perk: "deepAcc", vals: [0.06, 0.1, 0.14, 0.19, 0.25], say: pct("less scatter on deep throws"), attrs: ["thd", "thp"], feats: { "pass.deep": 3 } },
  { id: "dart", name: "Dart", group: "Passing", note: "Short throws land closer.", earn: "Complete short throws", positions: ["QB"], perk: "shortAcc", vals: [0.06, 0.1, 0.14, 0.19, 0.25], say: pct("less scatter on short throws"), attrs: ["ths"], feats: { "pass.short": 1 } },
  { id: "onthemove", name: "On the Move", group: "Passing", note: "Accurate rolling out and on the run.", earn: "Complete throws on the move", positions: ["QB"], perk: "moveAcc", vals: [0.12, 0.2, 0.3, 0.4, 0.55], say: pct("of the accuracy lost on the move kept"), attrs: ["tor", "agi"], feats: { "pass.move": 3 } },
  { id: "window", name: "Tight Window", group: "Passing", note: "Fits the ball in where there isn't room.", earn: "Complete contested throws", positions: ["QB"], perk: "window", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on his contested throws"), attrs: ["thm", "ths"], feats: { "pass.tight": 2, "placed.2": 2 } },
  { id: "houdini", name: "Houdini", group: "Passing", note: "A step faster once he tucks it and runs.", earn: "Scramble for 8 yards and more", positions: ["QB"], perk: "scramble", vals: [0.012, 0.02, 0.03, 0.04, 0.055], say: pct("faster scrambling"), attrs: ["spd", "elu"], feats: { "qb.scramble": 3 } },
  // ---- Ball carrier
  { id: "juke", name: "Juke Box", group: "Ball carrier", note: "His juke leaves more tacklers grabbing air.", earn: "Make tacklers miss with a juke", positions: RUNNERS, perk: "juke", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on a juke"), attrs: ["elu", "agi"], feats: { "move.juke": 0.5, "move.ankles": 2 } },
  { id: "spin", name: "Spin Cycle", group: "Ball carrier", note: "Spins out of more tackles.", earn: "Spin out of tackles", positions: RUNNERS, perk: "spin", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on a spin"), attrs: ["agi", "elu"], feats: { "move.spin": 1 } },
  { id: "truck", name: "Truck Stick", group: "Ball carrier", note: "Runs through more tacklers with the shoulder down.", earn: "Run through tacklers", positions: ["RB"], perk: "truck", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("lowering the shoulder"), attrs: ["pow", "str"], body: (t) => (t >= 3 ? { minWt: 215 } : undefined), feats: { "move.truck": 1, "run.broken": 1 } },
  { id: "stiff", name: "Stiff Arm", group: "Ball carrier", note: "Every tackler has a harder time getting him down.", earn: "Break tackles", positions: ["RB", "WR", "TE"], perk: "stiff", vals: [0.008, 0.014, 0.02, 0.027, 0.035], say: pts("off every tackle against him"), attrs: ["str"], feats: { "run.broken": 2 } },
  { id: "vault", name: "The Vault", group: "Ball carrier", note: "Fumbles less.", earn: "Carry and catch without fumbling", positions: RUNNERS, perk: "secure", vals: [0.12, 0.2, 0.3, 0.4, 0.55], say: pct("fewer fumbles"), attrs: ["bsc"], feats: { touch: 0.25 } },
  { id: "breakaway", name: "Breakaway", group: "Ball carrier", note: "Pulls away once he's in the open field.", earn: "Runs and catches of 20 yards and more", positions: ["RB", "WR"], perk: "breakaway", vals: [0.006, 0.01, 0.015, 0.02, 0.028], say: pct("faster in the open field"), attrs: ["spd", "acc"], body: (t) => (t >= 4 ? { maxWt: 225 } : undefined), feats: { "run.breakaway": 4, "run.long": 1, "rec.yac": 1 } },
  { id: "fallforward", name: "Fall Forward", group: "Ball carrier", note: "Falls forward for a little more.", earn: "Convert short yardage", positions: ["RB"], perk: "fallFwd", vals: [0.2, 0.35, 0.5, 0.7, 0.95], say: (v) => `+${v.toFixed(2)} yards when tackled`, attrs: ["pow", "str"], body: (t) => (t >= 3 ? { minWt: 210 } : undefined), feats: { "run.short": 3, touch: 0.1 } },
  // ---- Receiving
  { id: "hands", name: "Sure Hands", group: "Receiving", note: "Catches the ones he should.", earn: "Catch passes", positions: OFF_BALL, perk: "hands", vals: [0.003, 0.005, 0.008, 0.011, 0.015], say: pts("on an open catch"), attrs: ["cth"], feats: { "rec.catch": 1 } },
  { id: "contested", name: "Mine", group: "Receiving", note: "Wins the ball with a defender on him.", earn: "Win contested catches", positions: ["WR", "TE"], perk: "contest", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on a contested catch"), attrs: ["cit", "cth"], body: (t) => (t >= 4 ? { minHt: 73 } : undefined), feats: { "rec.tough": 3 } },
  { id: "chains", name: "Chain Mover", group: "Receiving", note: "Holds on over the middle and underneath.", earn: "Catch short passes in traffic", positions: OFF_BALL, perk: "possession", vals: [0.02, 0.03, 0.045, 0.06, 0.08], say: pts("on a short contested catch"), attrs: ["cth", "awr"], feats: { "catch.traffic": 3, "rec.catch": 0.3 } },
  { id: "toes", name: "Toe Drag", group: "Receiving", note: "Finds a way to stay in bounds.", earn: "Make catches on the sideline", positions: ["WR", "TE"], perk: "sideline", vals: [0.03, 0.05, 0.07, 0.09, 0.12], say: pts("on a sideline catch"), attrs: ["agi", "cth"], feats: { "catch.toe": 4 } },
  { id: "route", name: "Route Technician", group: "Receiving", note: "Sharper breaks, more room.", earn: "Hit your cuts and win your breaks", positions: OFF_BALL, perk: "route", vals: [0.08, 0.14, 0.2, 0.27, 0.36], say: (v) => `+${v.toFixed(2)} at every break`, attrs: ["rte", "agi"], feats: { "rec.cut": 1, "rec.shook": 3, "rec.open": 0.5 } },
  { id: "release", name: "Off the Line", group: "Receiving", note: "Beats the jam at the snap.", earn: "Get open against man coverage", positions: ["WR"], perk: "release", vals: [0.1, 0.17, 0.25, 0.33, 0.45], say: (v) => `+${v.toFixed(2)} against press`, attrs: ["rel", "str"], feats: { "rec.open": 1, "rec.shook": 1 } },
  { id: "yac", name: "Yards After", group: "Receiving", note: "Catches it running.", earn: "Gain 8 yards and more after the catch", positions: OFF_BALL, perk: "yac", vals: [0.03, 0.05, 0.08, 0.11, 0.15], say: pct("more speed kept through the catch"), attrs: ["yac", "acc"], feats: { "rec.yac": 3 } },
  // ---- Blocking
  { id: "passpro", name: "Bodyguard", group: "Blocking", note: "The rusher he picks up stays picked up.", earn: "Pick up rushers in pass protection", positions: ["RB", "TE"], perk: "pblock", vals: [0.08, 0.14, 0.2, 0.28, 0.38], say: secs("longer on a pass block"), attrs: ["pbk", "str"], feats: { "blk.pass": 3 } },
  { id: "leadblock", name: "Road Grader", group: "Blocking", note: "His block on a run play holds.", earn: "Hold blocks on run plays", positions: ["TE"], perk: "rblock", vals: [0.08, 0.14, 0.2, 0.28, 0.38], say: secs("longer on a run block"), attrs: ["rbk", "str"], feats: { "blk.run": 2 } },
  // ---- Pass rush
  { id: "speedrush", name: "First Step", group: "Pass rush", note: "Around the blocker before he's set.", earn: "Beat your blocker with speed", positions: FRONT, perk: "rushWin", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner past his blocker"), attrs: ["prf", "acc"], body: (t) => (t >= 4 ? { maxWt: 270 } : undefined), feats: { "def.pressure": 1, "def.sack": 3 } },
  { id: "bullrush", name: "Bull Rush", group: "Pass rush", note: "Drives the blocker into the quarterback's lap.", earn: "Beat your blocker with power", positions: ["EDGE"], perk: "rushWin", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner past his blocker"), attrs: ["prp", "str"], body: (t) => (t >= 3 ? { minWt: 250 } : undefined), feats: { "def.pressure": 1, "def.sack": 3 } },
  { id: "blitzer", name: "Heat Seeker", group: "Pass rush", note: "Gets off the block when he's sent.", earn: "Get home on a blitz", positions: ["LB", "S", "CB"], perk: "shed", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner off a block"), attrs: ["bli", "acc"], feats: { "def.sack": 4, "def.pressure": 2 } },
  // ---- Run defense
  { id: "tackler", name: "Sure Tackler", group: "Run defense", note: "Wraps up and finishes.", earn: "Make tackles", positions: ALL_D, perk: "tackle", vals: [0.01, 0.018, 0.026, 0.035, 0.045], say: pts("on every tackle"), attrs: ["tak"], feats: { "def.tackle": 1 } },
  { id: "shed", name: "Block Shedder", group: "Run defense", note: "Gets off blocks sooner.", earn: "Tackles at or behind the line", positions: FRONT, perk: "shed", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner off a block"), attrs: ["rsh", "str"], feats: { "def.tfl": 3, "def.tackle": 0.4 } },
  { id: "bighit", name: "Hit Stick", group: "Run defense", note: "The ball comes out when he arrives.", earn: "Force fumbles", positions: ["LB", "S", "EDGE"], perk: "bigHit", vals: [0.15, 0.25, 0.4, 0.55, 0.75], say: pct("more forced fumbles"), attrs: ["tak", "str"], body: (t) => (t >= 3 ? { minWt: 205 } : undefined), feats: { "def.ff": 8, "def.tackle": 0.3 } },
  // ---- Coverage
  { id: "lockdown", name: "Glue", group: "Coverage", note: "Stays in his man's pocket through the break.", earn: "Blanket your man", positions: BACK, perk: "cover", vals: [0.08, 0.14, 0.2, 0.27, 0.36], say: (v) => `+${v.toFixed(2)} at every break against him`, attrs: ["man", "agi"], feats: { "def.blanket": 2, "def.jumped": 2 } },
  { id: "recover", name: "Recovery", group: "Coverage", note: "Beaten for a step, back in a step.", earn: "Break up passes", positions: ["CB", "S"], perk: "recover", vals: [0.08, 0.14, 0.2, 0.27, 0.36], say: pct("of the time he's beaten won back"), attrs: ["acc", "spd"], feats: { "def.pd": 2, "def.blanket": 0.5 } },
  { id: "zonehawk", name: "Zone Eyes", group: "Coverage", note: "Breaks on the throw before it's gone.", earn: "Break on throws into your zone", positions: [...BACK, "EDGE"], perk: "react", vals: [0.04, 0.07, 0.1, 0.14, 0.19], say: pct("quicker to break on a throw"), attrs: ["zon", "awr"], feats: { "def.pd": 2, "def.int": 3 } },
  { id: "press", name: "Jam", group: "Coverage", note: "Wins at the line of scrimmage.", earn: "Jam receivers at the snap", positions: ["CB", "S"], perk: "press", vals: [0.1, 0.17, 0.25, 0.33, 0.45], say: (v) => `+${v.toFixed(2)} pressing`, attrs: ["prs", "str"], body: (t) => (t >= 4 ? { minArm: 31.5 } : undefined), feats: { "def.jam": 3 } },
  { id: "ballhawk", name: "Thief", group: "Coverage", note: "A hand on it becomes two hands on it.", earn: "Intercept passes", positions: BACK, perk: "picks", vals: [0.08, 0.15, 0.22, 0.3, 0.42], say: pct("more interceptions from his chances"), attrs: ["bsk", "awr"], feats: { "def.int": 8, "def.pd": 1 } },
  { id: "breakup", name: "Pass Breakup", group: "Coverage", note: "The catch is harder with him there.", earn: "Break up passes", positions: BACK, perk: "breakup", vals: [0.015, 0.025, 0.035, 0.047, 0.06], say: pts("off a catch he contests"), attrs: ["bsk", "man"], feats: { "def.pd": 3, "playball.perfect": 2 } },
  // ---- Physical
  { id: "burst", name: "Quick Twitch", group: "Physical", note: "Gets to top speed sooner.", earn: "Play snaps at full speed", positions: ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"], perk: "burst", vals: [0.4, 0.7, 1, 1.4, 1.9], say: (v) => `+${v.toFixed(1)} acceleration`, attrs: ["acc", "agi"], feats: { snap: 0.06 } },
  // ---- For created players only: other ways to the same edges, so every part of a build has a real choice (`mine`)
  { id: "rope", name: "Frozen Rope", group: "Passing", note: "Gets it there before the window shuts.", earn: "Complete contested throws", positions: ["QB"], perk: "window", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on his contested throws"), attrs: ["thp"], feats: { "pass.tight": 2, "placed.2": 1 }, mine: true },
  { id: "crossbody", name: "Cross-Body", group: "Passing", note: "The arm makes up for bad footing.", earn: "Complete throws on the move", positions: ["QB"], perk: "moveAcc", vals: [0.12, 0.2, 0.3, 0.4, 0.55], say: pct("of the accuracy lost on the move kept"), attrs: ["thp", "tor"], feats: { "pass.move": 3 }, mine: true },
  { id: "quickread", name: "Quick Read", group: "Passing", note: "Knows where the short one is before the snap.", earn: "Complete short throws", positions: ["QB"], perk: "shortAcc", vals: [0.06, 0.1, 0.14, 0.19, 0.25], say: pct("less scatter on short throws"), attrs: ["awr", "ths"], feats: { "pass.short": 1 }, mine: true },
  { id: "fieldvision", name: "Field Vision", group: "Passing", note: "Sees the deep one coming open.", earn: "Complete throws of 20 yards and more", positions: ["QB"], perk: "deepAcc", vals: [0.06, 0.1, 0.14, 0.19, 0.25], say: pct("less scatter on deep throws"), attrs: ["awr", "thm"], feats: { "pass.deep": 3 }, mine: true },
  { id: "anyangle", name: "Any Angle", group: "Passing", note: "Stays on target when his feet aren't set.", earn: "Complete throws on the move", positions: ["QB"], perk: "moveAcc", vals: [0.12, 0.2, 0.3, 0.4, 0.55], say: pct("of the accuracy lost on the move kept"), attrs: ["thm", "ths"], feats: { "pass.move": 2, "placed.2": 1 }, mine: true },
  { id: "patience", name: "Patience", group: "Ball carrier", note: "Gets going sooner once he sees the hole.", earn: "Runs of 10 yards and more", positions: ["RB"], perk: "burst", vals: [0.4, 0.7, 1, 1.4, 1.9], say: (v) => `+${v.toFixed(1)} acceleration`, attrs: ["vis", "awr"], feats: { "run.long": 3, touch: 0.1 }, mine: true },
  { id: "cutback", name: "Cutback", group: "Ball carrier", note: "Sees the lane behind the play.", earn: "Make tacklers miss with a juke", positions: ["RB"], perk: "juke", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on a juke"), attrs: ["vis", "elu"], feats: { "move.juke": 0.5, "move.ankles": 2 }, mine: true },
  { id: "slippery", name: "Slippery", group: "Ball carrier", note: "Harder to bring down.", earn: "Break tackles", positions: ["RB"], perk: "stiff", vals: [0.008, 0.014, 0.02, 0.027, 0.035], say: pts("off every tackle against him"), attrs: ["elu", "agi"], feats: { "run.broken": 2 }, mine: true },
  { id: "anvil", name: "Anvil", group: "Blocking", note: "Harder to bring down, for a man who blocks.", earn: "Pick up rushers in pass protection", positions: ["RB"], perk: "stiff", vals: [0.008, 0.014, 0.02, 0.027, 0.035], say: pts("off every tackle against him"), attrs: ["pbk", "str"], feats: { "blk.pass": 2, "run.broken": 1 }, mine: true },
  { id: "chip", name: "Chip Block", group: "Blocking", note: "His block on a run play holds longer.", earn: "Hold blocks on run plays", positions: ["RB"], perk: "rblock", vals: [0.08, 0.14, 0.2, 0.28, 0.38], say: secs("longer on a run block"), attrs: ["pbk"], feats: { "blk.run": 2 }, mine: true },
  { id: "stem", name: "Stem Work", group: "Receiving", note: "Off the ball like it's a race.", earn: "Get open against man coverage", positions: ["WR"], perk: "burst", vals: [0.4, 0.7, 1, 1.4, 1.9], say: (v) => `+${v.toFixed(1)} acceleration`, attrs: ["rte", "acc"], feats: { "rec.open": 1, "rec.cut": 0.5 }, mine: true },
  { id: "mitts", name: "Strong Hands", group: "Receiving", note: "Rips it away.", earn: "Win contested catches", positions: ["WR", "TE"], perk: "contest", vals: [0.02, 0.035, 0.05, 0.065, 0.085], say: pts("on a contested catch"), attrs: ["cth", "awr"], feats: { "rec.tough": 3 }, mine: true },
  { id: "boxout", name: "Box Out", group: "Receiving", note: "Puts his body between the ball and the man.", earn: "Catch short passes in traffic", positions: ["WR", "TE"], perk: "possession", vals: [0.02, 0.03, 0.045, 0.06, 0.08], say: pts("on a short contested catch"), attrs: ["cit", "str"], feats: { "catch.traffic": 3 }, mine: true },
  { id: "hinge", name: "Hinge", group: "Blocking", note: "His pass blocks hold longer.", earn: "Pick up rushers in pass protection", positions: ["TE"], perk: "pblock", vals: [0.08, 0.14, 0.2, 0.28, 0.38], say: secs("longer on a pass block"), attrs: ["rbk", "pbk"], feats: { "blk.pass": 3 }, mine: true },
  { id: "getoff", name: "Get-Off", group: "Pass rush", note: "Moving before the ball is.", earn: "Beat your blocker with speed", positions: ["EDGE"], perk: "burst", vals: [0.4, 0.7, 1, 1.4, 1.9], say: (v) => `+${v.toFixed(1)} acceleration`, attrs: ["prf", "acc"], feats: { "def.pressure": 1, "def.sack": 2 }, mine: true },
  { id: "dip", name: "Dip", group: "Pass rush", note: "Gets his shoulder under the block.", earn: "Beat your blocker with speed", positions: ["EDGE"], perk: "shed", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner off a block"), attrs: ["prf", "agi"], feats: { "def.pressure": 1, "def.sack": 2 }, mine: true },
  { id: "longarm", name: "Long Arm", group: "Pass rush", note: "Keeps blockers off his chest.", earn: "Beat your blocker with power", positions: ["EDGE"], perk: "shed", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner off a block"), attrs: ["prp", "str"], feats: { "def.pressure": 1, "def.tfl": 2 }, mine: true },
  { id: "clubmove", name: "Club", group: "Pass rush", note: "Swats hands and heads for the ball.", earn: "Force fumbles", positions: ["EDGE"], perk: "bigHit", vals: [0.15, 0.25, 0.4, 0.55, 0.75], say: pct("more forced fumbles"), attrs: ["prp", "tak"], feats: { "def.ff": 8, "def.sack": 2 }, mine: true },
  { id: "secondeffort", name: "Second Effort", group: "Pass rush", note: "The first move didn't work. The next one does.", earn: "Get to the quarterback", positions: ["EDGE"], perk: "rushWin", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner past his blocker"), attrs: ["pur", "awr"], feats: { "def.pressure": 1, "def.sack": 3 }, mine: true },
  { id: "chasedown", name: "Runs It Down", group: "Run defense", note: "Makes more tackles, even from the far side.", earn: "Make tackles", positions: ["EDGE", "LB", "S"], perk: "tackle", vals: [0.01, 0.018, 0.026, 0.035, 0.045], say: pts("on every tackle"), attrs: ["pur"], feats: { "def.tackle": 1 }, mine: true },
  { id: "shortzone", name: "Drop and Rob", group: "Coverage", note: "Turns more of his chances into interceptions.", earn: "Break up passes", positions: ["EDGE"], perk: "picks", vals: [0.08, 0.15, 0.22, 0.3, 0.42], say: pct("more interceptions from his chances"), attrs: ["zon", "bsk"], feats: { "def.pd": 3, "def.int": 6 }, mine: true },
  { id: "wingspan", name: "Hands Up", group: "Coverage", note: "Long arms in a short passing lane.", earn: "Break up passes", positions: ["EDGE"], perk: "breakup", vals: [0.015, 0.025, 0.035, 0.047, 0.06], say: pts("off a catch he contests"), attrs: ["bsk", "awr"], feats: { "def.pd": 3 }, mine: true },
  { id: "readreact", name: "Read and React", group: "Run defense", note: "Moving the right way on the first step.", earn: "Make plays near the line", positions: ["LB", "S"], perk: "burst", vals: [0.4, 0.7, 1, 1.4, 1.9], say: (v) => `+${v.toFixed(1)} acceleration`, attrs: ["awr", "pur"], feats: { "def.tackle": 0.5, "def.tfl": 2 }, mine: true },
  { id: "greendog", name: "Green Dog", group: "Pass rush", note: "His man blocks, so he comes.", earn: "Get home on a blitz", positions: ["LB"], perk: "rushWin", vals: [0.06, 0.1, 0.15, 0.2, 0.27], say: secs("sooner past his blocker"), attrs: ["bli", "awr"], feats: { "def.pressure": 2, "def.sack": 3 }, mine: true },
  { id: "mirror", name: "Mirror", group: "Coverage", note: "Catches are harder with him that close.", earn: "Blanket your man", positions: ["CB"], perk: "breakup", vals: [0.015, 0.025, 0.035, 0.047, 0.06], say: pts("off a catch he contests"), attrs: ["man", "spd"], feats: { "def.blanket": 1, "def.pd": 2 }, mine: true },
  { id: "offcover", name: "Off Coverage", group: "Coverage", note: "Gives a cushion and closes it.", earn: "Blanket your man", positions: ["CB"], perk: "cover", vals: [0.08, 0.14, 0.2, 0.27, 0.36], say: (v) => `+${v.toFixed(2)} at every break against him`, attrs: ["zon", "spd"], feats: { "def.blanket": 2 }, mine: true },
  { id: "trap", name: "Trap", group: "Coverage", note: "Lets it look open.", earn: "Intercept passes", positions: ["CB"], perk: "picks", vals: [0.08, 0.15, 0.22, 0.3, 0.42], say: pct("more interceptions from his chances"), attrs: ["zon", "awr"], feats: { "def.int": 8, "def.pd": 1 }, mine: true },
  { id: "hands2", name: "Quick Trigger", group: "Coverage", note: "Breaks on the throw sooner.", earn: "Break up passes", positions: ["CB"], perk: "react", vals: [0.04, 0.07, 0.1, 0.14, 0.19], say: pct("quicker to break on a throw"), attrs: ["bsk", "awr"], feats: { "def.pd": 3 }, mine: true },
  { id: "range", name: "Range", group: "Coverage", note: "Gets there from the other hash.", earn: "Break on throws into your zone", positions: ["S"], perk: "burst", vals: [0.4, 0.7, 1, 1.4, 1.9], say: (v) => `+${v.toFixed(1)} acceleration`, attrs: ["zon", "spd"], feats: { "def.pd": 2, "def.tackle": 0.3 }, mine: true },
];

/** Rating needed at each rarity, and progress (cumulative) to reach it. */
const NEED: V5 = [68, 76, 84, 90, 95];
const XP: V5 = [15, 50, 120, 260, 500];
const COST: V5 = [1, 2, 3, 4, 5];

function def(s: Spec): BadgeDef {
  return {
    id: s.id, name: s.name, group: s.group, note: s.note, earn: s.earn, kind: "skill", positions: s.positions,
    tiers: NEED.map((n, i) => {
      const need: Ratings = { [s.attrs[0]]: n };
      if (s.attrs[1]) need[s.attrs[1]] = n - 10;
      const body = s.body?.(i + 1);
      return { need, ...(body ? { body } : {}), text: s.say(s.vals[i] as number), xp: XP[i] as number };
    }),
    cost: COST,
  };
}

// ---- signature abilities: one is picked, it charges from good plays and lasts a few downs

const SIG: { ab: Ability; positions: FootballPos[]; attrs: [string, string?] }[] = [
  { ab: "cannon", positions: ["QB"], attrs: ["thp", "thd"] },
  { ab: "dime", positions: ["QB"], attrs: ["thm", "ths"] },
  { ab: "escape", positions: ["QB"], attrs: ["tor", "spd"] },
  { ab: "ankle", positions: ["RB"], attrs: ["elu", "agi"] },
  { ab: "truck", positions: ["RB"], attrs: ["pow", "str"] },
  { ab: "burner", positions: ["WR"], attrs: ["spd", "acc"] },
  { ab: "jump", positions: ["WR", "TE"], attrs: ["cit", "cth"] },
  { ab: "yac", positions: ["WR", "TE"], attrs: ["yac", "elu"] },
  { ab: "route", positions: ["WR"], attrs: ["rte", "rel"] },
  { ab: "wrecker", positions: ["EDGE"], attrs: ["prf", "prp"] },
  { ab: "enforcer", positions: ["LB"], attrs: ["tak", "rsh"] },
  { ab: "lockdown", positions: ["CB"], attrs: ["man", "prs"] },
  { ab: "hawk", positions: ["S"], attrs: ["bsk", "zon"] },
];
/** Downs the heat lasts at each rarity. */
export const HEAT_DOWNS: V5 = [4, 5, 6, 7, 8];
const sigId = (ab: Ability) => `sig-${ab}`;

function sigDef(x: (typeof SIG)[number]): BadgeDef {
  return {
    id: sigId(x.ab), name: ABILITY[x.ab].name, group: "Signature", note: ABILITY[x.ab].note, earn: "Play well. It charges from your good plays and switches on when it's full.", kind: "signature", positions: x.positions,
    tiers: NEED.map((n, i) => ({ need: { [x.attrs[0]]: n + 2, ...(x.attrs[1] ? { [x.attrs[1]]: n - 8 } : {}) }, text: `Lasts ${HEAT_DOWNS[i]} snaps once it's hot`, xp: XP[i] as number })),
    cost: [2, 3, 4, 5, 6],
  };
}

export const BADGES: BadgeDef[] = [...SPECS.map(def), ...SIG.map(sigDef)];
const SPEC_BY = new Map(SPECS.map((s) => [s.id, s]));
const DEF_BY = new Map(BADGES.map((d) => [d.id, d]));
/** Which badge a perk firing in the engine belongs to, for a position (two badges can share a perk). */
const BY_PERK = new Map<string, Spec[]>();
for (const s of SPECS) BY_PERK.set(s.perk, [...(BY_PERK.get(s.perk) ?? []), s]);

const meets = (r: Ratings, body: Partial<Body> | undefined, t: BadgeDef["tiers"][number]) => {
  const b = t.body ?? {};
  return Object.entries(t.need).every(([k, v]) => (r[k] ?? 0) >= v) && (body?.ht ?? 99) >= (b.minHt ?? 0) && (body?.ht ?? 0) <= (b.maxHt ?? 999) && (body?.wt ?? 999) >= (b.minWt ?? 0) && (body?.wt ?? 0) <= (b.maxWt ?? 999) && (body?.arm ?? 99) >= (b.minArm ?? 0);
};

/** A real player's badges, worked out from his ratings: every badge his position can have, at the rarity his ratings reach. Legend is left to careers. */
export function badgesOf(pos: CareerPos, r: Ratings, body?: Partial<Body>): Record<string, Tier> {
  const out: Record<string, Tier> = {};
  for (const d of BADGES) {
    if ((d.positions && !d.positions.includes(pos)) || SPEC_BY.get(d.id)?.mine) continue;
    let t = 0;
    for (let i = 0; i < 4 && meets(r, body, d.tiers[i] as BadgeDef["tiers"][number]); i++) t = i + 1;
    if (t) out[d.id] = t as Tier;
  }
  return out;
}

type Perks = Partial<Record<string, number>>;
const add = (into: Perks, s: Spec, tier: number) => {
  const v = s.vals[tier - 1] as number;
  // Two badges on one perk (First Step and Bull Rush) add up to the better one plus half the other.
  into[s.perk] = into[s.perk] ? Math.max(into[s.perk] as number, v) + Math.min(into[s.perk] as number, v) * 0.5 : v;
};

const SECOND_WORTH = 1.1;
const HOT_WORTH = 2;
/** The perks a list of badges is worth at a rarity, times `by` (two badges on one perk count the better one). */
const worth = (ids: string[], tier: number, by: number): Perks => {
  const out: Perks = {};
  for (const id of ids) {
    const s = SPEC_BY.get(id)!;
    out[s.perk] = Math.max(out[s.perk] ?? 0, (s.vals[tier - 1] as number) * by);
  }
  return out;
};
const plus = (a: Perks, b: Perks): Perks => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + (v ?? 0);
  return out;
};
const pies = (p: Pick<CareerPlayer, "pos" | "pie" | "now">) => carried({ pies: { skill: SKILL[p.pos as FootballPos], body: bodyOf(p.pos as FootballPos), sets: { skill: [], body: [] }, badges: {} } }, p);

const does = (p: Pick<CareerPlayer, "pos">, x: { slice: { k: string }; ability: { id: string } }) => SKILL[p.pos as FootballPos].find((r) => r.k === x.slice.k)!.does[x.ability.id]!;

/**
 * The engine's own edges are as strong at Bronze as at Legend, so each also brings badges that start at nothing and grow with rarity: what he
 * had at Bronze stays exactly what it was, and every rarity after it adds something.
 */
const GROW: Partial<Record<Ability, string[]>> = {
  dime: ["dart", "deepball"],
  cannon: ["deepball", "window"],
  escape: ["houdini", "poise"],
  ankle: ["juke", "burst"],
  truck: ["truck", "stiff"],
  jump: ["contested", "toes"],
  yac: ["yac", "stiff"],
  route: ["route", "release"],
  wrecker: ["speedrush", "shed"],
  enforcer: ["tackler", "bighit"],
  lockdown: ["lockdown", "breakup"],
  hawk: ["ballhawk", "breakup"],
};
const grown = (ab: Ability | undefined, tier: number): Perks => {
  const ids = (ab && GROW[ab]) ?? [];
  const [a, z] = [worth(ids, 1, HOT_WORTH), worth(ids, tier, HOT_WORTH)];
  return Object.fromEntries(Object.entries(z).map(([k, v]) => [k, (v ?? 0) - (a[k] ?? 0)]).filter(([, v]) => (v as number) > 0));
};

const some = (hot: Perks) => (Object.keys(hot).length ? { hot } : {});

/** What his second ability and his body edge add on every snap, and which of them each perk came from (its name). */
export function alwaysOn(p: CareerPlayer): { perks: Perks; from: Record<string, string> } {
  const c = pies(p);
  if (!c) return { perks: {}, from: {} };
  const rows = [
    { name: c.second.ability.name, on: does(p, c.second).on ?? [], tier: c.second.tier },
    ...(c.edge ? [{ name: c.edge.ability.name, on: bodyOf(p.pos as FootballPos).find((r) => r.k === c.edge!.slice.k)!.on, tier: c.edge.tier }] : []),
  ];
  let perks: Perks = {};
  const from: Record<string, string> = {};
  for (const r of rows) {
    const w = worth(r.on, r.tier, SECOND_WORTH);
    perks = plus(perks, w);
    for (const k of Object.keys(w)) from[k] ??= r.name;
  }
  return { perks, from };
}

/** What the career player's equipped badges are worth in the engine, his always-on abilities on top. */
export function perksOf(p: CareerPlayer): Perks {
  const out: Perks = {};
  for (const id of p.loadouts[p.loadout] ?? []) {
    const s = SPEC_BY.get(id);
    const tier = wornTier(p, id);
    if (s && tier > 0 && s.positions.includes(p.pos as FootballPos)) add(out, s, tier);
  }
  return plus(out, alwaysOn(p).perks);
}

/** A real player's badges in the engine: his best five (a loadout's worth), so a star feels like one and nobody carries twenty. */
export function perksOfReal(p: Player): Perks {
  const pos = p.p as CareerPos;
  const tiers = badgesOf(pos, p.a as Ratings, { ht: p.ht, wt: p.wt });
  const best = SPECS.filter((s) => tiers[s.id]).sort((a, b) => (tiers[b.id] as number) - (tiers[a.id] as number)).slice(0, 5);
  const out: Perks = {};
  for (const s of best) add(out, s, tiers[s.id] as number);
  return out;
}

// ---- what an ability is worth, in words

const up = (v: number) => `+${v < 0.0995 ? Math.round(v * 1000) / 10 : Math.round(v * 100)}%`;
const down = (v: number) => up(v).replace("+", "−");
const sec = (v: number) => `${v.toFixed(2)} sec`;
/** A battle at a break or at the line, as the rating points it is worth (sim.ts BREAK). */
const like = (v: number) => `+${Math.round(v / BREAK.perPoint)} rating`;
const READS: Record<string, [label: string, v: (v: number) => string]> = {
  pressAcc: ["Accuracy lost under pressure", down],
  moveAcc: ["Accuracy lost on the move", down],
  deepAcc: ["Misses on deep throws", down],
  shortAcc: ["Misses on short throws", down],
  window: ["Throws into tight coverage", up],
  scramble: ["Speed once you take off", up],
  juke: ["Jukes that work", up],
  spin: ["Spins that work", up],
  truck: ["Breaking tackles with your shoulder", up],
  stiff: ["Breaking any tackle", up],
  secure: ["Fumbles", down],
  breakaway: ["Speed in the open field", up],
  fallFwd: ["Falling forward", (v) => `+${v.toFixed(1)} yards`],
  hands: ["Open catches", up],
  contest: ["Contested catches", up],
  possession: ["Short catches in traffic", up],
  sideline: ["Sideline catches", up],
  route: ["Winning your cuts", like],
  release: ["Winning at the line", like],
  yac: ["Speed kept through the catch", up],
  pblock: ["Pass blocks hold longer", sec],
  rblock: ["Run blocks hold longer", sec],
  rushWin: ["Past your blocker sooner", sec],
  shed: ["Off a block sooner", sec],
  tackle: ["Tackles made", up],
  bigHit: ["Fumbles forced", up],
  cover: ["Staying with your man", like],
  recover: ["Time you stay beaten", down],
  react: ["Time to break on a throw", down],
  press: ["Winning at the line", like],
  picks: ["Interceptions from your chances", up],
  breakup: ["Catches against you", down],
  // (An ordinary player at these positions has about 23.)
  burst: ["Acceleration", (v) => up(v / 23)],
};
/** The engine's own edges (sim.ts, search for `ab === "…"`): the same at every rarity, which only changes how long they last. */
const EDGE_READS: Partial<Record<Ability, [string, string][]>> = {
  dime: [["Misses on every throw", "−22%"]],
  cannon: [["How far you can throw", "+5 yards"], ["Ball speed", "+7%"], ["Accuracy lost past 20 yards", "None"]],
  escape: [["Speed in the pocket", "+8%"], ["Accuracy lost on the move", "None"]],
  ankle: [["Tacklers fooled by a juke", "+12%"], ["Tackles broken during a juke", "+6%"], ["Wait between jukes", "−30%"]],
  truck: [["Breaking tackles with your shoulder", "+10%"], ["Time off balance after contact", "−40%"]],
  jump: [["Catches on balls thrown up to you", "+10%"]],
  yac: [["Speed kept through the catch", "+10%"], ["Making tacklers miss", "+6 rating"]],
  route: [["Winning your cuts", like(0.45)], ["Winning at the line", like(0.3)]],
  wrecker: [["Past a pass blocker sooner", sec(0.45)], ["Off a run block sooner", sec(0.25)]],
  enforcer: [["Tackles made", "+7%"], ["Being run over", "−50%"]],
  lockdown: [["Staying with your man", like(0.45)], ["At the line", like(0.4)], ["At the catch", "+6 rating"]],
  hawk: [["Time to break on a throw", "−25%"], ["Interceptions from your chances", "+50%"]],
};
/** Shares of something stop at 85% in a game (sim.ts PART), so they do here. */
const readPerks = (p: Perks): AbilityEffect[] => Object.entries(p).map(([k, v]) => ({ label: READS[k]![0], v: READS[k]![1](READS[k]![1] === down ? Math.min(0.85, v!) : v!) }));
/** What an ability or body edge gives at a rarity, by its id. */
export function effectsOf(pos: FootballPos, id: string, tier: number): AbilityEffect[] {
  const t = Math.max(1, tier);
  const edge = bodyOf(pos).find((r) => r.main.id === id);
  if (edge) return readPerks(worth(edge.on, t, SECOND_WORTH));
  const d = SKILL[pos].find((r) => r.does[id])?.does[id];
  if (!d) return [];
  // (Its own edge first, then what the rarity adds. Said apart, so a number never has to be worked out.)
  if (d.ab) return [...(EDGE_READS[d.ab] ?? []).map(([label, v]) => ({ label, v })), ...readPerks(grown(d.ab, t)).map((x) => ({ label: `${x.label}, more`, v: x.v }))];
  return readPerks(worth(d.hot ?? d.on ?? [], t, d.hot ? HOT_WORTH : SECOND_WORTH));
}
const ofSlice = (pos: FootballPos, slice: string) => SPECS.filter((s) => s.positions.includes(pos) && badgeSlice(pos, s.id, s.attrs.filter((k): k is string => !!k)) === slice);
/** The things he does that belong to a slice (down.ts feats): what its own badges are earned by. They fill his takeover faster. */
export const featsOf = (pos: FootballPos, slice: string): ReadonlySet<string> => new Set(ofSlice(pos, slice).flatMap((s) => Object.keys(s.feats)));
/** The same, in words. */
export const fillsFrom = (pos: FootballPos, slice: string): string[] => [...new Set(ofSlice(pos, slice).map((s) => s.earn))].slice(0, 3);

export interface Signature {
  id: string;
  name: string;
  /** Its icon and the slice it comes from (which gives it its color), and what it does: for the screen. */
  icon?: string;
  slice?: string;
  note?: string;
  /** Feats that fill it faster. */
  own?: ReadonlySet<string>;
  /** Snaps its heat lasts. */
  downs: number;
  /** The engine's own edge he has while it's hot, or the perks added while it is. */
  ab: Ability | null;
  hot?: Perks;
}
/** His heat-up ability: the main one from his pie, or (a player made before pies) the signature he earned and picked. */
export function signatureOf(p: CareerPlayer, which: "main" | "also" = "main"): Signature | null {
  const c = pies(p);
  // (Only somebody from the open builder has a second one.)
  if (which === "also" && !c?.also) return null;
  if (c) {
    const x = which === "also" ? c.also! : c.main;
    const r = does(p, x);
    return { id: x.ability.id, name: x.ability.name, icon: x.ability.icon, slice: x.slice.k, note: x.ability.note, own: featsOf(p.pos as FootballPos, x.slice.k), downs: HEAT_DOWNS[x.tier - 1] as number, ab: r.ab ?? null, ...some(r.hot ? worth(r.hot, x.tier, HOT_WORTH) : grown(r.ab, x.tier)) };
  }
  const x = SIG.find((s) => sigId(s.ab) === p.sig);
  const tier = p.sig ? (p.badges[p.sig]?.tier ?? 0) : 0;
  if (!x || !tier || !x.positions.includes(p.pos as FootballPos)) return null;
  return { id: sigId(x.ab), name: ABILITY[x.ab].name, downs: HEAT_DOWNS[tier - 1] as number, ab: x.ab, ...some(grown(x.ab, tier)) };
}

/** The badge behind a perk that fired, for this player (his equipped one when two share it). */
export function badgeOfPerk(perk: string, pos: FootballPos, equipped: readonly string[] = []): string | null {
  const c = (BY_PERK.get(perk) ?? []).filter((s) => s.positions.includes(pos));
  return (c.find((s) => equipped.includes(s.id)) ?? c[0])?.id ?? null;
}
export const badgeName = (id: string) => DEF_BY.get(id)?.name ?? id;

/** Badge progress from what he did in a game (down.ts feats, summed). Signature badges fill from good and great plays. */
export function xpFrom(pos: FootballPos, feats: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of SPECS) {
    if (!s.positions.includes(pos)) continue;
    let x = 0;
    for (const [k, w] of Object.entries(s.feats)) x += (feats[k] ?? 0) * w;
    if (x > 0) out[s.id] = Math.round(x * 10) / 10;
  }
  const heat = (feats["good"] ?? 0) * 0.5 + (feats["great"] ?? 0) * 1.5;
  if (heat > 0) for (const x of SIG) if (x.positions.includes(pos)) out[sigId(x.ab)] = Math.round(heat * 10) / 10;
  return out;
}

/** Roughly the same progress from a stat line, for games nobody played by hand (the world's Sim). */
export function simBadgeXp(pos: CareerPos, s: Record<string, number>): Record<string, number> {
  const g = (k: string) => s[k] ?? 0;
  const cmp = g("cmp");
  const touches = g("car") + g("rec");
  const feats: Record<string, number> = {
    "pass.short": cmp * 0.5, "pass.mid": cmp * 0.32, "pass.deep": cmp * 0.18, "pass.pressure": cmp * 0.12, "pass.tight": cmp * 0.2, "pass.move": cmp * 0.08, "qb.scramble": Math.max(0, g("ryd") / 12 - g("car") * 0.2) * (pos === "QB" ? 1 : 0),
    touch: touches, "run.broken": g("car") * 0.12 + g("rec") * 0.08, "run.long": g("ryd") / 60, "run.breakaway": g("ryd") / 220, "run.short": g("car") * 0.08, "move.juke": g("car") * 0.3, "move.spin": g("car") * 0.08, "move.truck": g("car") * 0.1,
    "rec.catch": g("rec"), "rec.tough": g("rec") * 0.22, "rec.yac": g("recyd") / 45, "rec.open": g("tgt") * 0.5, "rec.cut": g("tgt") * 0.4, "rec.shook": g("rec") * 0.1, "catch.traffic": g("rec") * 0.15, "catch.toe": g("rec") * 0.06,
    "blk.pass": g("snaps") * (pos === "RB" ? 0.02 : 0.005), "blk.run": g("snaps") * (pos === "TE" ? 0.06 : 0.025),
    "def.tackle": g("tkl"), "def.tfl": g("tfl"), "def.sack": g("sack"), "def.pressure": g("prs") + g("sack") * 2, "def.ff": g("ff"), "def.pd": g("pd"), "def.int": g("dint"), "def.blanket": g("snaps") * 0.04, "def.jam": g("snaps") * 0.01, "def.jumped": g("pd") * 0.3,
    snap: g("snaps"), good: g("snaps") * 0.18, great: g("snaps") * 0.04,
  };
  const out = xpFrom(pos as FootballPos, feats);
  for (const k of Object.keys(out)) out[k] = Math.round((out[k] as number) * 6) / 10;
  return out;
}

/** Badge id → the slice whose points pay for it, at this position. */
export const badgeSlices = (pos: FootballPos): Record<string, string> => Object.fromEntries(SPECS.filter((s) => s.positions.includes(pos)).map((s) => [s.id, badgeSlice(pos, s.id, s.attrs.filter((x): x is string => !!x))]));

/** Markers for the builder's sliders: which badge rarity opens at which rating. */
export function badgeUnlocks(pos: FootballPos, k: string): { at: number; kind: "badge" | "ability"; label: string }[] {
  const out: { at: number; kind: "badge" | "ability"; label: string }[] = [];
  for (const d of BADGES) {
    if (d.positions && !d.positions.includes(pos)) continue;
    const first = Object.keys(d.tiers[0]?.need ?? {})[0];
    if (first !== k) continue;
    // Bronze, Gold and Legend are enough marks for one slider.
    for (const i of [0, 2, 4]) out.push({ at: (d.tiers[i] as BadgeDef["tiers"][number]).need[k] as number, kind: d.kind === "signature" ? "ability" : "badge", label: `${["Bronze", "Silver", "Gold", "Elite", "Legend"][i]} ${d.name}` });
  }
  return out.sort((a, b) => a.at - b.at);
}
