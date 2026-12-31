/**
 * Career · Football world — Part 1: a game from ratings alone (WorldKit.sim) and quick results for every
 * other game in his world.
 *
 * His game is played snap by snap by the Rebuild game engine (src/lib/rebuild/sim.ts) with both real
 * lineups, so the score, his line and his teammates' lines always agree. High school and college ratings
 * sit lower on the shared 0–99 scale than the pros, so before the snap-by-snap sim both teams are lifted
 * by the same amount until their average starter sits where the engine is tuned (a pro starter). The gap
 * between the two teams and between him and the man across from him stays exactly as it was. Then his line
 * is scaled for the level (college games run more plays than pro games; high school quarters are 12
 * minutes). The ranges it lands in are checked in sim.test.ts against real college and pro seasons.
 */
import { bumpsOn, CAREER_NFL } from "@/lib/injuries-more";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { fixOn } from "../../fixes";
import { many } from "@/lib/many";
import { autoDepth, lineupFrom, type Lineup } from "@/lib/rebuild/depth";
import { POS_ATTRS, ovrFrom } from "@/lib/rebuild/positions";
import { Game, simGame } from "@/lib/rebuild/sim";
import type { Player, Pos, StatLine } from "@/lib/rebuild/types";
import type { FootballPos, GameAsk, GameResult, GrowthEvent, Level } from "../../contract";
import { elsewhere, keptAt, roleLift, satDown, seriesOf } from "../engine/me";
import { simBadgeXp } from "../engine/badges";
import { simGrowth } from "../engine/growth";
import { footballBox } from "../../box";
import type { BoxScore } from "../../contract";
import { simBox } from "./box";
import { asEnginePlayer, meId, teamOvr } from "./roster";
import { clamp, makeRng, mixSeed, type Rng } from "./util";

/** Where the engine is tuned: an average pro starter. Lower levels are lifted to it for the snap-by-snap sim. */
const ENGINE_STARTER = 79;

/** His counting stats are scaled by level after the sim (plays per game and game length). */
export const LEVEL_VOLUME: Record<Level, number> = { hs: 0.85, college: 1.15, pro: 1 };


/** Growth groups the world reports: the Football engine's GrowthTable.groups keys (src/lib/career/nfl/engine/growth.ts). */
export const GROWTH_GROUPS = ["phy", "men", "pass", "arm", "run", "rec", "blk", "rush", "rund", "cov", "ball"] as const;
export type GrowthGroup = (typeof GROWTH_GROUPS)[number];

/**
 * Event size against the core's growFrom (one point costs about 3.2 worth at 60, about 8 in the 90s): a solid starter's
 * season grows his groups about 3 to 5 points, so a well-played career reaches its ceilings in its mid-twenties.
 */
export let GROWTH_SCALE = 4;
/** For the calibration scripts only (scripts/gameday): try another event size. */
export const setGrowthScale = (x: number) => {
  GROWTH_SCALE = x;
};

/** The contract's football stat keys (docs/career/CONTRACT.md). */
export const STAT_KEYS = ["snaps", "cmp", "att", "pyd", "ptd", "int", "sck", "car", "ryd", "rtd", "fum", "tgt", "rec", "recyd", "rectd", "drop", "tkl", "tfl", "sack", "prs", "pd", "dint", "ff", "dtd", "allow"] as const;
export type StatK = (typeof STAT_KEYS)[number];
export type Line = Partial<Record<StatK, number>>;

/** The contract's stat keys from an engine stat line. */
export function contractStats(l: StatLine): Line {
  const m: [keyof StatLine, StatK][] = [
    ["pc", "cmp"], ["pa", "att"], ["py", "pyd"], ["ptd", "ptd"], ["int", "int"], ["sk", "sck"],
    ["ra", "car"], ["ry", "ryd"], ["rtd", "rtd"], ["fum", "fum"],
    ["tg", "tgt"], ["rc", "rec"], ["wy", "recyd"], ["wtd", "rectd"],
    ["tk", "tkl"], ["tfl", "tfl"], ["sks", "sack"], ["pd", "pd"], ["dint", "dint"], ["ff", "ff"], ["dtd", "dtd"],
  ];
  const out: Line = {};
  for (const [a, b] of m) {
    const v = l[a];
    if (v) out[b] = v;
  }
  return out;
}

