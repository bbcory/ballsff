/**
 * Career · Basketball engine — turning a finished game into the `GameResult` every career game hands back
 * (contract.ts): his stat line, his grade, what he grew, badge progress, wear, and the moments worth a headline.
 * Also `lineGrowth`, the growth a stat line alone is worth, which the world's Sim uses so a simmed game and the
 * simmed part of a played one grow him the same way.
 * Pure.
 */
import type { GameResult, GrowthEvent, Level } from "../../contract";
import { BX } from "@/lib/rebuild/nba/types";
import type { CareerGame } from "./game";
import { LEVEL_MINUTES } from "./game";

/**
 * How much a game is worth in growth at each level. There are far fewer games in a high school or college season
 * than in a pro one, and those are the years he grows fastest, so each one counts for more
 * (checked by scripts/career-nba/careers.ts).
 */
export const LEVEL_GROWTH: Record<Level, number> = { hs: 5, college: 2.6, pro: 1 };

/** Stat keys of a career basketball line (docs/career/CONTRACT.md). */
export type Line = Record<string, number>;

/**
 * Growth from a stat line alone, before the level's scale: what he must have done to post it. `min` is on a 48-minute
 * scale. A played game uses the grader for the minutes played by hand and this for the rest.
 */
export function lineGrowth(s: Line): Record<string, number> {
  const g = (k: string) => s[k] ?? 0;
  const two = g("fgm") - g("tpm");
  const min = g("min");
  return {
    fin: two * 0.42 + (g("fga") - g("tpa") - two) * 0.1 + g("fta") * 0.08,
    post: two * 0.1,
    sht: g("tpm") * 0.9 + two * 0.28 + (g("tpa") - g("tpm")) * 0.14,
    ft: g("ftm") * 0.3,
    ply: g("ast") * 0.85 + Math.max(0, min * 0.03 - g("tov") * 0.25),
    def: g("stl") * 1 + g("blk") * 1 + min * 0.045,
    reb: g("orb") * 0.8 + g("drb") * 0.5,
    phy: min * 0.05,
    feel: min * 0.045 + g("ast") * 0.1,
  };
}

export const growthEvents = (by: Record<string, number>, scale: number): GrowthEvent[] =>
  Object.entries(by)
    .filter(([, a]) => a > 0.004)
    .map(([group, a]) => ({ group, amount: Math.round(a * scale * 100) / 100 }));

/** Growth events for a line at a level (what the world's Sim should hand back; the core takes its 30 percent off). */
export const simGrowth = (stats: Line, level: Level): GrowthEvent[] => growthEvents(lineGrowth({ ...stats, min: ((stats["min"] ?? 0) * 48) / LEVEL_MINUTES[level] }), LEVEL_GROWTH[level]);

/**
 * Wear from one game, 0…10: mostly minutes, then the contact he took (drives finished at the rim, fouls drawn,
 * rebounds in traffic). A 36-minute night for a slasher is about 2; a quiet 15 minutes about 0.6.
 */
export function wearOf(stats: Line, level: Level): number {
  const g = (k: string) => stats[k] ?? 0;
  const min48 = (g("min") * 48) / LEVEL_MINUTES[level];
  const contact = g("fta") * 0.07 + g("reb") * 0.035 + (g("fga") - g("tpa")) * 0.03 + g("pf") * 0.05;
  return Math.round(Math.max(0, Math.min(10, min48 * 0.038 + contact)) * 100) / 100;
}

export function finish(game: CareerGame): GameResult {
  const e = game.eng;
  const ask = game.ask;
  const row = e.sides[game.side].st[game.idx]!;
  const level = ask.level;
  const min48 = row[BX.min]! / 60;
  const stats: Line = {
    min: Math.round(((min48 * LEVEL_MINUTES[level]) / 48) * 10) / 10,
    pts: row[BX.pts]!, reb: row[BX.orb]! + row[BX.drb]!, orb: row[BX.orb]!, ast: row[BX.ast]!, stl: row[BX.stl]!, blk: row[BX.blk]!, tov: row[BX.tov]!,
    fgm: row[BX.fgm]!, fga: row[BX.fga]!, tpm: row[BX.tpm]!, tpa: row[BX.tpa]!, ftm: row[BX.ftm]!, fta: row[BX.fta]!, pf: row[BX.pf]!, pm: row[BX.pm]!,
  };
  const [us, them] = game.score;
  const h = game.byHand;
  // The minutes the engine played for him grow him by his line there, at the Sim's 70 percent.
  const rest: Line = { min: Math.max(0, min48 - h.sec / 60), fgm: stats["fgm"]! - h.fgm, fga: stats["fga"]! - h.fga, tpm: stats["tpm"]! - h.tpm, tpa: stats["tpa"]! - h.tpa, ftm: stats["ftm"]! - h.ftm, fta: stats["fta"]! - h.fta, ast: stats["ast"]! - h.ast, stl: stats["stl"]! - h.stl, blk: stats["blk"]! - h.blk, tov: stats["tov"]! - h.tov, orb: stats["orb"]! - h.orb, drb: row[BX.drb]! - h.drb };
  const by: Record<string, number> = { ...game.grader.grow };
  for (const [k, v] of Object.entries(lineGrowth(rest))) by[k] = (by[k] ?? 0) + Math.max(0, v) * 0.7;
  const g = game.grader;
  const moments = [...game.big];
  const dd = [stats["pts"]!, stats["reb"]!, stats["ast"]!, stats["stl"]!, stats["blk"]!].filter((v) => v >= 10).length;
  if (dd >= 3) moments.push({ k: "triple-double", text: `Triple-double: ${stats["pts"]} points, ${stats["reb"]} rebounds, ${stats["ast"]} assists` });
  if (stats["pts"]! >= (level === "pro" ? 40 : level === "college" ? 32 : 28)) moments.push({ k: "big-night", text: `${stats["pts"]} points` });
  const out: GameResult = {
    mode: ask.mode,
    won: us > them,
    score: [us, them],
    stats,
    grade: g.plays > 0 ? g.grade() : 60,
    plays: g.plays,
    growth: growthEvents(by, LEVEL_GROWTH[level]),
    badgeXp: {},
    fired: {},
    wear: wearOf(stats, level),
    moments,
  };
  if (ask.goals) out.goals = ask.goals.map((x) => (stats[x.k] ?? 0) >= x.v);
  return out;
}
