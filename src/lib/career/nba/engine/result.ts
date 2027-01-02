/**
 * Career · Basketball engine — turning a finished game into the `GameResult` every career game hands back
 * (contract.ts): his stat line, his grade, what he grew, badge progress, wear, and the moments worth a headline.
 * Growth for the minutes the engine played, the moments list, wear and injuries use the world's own Sim rules
 * (world/sim.ts), so a simmed game and a played one are counted the same way.
 * Pure.
 */
import { bumpsOn, CAREER_NBA } from "@/lib/injuries-more";
import { aimMet } from "../../aim";
import type { GameResult, GrowthEvent, Level } from "../../contract";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { rollInjury } from "@/lib/rebuild/nba/league";
import { BX, clamp } from "@/lib/rebuild/nba/types";
import { gradeOf as simGrade, GROWTH, growthOf, lineOf, momentsOf, type Line as SimLine } from "../world/sim";
import { atLevel, badgeXp } from "./badges";
import type { CareerGame } from "./game";
import { night } from "./grade";
import { LEVEL_MINUTES } from "./game";

/**
 * What the grader's growth for the minutes played by hand is multiplied by, so that a Full game comes out worth about
 * 1.4 simmed games (the plan's "Sim gives about 70 percent") instead of several.
 */
export const HAND_GROWTH = 0.34;

/** The same for a game where every minute of his was by hand (about three times as many as in the old Full), and what its badge progress counts for. */
export const ALL_GROWTH = 0.27;
export const ALL_BADGES = 0.42;

export const growthEvents = (by: Record<string, number>, scale: number): GrowthEvent[] =>
  Object.entries(by)
    .filter(([, a]) => a > 0.004)
    .map(([group, a]) => ({ group, amount: Math.round(a * scale * 100) / 100 }));

/**
 * Wear from one game, 0…10, on the world's own scale (world/sim.ts): mostly minutes, then free throws and rebounds,
 * plus the contact the grader saw him take by hand (fouls drawn, dunks in traffic).
 */
/**
 * A player from the open builder, arcade: a night teaches by how it went, as a simmed one does (world/sim.ts). An ordinary thumb's night is one, a poor
 * one's about eight tenths, a very good one's a fifth more. It used to count plays alone, and a poor thumb grew the fastest.
 */
export const learnedAt = (grade: number, level: Level = "pro"): number => clamp(1 + (grade - (level === "pro" ? 62 : 66)) * 0.015, 0.7, 1.22);
const learned = (game: CareerGame) => (game.grader.wide && game.grader.plays > 0 ? learnedAt(game.grader.grade(), game.ask.level) : 1);

export function wearOf(stats: Record<string, number>, level: Level, contact = 0): number {
  const g = (k: string) => stats[k] ?? 0;
  const min48 = (g("min") * 48) / LEVEL_MINUTES[level];
  return Math.round(clamp((min48 / 36) * 4.2 + g("fta") * 0.12 + g("reb") * 0.05 + contact * 0.08, 0, 10) * 10) / 10;
}

const scaled = (by: Record<string, number>, k: number) => (k === 1 ? by : Object.fromEntries(Object.entries(by).map(([id, v]) => [id, Math.round(v * k * 100) / 100])));

/**
 * His grade. What he played is graded play by play; where he had the rest played for him, that part counts too, as a simmed game's would, each for as
 * many minutes as it had. (It used to be left out: 45 points, most of them after he handed it over, and a C+ for the three plays before.)
 */
export function graded(game: CareerGame, stats: SimLine, won: boolean): number {
  const g = game.grader, was = game.handed;
  // (`rule` 2: his own line by hand has its say. Nothing by hand: nothing to add.)
  const own = g.plays <= 0 ? 60 : g.rule === 2 ? night(g.grade(), game.byHand, won) : g.grade();
  if (!was) return own;
  const row = game.eng.sides[game.side].st[game.idx]!;
  const after = lineOf(row.map((v, i) => (i === BX.min ? (v - was[i]!) / 60 : v - was[i]!)));
  if (after.min < 1) return own;
  const before = g.plays > 0 ? Math.max(0, stats.min - after.min) : 0;
  return Math.round((own * before + simGrade(after, game.ask.level, game.ask.player.pos, won) * after.min) / (before + after.min));
}