/** Lift every attribute of a roster by `by` points (clamped), keeping everything else. */
function lifted(roster: Player[], by: number): Player[] {
  if (!by) return roster;
  return roster.map((p) => {
    const a = { ...p.a };
    for (const k of Object.keys(a) as (keyof typeof a)[]) a[k] = clamp(Math.round((a[k] ?? 50) + by), 25, 99);
    return { ...p, a, ovr: ovrFrom(p.p, a) + roleLift(p) };
  });
}

/** His side's roster with him in it today: fresh ratings, at the top of his position if he starts, else second. */
function withHim(ask: GameAsk): { roster: Player[]; me: Player } {
  const me = asEnginePlayer(ask.player);
  const base = (ask.us.roster as Player[]).filter((p) => p.id !== me.id);
  return { roster: [...base, me], me };
}

function depthFor(roster: Player[], me: Player, starter: boolean) {
  const depth = autoDepth(roster);
  const pos = me.p;
  const rest = (depth[pos] ?? []).filter((id) => id !== me.id);
  depth[pos] = starter ? [me.id, ...rest] : [...rest.slice(0, 1), me.id, ...rest.slice(1)];
  return depth;
}

/** Snaps an offense or defense plays in a game at each level. */
const UNIT_SNAPS: Record<Level, number> = { hs: 52, college: 72, pro: 64 };

const OFFENSE = new Set<Pos>(["QB", "RB", "WR", "TE"]);

/** What a good game looks like at his position (pro scale, per game), used for the grade and growth. */
const PAR: Partial<Record<Pos, Line>> = {
  QB: { pyd: 240, ptd: 1.6, int: 0.8, ryd: 15 },
  RB: { ryd: 70, rtd: 0.5, recyd: 20, fum: 0.15 },
  WR: { recyd: 60, rectd: 0.4, rec: 4.5 },
  TE: { recyd: 40, rectd: 0.3, rec: 3.5 },
  EDGE: { tkl: 3.5, sack: 0.55, tfl: 0.8, prs: 2.5 },
  LB: { tkl: 7, sack: 0.2, tfl: 0.6, pd: 0.3 },
  CB: { tkl: 4, pd: 0.8, dint: 0.15, allow: 3.5 },
  S: { tkl: 5.5, pd: 0.5, dint: 0.15 },
};

/**
 * Grade on his own job, 0…100. 60 = an ordinary game for a starter at his level, 80+ = one of his best,
 * 40- = a game to forget. Built from the box score against par for the position.
 */
export function gradeLine(pos: Pos, s: Line, share: number, won: boolean): number {
  const par: Line = PAR[pos] ?? {};
  // Against par for the snaps he got: a few snaps are judged as a few snaps, so a backup can grade out on six plays.
  const v = (k: StatK) => Math.min(2.6, (s[k] ?? 0) / Math.max(0.05, (par[k] ?? 1) * Math.max(0.04, share)));
  let g = 60;
  switch (pos) {
    case "QB": {
      const att = s.att ?? 0;
      const ypa = att ? (s.pyd ?? 0) / att : 0;
      const cmp = att ? (s.cmp ?? 0) / att : 0;
      g += (ypa - 7) * 4 + (cmp - 0.64) * 40 + (s.ptd ?? 0) * 5 - (s.int ?? 0) * 7 - (s.sck ?? 0) * 1 + (s.rtd ?? 0) * 4 + ((s.ryd ?? 0) - 15) * 0.08;
      // A handful of throws is still a game: four good ones off the bench grade as good as forty (only one or two
      // throws say too little to swing it all the way).
      if (att < 3) g = 60 + (g - 60) * 0.5;
      break;
    }
    case "RB": {
      const car = s.car ?? 0;
      const ypc = car ? (s.ryd ?? 0) / car : 0;
      g += (ypc - 4.4) * 4 + (s.rtd ?? 0) * 6 + (v("ryd") - 1) * 6 + (s.recyd ?? 0) * 0.06 + (s.rectd ?? 0) * 5 - (s.fum ?? 0) * 9;
      break;
    }
    case "WR":
    case "TE": {
      const tgt = s.tgt ?? 0;
      const rate = tgt ? (s.rec ?? 0) / tgt : 0.6;
      g += (v("recyd") - 1) * 10 + (s.rectd ?? 0) * 7 + (rate - 0.62) * 18 - (s.drop ?? 0) * 4 - (s.fum ?? 0) * 8;
      break;
    }
    case "EDGE":
      g += (s.sack ?? 0) * 9 + (s.tfl ?? 0) * 3 + (s.prs ?? 0) * 1.6 + (v("tkl") - 1) * 4 + (s.ff ?? 0) * 6 + (s.dtd ?? 0) * 8 - 4;
      break;
    case "LB":
      g += (v("tkl") - 1) * 10 + (s.sack ?? 0) * 6 + (s.tfl ?? 0) * 3 + (s.pd ?? 0) * 3 + (s.dint ?? 0) * 10 + (s.ff ?? 0) * 6 + (s.dtd ?? 0) * 8;
      break;
    case "CB":
    case "S":
      g += (s.pd ?? 0) * 4 + (s.dint ?? 0) * 11 + (v("tkl") - 1) * 3 + (s.ff ?? 0) * 6 + (s.dtd ?? 0) * 8 - ((s.allow ?? 0) - (par.allow ?? 3.5) * share) * 2.2;
      break;
  }
  g += won ? 2 : -2;
  return Math.round(clamp(g, 5, 99));
}

/**
 * What grew this game by the world's own reading of the box score. No longer handed out (the engine's `simGrowth`
 * sizes Sim growth since Dec 23); kept for the checks that compare the two.
 */
export function growthFrom(pos: Pos, s: Line, grade: number, snaps: number, mode: GameAsk["mode"]): GrowthEvent[] {
  const ev: Record<string, number> = {};
  const add = (g: GrowthGroup, x: number) => {
    if (x > 0) ev[g] = (ev[g] ?? 0) + x;
  };
  const q = clamp((grade - 35) / 40, 0.1, 1.6);
  add("men", (snaps / 30) * q);
  add("phy", (snaps / 45) * q);
  if (pos === "QB") {
    add("pass", ((s.cmp ?? 0) / 4 + (s.ptd ?? 0) * 1.5) * q);
    add("arm", ((s.pyd ?? 0) / 120) * q);
    add("run", (s.car ?? 0) / 6);
  } else if (pos === "RB") {
    add("run", ((s.car ?? 0) / 4 + (s.rtd ?? 0) * 1.5) * q);
    add("rec", (s.rec ?? 0) / 2);
    add("blk", snaps / 40);
  } else if (pos === "WR" || pos === "TE") {
    add("rec", ((s.rec ?? 0) / 1.5 + (s.rectd ?? 0) * 1.5) * q);
    add("run", (s.recyd ?? 0) / 60);
    if (pos === "TE") add("blk", snaps / 20);
  } else if (pos === "EDGE") {
    add("rush", ((s.prs ?? 0) / 1.5 + (s.sack ?? 0) * 2) * q + snaps / 40);
    add("rund", (s.tkl ?? 0) / 2.5);
  } else if (pos === "LB") {
    add("rund", ((s.tkl ?? 0) / 2.5) * q);
    add("cov", snaps / 40 + (s.pd ?? 0));
    add("ball", (s.dint ?? 0) * 2);
    add("rush", (s.sack ?? 0) * 1.5);
  } else {
    add("cov", (s.pd ?? 0) * q + snaps / 34);
    add("ball", ((s.pd ?? 0) * 0.8 + (s.dint ?? 0) * 3) * q);
    add("rund", (s.tkl ?? 0) / 3);
  }
  // Full worth: the core cuts Sim growth to 70 percent itself (CONTRACT.md).
  void mode;
  return Object.entries(ev)
    .map(([group, amount]) => ({ group, amount: Math.round(amount * GROWTH_SCALE * 10) / 10 }))
    .filter((e) => e.amount > 0);
}