export function finish(game: CareerGame): GameResult {
  const e = game.eng;
  const ask = game.ask;
  const row = e.sides[game.side].st[game.idx]!;
  const level = ask.level;
  const stats = lineOf(row.map((v, i) => (i === BX.min ? Math.round((v / 60) * 10) / 10 : v)));
  const [us, them] = game.score;
  const h = game.byHand;
  const won = us > them;
  // Growth: what the grader saw him do by hand, and his line in the minutes the engine played for him exactly as a
  // simmed game would count it, at the Sim's 70 percent. A game played all the way through is worth about 1.4 simmed
  // ones; Moments sit in between.
  const rest: SimLine = { ...stats, min: Math.max(0, stats.min - h.sec / 60), pts: stats.pts - h.pts, reb: stats.reb - h.orb - h.drb, orb: stats.orb - h.orb, ast: stats.ast - h.ast, stl: stats.stl - h.stl, blk: stats.blk - h.blk, tov: stats.tov - h.tov, fgm: stats.fgm - h.fgm, fga: stats.fga - h.fga, tpm: stats.tpm - h.tpm, tpa: stats.tpa - h.tpa, ftm: stats.ftm - h.ftm, fta: stats.fta - h.fta, pf: Math.max(0, stats.pf - h.pf) };
  const by: Record<string, number> = {};
  for (const [k, v] of Object.entries(game.grader.grow)) by[k] = v * (game.coach ? ALL_GROWTH : HAND_GROWTH) * learned(game);
  for (const ev of growthOf(rest, 0.7)) by[ev.group] = (by[ev.group] ?? 0) + ev.amount;
  const g = game.grader;
  const said = momentsOf(stats, won, [us, them], Math.max(0, e.per - 3 - (e.done ? 0 : 1)));
  const moments = [...game.big, ...said.filter((m) => !game.big.some((b) => b.k === m.k))];
  const min48 = (stats.min * 48) / LEVEL_MINUTES[level];
  const out: GameResult = {
    mode: ask.mode,
    won,
    score: [us, them],
    stats,
    grade: graded(game, stats, won),
    plays: g.plays,
    growth: growthEvents(by, GROWTH[level]),
    badgeXp: scaled(atLevel(badgeXp(g.did, { ...stats, min48 }, won, ask.player.sig), level), game.coach ? ALL_BADGES : 1),
    fired: Object.fromEntries(Object.entries(g.did).filter(([k]) => k.startsWith("badge:")).map(([k, v]) => [k.slice(6), v])),
    wear: wearOf(stats, level, (g.did["drew"] ?? 0) + (g.did["dunk"] ?? 0) * 0.5),
    moments,
  };
  // The same odds of getting hurt as a simmed game: minutes, wear and age.
  const rng = makeRng(mixSeed(ask.seed, "after"));
  if (stats.min > 0 && rng.next() < (min48 / 36) * 0.014 * (1 + ask.player.wear / 70) * (ask.player.age >= 32 ? 1.4 : 1) * (bumpsOn(ask) ? CAREER_NBA : 1)) {
    const inj = rollInjury(rng);
    out.injury = { what: inj.t, weeks: Math.min(40, Math.max(1, Math.round(inj.d / 7))) };
  }
  if (g.hand[1] > 0) out.hand = { v: g.hand[0] / g.hand[1], n: g.hand[1] };
  if (ask.goals) out.goals = ask.goals.map((x) => (stats[x.k as keyof SimLine] ?? 0) >= x.v);
  const side = e.sides[game.side];
  const told = game.told.result(e.per + 1, side.inp.pl.map((p, i) => ({ id: p.id, name: p.n, min: Math.round(side.st[i]![BX.min]! / 60) })));
  const met = game.tune.arcade && ask.aim ? aimMet(ask.aim, stats, told) : undefined;
  if (told || met !== undefined) out.story = { ...told, ...(met === undefined ? {} : { aim: met }) };
  return out;
}