/** Wear added by a game, 0…10: hits and snaps. Running backs and linebackers take the most. */
export function wearFrom(pos: Pos, s: Line, snaps: number, level: Level): number {
  const touches = (s.car ?? 0) + (s.rec ?? 0) + (s.sck ?? 0) * 2;
  const hits = (s.tkl ?? 0) * 0.35 + touches * 0.18;
  const base: Record<string, number> = { QB: 1.2, RB: 1.8, WR: 1.3, TE: 1.8, EDGE: 2, LB: 2.1, CB: 1.4, S: 1.6 };
  const lvl = level === "pro" ? 1.15 : level === "college" ? 1 : 0.8;
  return Math.round(clamp(((base[pos] ?? 1.5) * (snaps / 60) + hits * 0.25) * lvl, 0, 10) * 10) / 10;
}

const INJURIES: { what: string; weeks: [number, number]; w: number }[] = [
  { what: "Sprained ankle", weeks: [1, 3], w: 30 },
  { what: "Hamstring strain", weeks: [1, 4], w: 22 },
  { what: "Bruised ribs", weeks: [1, 2], w: 14 },
  { what: "Shoulder sprain", weeks: [2, 5], w: 10 },
  { what: "Concussion", weeks: [1, 3], w: 8 },
  { what: "High ankle sprain", weeks: [3, 7], w: 8 },
  { what: "Sprained knee", weeks: [2, 6], w: 6 },
  { what: "Broken hand", weeks: [3, 6], w: 2 },
];

/** A seeded injury roll. Base chance per game rises with wear (high wear raises injury risk; PLAN.md). */
export function injuryRoll(rng: Rng, pos: Pos, wear: number, snaps: number, more = 1): { what: string; weeks: number } | undefined {
  if (snaps < 5) return undefined;
  const posRisk: Record<string, number> = { RB: 1.35, LB: 1.15, EDGE: 1.1, TE: 1.1, S: 1, CB: 0.95, WR: 0.9, QB: 0.75 };
  const chance = 0.018 * (posRisk[pos] ?? 1) * (0.6 + wear / 60) * Math.min(1, snaps / 45) * more;
  if (rng.next() >= chance) return undefined;
  const tot = INJURIES.reduce((t, i) => t + i.w, 0);
  let r = rng.next() * tot;
  for (const i of INJURIES) {
    r -= i.w;
    if (r <= 0) return { what: i.what, weeks: i.weeks[0] + rng.int(i.weeks[1] - i.weeks[0] + 1) };
  }
  return { what: "Sprained ankle", weeks: 1 };
}

/** Scale counting stats for the level (rates stay as the engine made them). */
function scaleLine(s: Line, f: number, rng: Rng): Line {
  const out: Line = {};
  for (const [k, v] of Object.entries(s) as [StatK, number][]) {
    const x = v * f;
    // Keep whole numbers; round with a seeded coin so small counts are not always lost.
    const base = Math.floor(x);
    out[k] = base + (rng.next() < x - base ? 1 : 0);
  }
  // Completions can't pass attempts, catches can't pass targets.
  if (out.cmp != null && out.att != null) out.cmp = Math.min(out.cmp, out.att);
  if (out.rec != null && out.tgt != null) out.rec = Math.min(out.rec, out.tgt);
  // (Each is rounded on its own, so a catch could be rounded away and its yards left: "0 rec, 4 yds".)
  if (arcadeOn() && !out.rec) {
    if (out.recyd) out.recyd = 0;
    if (out.rectd) out.rectd = 0;
  }
  return out;
}

/** The stats the engine does not count: snaps, drops, pressures, catches allowed. Estimated from the rest. */
function addEstimates(pos: Pos, s: Line, me: Player, snaps: number, rng: Rng) {
  s.snaps = snaps;
  if (pos === "WR" || pos === "TE" || pos === "RB") {
    const tgt = s.tgt ?? 0;
    const hands = (me.a.cth ?? 60) / 99;
    const drops = Math.max(0, Math.round((tgt - (s.rec ?? 0)) * (0.16 - hands * 0.1) + rng.normal() * 0.3));
    if (drops) s.drop = drops;
  }
  if (pos === "EDGE" || pos === "LB") {
    const rush = pos === "EDGE" ? ((me.a.prf ?? 60) + (me.a.prp ?? 60)) / 2 : (me.a.bli ?? 55);
    const prs = Math.max(0, Math.round((s.sack ?? 0) * 2 + (snaps / 60) * (pos === "EDGE" ? 2.2 : 0.6) * (rush / 75) + rng.normal() * 0.8));
    if (prs) s.prs = prs;
  }
  if (pos === "CB" || pos === "S" || pos === "LB") {
    const cov = ((me.a.man ?? 60) + (me.a.zon ?? 60)) / 2;
    const tgtd = (snaps / 64) * (pos === "CB" ? 6.5 : pos === "S" ? 3.5 : 3) * (1.15 - cov / 220);
    const allow = Math.max(0, Math.round(tgtd * (0.78 - cov / 300) + rng.normal() * 0.8));
    s.allow = allow;
    // The engine rarely credits safeties with a break-up; a starter gets about one every other game.
    if (pos === "S") {
      const extra = Math.max(0, Math.round((snaps / 64) * 0.45 * ((me.a.bsk ?? 60) / 75) + rng.normal() * 0.5));
      if (extra) s.pd = (s.pd ?? 0) + extra;
    }
  }
}

/** Plain-words moments worth a headline, biggest first. `k` uses the contract's fact keys. */
function momentsFor(pos: Pos, s: Line, won: boolean, margin: number, grade: number, ask: GameAsk): { k: string; text: string }[] {
  const out: { k: string; text: string; w: number }[] = [];
  const push = (k: string, text: string, w: number) => out.push({ k, text, w });
  if (pos === "QB") {
    if ((s.pyd ?? 0) >= 350) push("game.big", `Threw for ${s.pyd} yards`, 8);
    if ((s.ptd ?? 0) >= 4) push("game.big", `${s.ptd} touchdown passes`, 9);
    if ((s.int ?? 0) >= 3) push("game.dud", `Threw ${s.int} interceptions`, 7);
  } else if (pos === "RB") {
    if ((s.ryd ?? 0) >= 150) push("game.big", `Ran for ${s.ryd} yards`, 8);
    if ((s.rtd ?? 0) >= 3) push("game.big", `${s.rtd} rushing touchdowns`, 9);
    if ((s.fum ?? 0) >= 2) push("game.dud", `Lost ${s.fum} fumbles`, 6);
  } else if (pos === "WR" || pos === "TE") {
    if ((s.recyd ?? 0) >= (pos === "TE" ? 110 : 140)) push("game.big", `${many(s.rec ?? 0, "catch", "catches")} for ${s.recyd} yards`, 8);
    if ((s.rectd ?? 0) >= 2) push("game.big", `${s.rectd} touchdown catches`, 7 + (s.rectd ?? 0));
    if ((s.drop ?? 0) >= 2) push("game.dud", `Dropped ${s.drop} passes`, 5);
  } else {
    if ((s.sack ?? 0) >= 2) push("game.big", `${s.sack} sacks`, 7 + (s.sack ?? 0));
    if ((s.dint ?? 0) >= 2) push("game.big", `${s.dint} interceptions`, 9);
    else if ((s.dint ?? 0) === 1) push("game.big", "Picked off a pass", 5);
    if ((s.dtd ?? 0) >= 1) push("game.big", "Scored on defense", 9);
    if ((s.tkl ?? 0) >= 12) push("game.big", `${s.tkl} tackles`, 6);
  }
  if (grade <= 32) push("game.dud", "A game to forget", 4);
  if (won && Math.abs(margin) <= 3 && grade >= 70) push("game.big", "Came through in a game decided by a field goal or less", 7);
  if (ask.stakes && /rival/i.test(ask.stakes)) push(won ? "game.rival" : "game.loss", won ? "Won the rivalry game" : "Lost the rivalry game", 6);
  push(won ? "game.win" : "game.loss", won ? "Won" : "Lost", 1);
  return out.sort((a, b) => b.w - a.w).map(({ k, text }) => ({ k, text }));
}

/**
 * WorldKit.sim: a whole game from ratings. Pure and seeded by `ask.seed`.
 * `ask.us.roster` / `ask.them.roster` are engine players (Player[]); his own entry (id "me-…") is
 * replaced by his ratings today.
 */
export function simCareerGame(ask: GameAsk): GameResult {
  const rng = makeRng(mixSeed(ask.seed, "career-sim"));
  const { roster: us0, me } = withHim(ask);
  const them0 = ask.them.roster as Player[];
  const lift = ask.level === "pro" ? 0 : Math.round(ENGINE_STARTER - (teamOvr(us0) + teamOvr(them0)) / 2);
  const us = lifted(us0, lift);
  const them = lifted(them0, lift);
  const meLifted = us.find((p) => p.id === me.id) as Player;
  // A backup only plays his share: he starts the sim at second on the chart and the line is cut to his share.
  const share = clamp(ask.role.share, 0, 1);
  const first = ask.role.starter || share >= 0.5, asDrawn = lineupFrom(depthFor(us, meLifted, first), us);
  // (Taken to fill a hole somewhere else: he plays his own position, and the hole is filled without him. engine/me.ts)
  const rest = us.filter((p) => p.id !== me.id);
  const usLine = elsewhere(asDrawn, meLifted) ? keptAt(lineupFrom(autoDepth(rest), rest), meLifted, first ? 0 : 1) : asDrawn;
  const themLine = lineupFrom(autoDepth(them), them);
  const [home, away] = ask.home ? [usLine, themLine] : [themLine, usLine];
  // (Somebody wins: every school game, and a pro play-off game. Only a game that would have ended level comes out any other way.)
  const rules = { neutral: false, ...(ask.player.blk ? { blocks: mixSeed(ask.seed, "blocks") } : {}), ...(fixOn("overtime") ? { noTie: ask.level !== "pro", playoff: ask.level === "pro" && !!ask.big } : {}) };
  const res = seriesOf(us) ? withSeries(home, away, rng, ask.home ? 0 : 1, OFFENSE.has(me.p), us, (r) => lineupFrom(depthFor(r, meLifted, first), r), rules) : simGame(home, away, rng, rules);
  const ours = ask.home ? res.hs : res.as;
  const theirs = ask.home ? res.as : res.hs;
  const won = ours > theirs;
  const raw = contractStats(res.players[me.id] ?? {});
  // A deep backup (third on the chart and down) only gets in once the game is decided, the same rule as a played game.
  const sat = !ask.role.starter && share > 0 && share < 0.2 && Math.abs(ours - theirs) < 17;
  const played = ask.role.starter || share >= 0.5 ? Math.max(share, 0.55) : sat ? 0 : Math.max(share, share > 0 ? 0.2 : 0);
  const vol = LEVEL_VOLUME[ask.level] * (ask.role.starter || share >= 0.5 ? played : 1);
  let stats = scaleLine(standout(raw, me.p, meLifted.ovr - teamOvr(us), ask.level === "pro" ? 1.25 : 1.7), vol, rng);
  // A backup's own snaps when the starter sits: a few series' worth, by share.
  if (!(ask.role.starter || share >= 0.5) && share > 0) stats = sat ? {} : backupLine(me, played, ask.level, rng); // (mop-up time is about a quarter)
  const snaps = Math.round(UNIT_SNAPS[ask.level] * (OFFENSE.has(me.p) ? 1 : 1.02) * played * (0.92 + rng.next() * 0.16));
  addEstimates(me.p, stats, me, snaps, rng);
  const grade = sat ? 62 : gradeLine(me.p, stats, played, won);
  const wear = wearFrom(me.p, stats, snaps, ask.level);
  const injury = injuryRoll(rng, me.p, ask.player.wear, snaps, bumpsOn(ask) ? CAREER_NFL : 1);
  const margin = ours - theirs;
  const goals = ask.goals?.map((g) => ((stats as Record<string, number>)[g.k] ?? 0) >= g.v);
  return {
    mode: "sim",
    won,
    score: [ours, theirs],
    stats: stats as Record<string, number>,
    grade,
    plays: snaps,
    // The engine's own sizes, so a simmed career grows on the same clock as a played one (the core takes 30% off Sim).
    growth: simGrowth(me.p as FootballPos, ask.player.age, grade, played),
    badgeXp: simBadgeXp(me.p as FootballPos, stats as Record<string, number>),
    fired: {},
    wear,
    ...(injury ? { injury } : {}),
    moments: momentsFor(me.p, stats, won, margin, grade, ask),
    ...(goals ? { goals } : {}),
    box: simBox(res, ask.home ? 0 : 1, us, them, meLifted, stats as Record<string, number>),
  };
}

/**
 * One man of his team starts and is taken out after his first series (the new story's friend, `Player.series`: engine/me.ts). The same game: the
 * line-up changes when his unit comes on the field the next time.
 */
function withSeries(home: Lineup, away: Lineup, rng: Rng, side: 0 | 1, offense: boolean, us: Player[], line: (roster: Player[]) => Lineup, rules: { neutral: boolean; noTie?: boolean; playoff?: boolean; blocks?: number }) {
  const after = line(satDown(us)), n = seriesOf(us);
  let was: 0 | 1 | null = null, out = 0;
  const game: Game = new Game(home, away, rng, {
    ...rules,
    ask: (q) => {
      if ((q.kind === "off" || q.kind === "def") && q.off !== was) {
        was = q.off;
        if ((q.off === side) === offense && ++out > n) game.L[side] = after;
      }
      return null;
    },
  });
  return game.run();
}

/**
 * A game his team plays without him (hurt, a redshirt year): the same engine, both real lineups, so there is a score
 * and a box score to look at the same as any other week.
 */
export function simWithout(seed: number, us0: Player[], them0: Player[], home: boolean, level: Level): { score: [number, number]; box: BoxScore } {
  const lift = level === "pro" ? 0 : Math.round(ENGINE_STARTER - (teamOvr(us0) + teamOvr(them0)) / 2);
  const us = lifted(us0, lift);
  const them = lifted(them0, lift);
  const [a, b] = [lineupFrom(autoDepth(us), us), lineupFrom(autoDepth(them), them)];
  // (School games don't end level: the rare tie is played again.)
  let res = simGame(home ? a : b, home ? b : a, makeRng(mixSeed(seed, "career-without")), { neutral: false });
  for (let k = 1; k < 5 && res.hs === res.as && level !== "pro"; k++) res = simGame(home ? a : b, home ? b : a, makeRng(mixSeed(seed, `career-without:${k}`)), { neutral: false });
  const names = new Map([...us, ...them].map((p) => [p.id, { id: p.id, n: p.n, p: p.p, j: p.j }]));
  return { score: home ? [res.hs, res.as] : [res.as, res.hs], box: footballBox(res.players, res.side, home ? 0 : 1, (id) => names.get(id), "") };
}

/**
 * The engine spreads a unit's plays over its starters fairly evenly, so one standout's share is pushed by how
 * far he sits above (or below) his own team's starters: a star gets more of the targets and the sacks.
 */
const STANDOUT: Partial<Record<Pos, [StatK[], number]>> = {
  RB: [["ryd", "rtd", "recyd"], 40],
  WR: [["tgt", "rec", "recyd", "rectd"], 30],
  TE: [["tgt", "rec", "recyd", "rectd"], 30],
  EDGE: [["sack", "tfl", "ff"], 20],
  LB: [["tfl", "sack", "pd", "dint", "ff"], 25],
  CB: [["pd", "dint"], 20],
  S: [["pd", "dint", "ff"], 22],
};
export function standout(s: Line, pos: Pos, rel: number, cap = 1.7): Line {
  const rule = STANDOUT[pos];
  if (!rule) return s;
  const f = clamp(1 + rel / rule[1], 0.45, cap);
  const out = { ...s };
  for (const k of rule[0]) if (out[k] != null) out[k] = (out[k] as number) * f;
  if (pos === "LB" && out.tkl != null) out.tkl *= clamp(1 + rel / 50, 0.7, 1.4);
  return out;
}

/** A backup's line: the few snaps he gets, from his ratings. */
function backupLine(me: Player, share: number, level: Level, rng: Rng): Line {
  const r = me.ovr / 75;
  const n = UNIT_SNAPS[level] * share;
  const s: Line = {};
  const put = (k: StatK, x: number) => {
    const v = Math.max(0, Math.round(x + rng.normal() * Math.sqrt(Math.max(0.2, x)) * 0.6));
    if (v) s[k] = v;
  };
  switch (me.p) {
    case "QB": {
      const att = n * 0.55;
      put("att", att);
      s.cmp = Math.min(s.att ?? 0, Math.round((s.att ?? 0) * clamp(0.5 + r * 0.12, 0.45, 0.72)));
      put("pyd", (s.cmp ?? 0) * 11 * r);
      put("ptd", att * 0.04 * r);
      put("int", att * 0.03 / r);
      break;
    }
    case "RB":
      put("car", n * 0.45);
      put("ryd", (s.car ?? 0) * 4.2 * r);
      put("rtd", (s.car ?? 0) * 0.03);
      put("tgt", n * 0.06);
      s.rec = Math.min(s.tgt ?? 0, Math.round((s.tgt ?? 0) * 0.75));
      put("recyd", (s.rec ?? 0) * 7);
      break;
    case "WR":
    case "TE":
      put("tgt", n * (me.p === "WR" ? 0.12 : 0.09) * r);
      s.rec = Math.min(s.tgt ?? 0, Math.round((s.tgt ?? 0) * 0.62));
      put("recyd", (s.rec ?? 0) * (me.p === "WR" ? 12.5 : 10.5) * r);
      put("rectd", (s.rec ?? 0) * 0.07);
      break;
    case "EDGE":
      put("tkl", n * 0.06);
      put("sack", n * 0.008 * r);
      break;
    case "LB":
      put("tkl", n * 0.11);
      break;
    default:
      put("tkl", n * 0.07);
      put("pd", n * 0.012 * r);
  }
  if (s.cmp === 0) delete s.cmp;
  if (s.rec === 0) delete s.rec;
  return s;
}

/**
 * Every other game in his world: a score from two team ratings. Home edge, the ratings gap and an
 * ordinary spread of upsets (a 6-point favorite wins about two times in three, like real college lines).
 */
export function quickScore(seed: number, key: string, homeOvr: number, awayOvr: number, level: Level, neutral = false): [number, number] {
  const rng = makeRng(mixSeed(seed, `quick:${key}`));
  const edge = (homeOvr - awayOvr) * 1.25 + (neutral ? 0 : level === "pro" ? 1.6 : 2.6);
  const margin = edge + rng.normal() * (level === "pro" ? 12.5 : 14);
  const total = (level === "pro" ? 44 : level === "college" ? 55 : 48) + rng.normal() * 11;
  let h = Math.round((total + margin) / 2);
  let a = Math.round((total - margin) / 2);
  h = toFootball(Math.max(0, h));
  a = toFootball(Math.max(0, a));
  if (h === a) {
    // Overtime: the better side is a little likelier to win it.
    if (rng.next() < 0.5 + edge / 60) h += rng.next() < 0.6 ? 7 : 3;
    else a += rng.next() < 0.6 ? 7 : 3;
  }
  return [h, a];
}

/** Nudge a raw number to a score a football game can end on (no 1s, 4s a little rarer). */
function toFootball(x: number): number {
  if (x === 1) return 0;
  if (x === 2 || x === 4 || x === 5) return 3;
  return x;
}

/** Every POS_ATTRS key a position uses: the world's shapes check his ratings against these. */
export const attrsFor = (pos: Pos) => POS_ATTRS[pos];
export { meId };
