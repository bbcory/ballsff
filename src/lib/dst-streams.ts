/**
 * Defense (D/ST) streams model (pure, tested in tests/team-context.test.ts).
 *
 * Expected D/ST points for any week, built piece by piece — sacks, interceptions,
 * fumble recoveries, defensive/return TDs, safeties, points allowed and yards
 * allowed — then scored with the league's own rules (including points-allowed
 * and yards-allowed brackets, as expected values).
 *
 * Inputs (season to date, leaning on league average for the first few games):
 *   - the defense: sacks, interceptions, return TDs, points and yards allowed;
 *   - the opponent's offense: sacks taken, interceptions thrown, fumbles lost,
 *     points and yards per game;
 *   - the opponent's implied total from the betting line (this week), or an
 *     estimate from the two teams' scoring (later weeks);
 *   - home field, wind and cold (forecast this week, usual weather later).
 *
 * Weights fitted on nflverse play-by-play, 2021 through week 9 of 2026 (2,386
 * team-games, only games before each predicted week). On replay this picks the
 * week's top-12 defenses 53% of the time with a line (51.5% without), against
 * 48% for the old "own scoring + opponent's points allowed to defenses" blend.
 * Biggest drivers: the opponent's implied total and how often the opposing QB
 * gets sacked; a defense's own sack total matters far less than the QB it faces.
 * Fumble recoveries and return TDs are close to pure luck.
 */
import { kickVenue, type KickVenue } from "./kicker-streams";
import { expectedDefenseYardsPoints } from "./defense-scoring";
import type { ScoringRules } from "./league-settings";
import { pointsAllowedPoints } from "./scoring";
import type { TeamAgg, TeamContext } from "./team-context";

export const DST_MODEL = {
  shrinkGames: 3,
  sacks: { c: 2.0298, def: 0.1638, opp: 0.4702, implied: -0.052, wind: -0.0144 },
  ints: { c: 0.8924, def: 0.2545, opp: 0.0422, implied: -0.016 },
  fumRec: { c: 0.4853, opp: 0.0564 },
  tds: { c: 0.2186, def: 0.1071, implied: -0.0052 },
  safeties: 0.023,
  /** Points allowed with a posted line. */
  paLine: { c: 4.7571, implied: 1.1573, def: -0.2126, opp: -0.1266, wind: -0.1622, home: -0.1727 },
  /** Points allowed without a line (later weeks). */
  paNoLine: { c: -1.651, def: 0.359, opp: 0.781, wind: -0.317, cold: -0.076, home: -2.116 },
  yards: { c: 139.8568, def: 0.0961, opp: 0.0126, implied: 7.8554 },
  /** Opponent implied total estimated from the two teams' scoring, for sacks/INTs/TDs/yards. */
  impliedEst: { c: -5.6528, def: 0.4937, opp: 0.7795, home: -1.6786 },
} as const;

type PerGame = { sacks: number; ints: number; fumLost: number; dtd: number; pts: number; yds: number };
const KEYS: (keyof PerGame)[] = ["sacks", "ints", "fumLost", "dtd", "pts", "yds"];

function leagueAvg(ctx: TeamContext, side: "off" | "def"): PerGame | null {
  const rows = Object.values(ctx[side]).filter((a) => a.games > 0);
  const g = rows.reduce((s, a) => s + a.games, 0);
  if (!g) return null;
  return Object.fromEntries(KEYS.map((k) => [k, rows.reduce((s, a) => s + a[k], 0) / g])) as PerGame;
}

function perGame(a: TeamAgg | undefined, lg: PerGame): PerGame {
  const g = a?.games ?? 0, k = DST_MODEL.shrinkGames;
  return Object.fromEntries(KEYS.map((key) => [key, ((a?.[key] ?? 0) + k * lg[key]) / (g + k)])) as PerGame;
}

export interface DstExpected {
  sacks: number;
  ints: number;
  fumRec: number;
  tds: number;
  safeties: number;
  pointsAllowed: number;
  yardsAllowed: number;
  /** Opponent's implied points used, and where it came from. */
  implied: number;
  impliedSource: "line" | "estimate";
}

/** Expected box score for `def` against `opp`'s offense. */
export function dstExpected(ctx: TeamContext | null | undefined, def: string, opp: string, opts: { home: boolean; venue: KickVenue; line?: number | null | undefined }): DstExpected | null {
  if (!ctx) return null;
  const lgD = leagueAvg(ctx, "def"), lgO = leagueAvg(ctx, "off");
  if (!lgD || !lgO) return null;
  const d = perGame(ctx.def[def], lgD), o = perGame(ctx.off[opp], lgO);
  const M = DST_MODEL;
  const home = opts.home ? 1 : 0;
  const wind = !opts.venue.indoor && opts.venue.windMph !== null ? Math.max(0, opts.venue.windMph - 10) : 0;
  const cold = !opts.venue.indoor && opts.venue.tempF !== null ? Math.max(0, 45 - opts.venue.tempF) : 0;
  const hasLine = opts.line !== null && opts.line !== undefined && Number.isFinite(opts.line);
  const implied = hasLine ? opts.line! : M.impliedEst.c + M.impliedEst.def * d.pts + M.impliedEst.opp * o.pts + M.impliedEst.home * home;
  const pa = hasLine
    ? M.paLine.c + M.paLine.implied * implied + M.paLine.def * d.pts + M.paLine.opp * o.pts + M.paLine.wind * wind + M.paLine.home * home
    : M.paNoLine.c + M.paNoLine.def * d.pts + M.paNoLine.opp * o.pts + M.paNoLine.wind * wind + M.paNoLine.cold * cold + M.paNoLine.home * home;
  const pos = (n: number) => Math.max(0, n);
  return {
    sacks: round2(pos(M.sacks.c + M.sacks.def * d.sacks + M.sacks.opp * o.sacks + M.sacks.implied * implied + M.sacks.wind * wind)),
    ints: round2(pos(M.ints.c + M.ints.def * d.ints + M.ints.opp * o.ints + M.ints.implied * implied)),
    fumRec: round2(pos(M.fumRec.c + M.fumRec.opp * o.fumLost)),
    tds: round2(pos(M.tds.c + M.tds.def * d.dtd + M.tds.implied * implied)),
    safeties: M.safeties,
    pointsAllowed: round1(pos(pa)),
    yardsAllowed: Math.round(pos(M.yards.c + M.yards.def * d.yds + M.yards.opp * o.yds + M.yards.implied * implied)),
    implied: round1(implied),
    impliedSource: hasLine ? "line" : "estimate",
  };
}

export interface DstPointParts { sacks: number; takeaways: number; tds: number; pointsAllowed: number; yards: number }

/** Score an expected box score with league rules (brackets as expected values). */
export function dstPoints(e: DstExpected, rules: ScoringRules): { points: number; parts: DstPointParts } {
  const parts: DstPointParts = {
    sacks: round1(e.sacks * rules.def_sack),
    takeaways: round1(e.ints * rules.def_int + e.fumRec * rules.def_fum_rec),
    tds: round1(e.tds * rules.def_td + e.safeties * rules.def_safety),
    pointsAllowed: round1(pointsAllowedPoints(e.pointsAllowed, rules, true)),
    yards: round1(expectedDefenseYardsPoints(e.yardsAllowed, rules)),
  };
  const points = parts.sacks + parts.takeaways + parts.tds + parts.pointsAllowed + parts.yards;
  return { points: round1(points), parts };
}

export interface DstCell {
  week: number;
  opp: string | null;
  home: boolean;
  points: number | null;
  expected: DstExpected | null;
  parts: DstPointParts | null;
  venue: KickVenue | null;
}

/** One defense's weeks. This week uses the posted line and forecast. */
export function dstWeeks(ctx: TeamContext | null | undefined, team: string, weeks: number[], fromWeek: number, games: { week: number; home: string; away: string }[], odds: { home: string; away: string; impliedHome: number | null; impliedAway: number | null }[], weather: { home: string; windMph: number | null; tempF: number | null; dome: boolean }[], rules: ScoringRules): DstCell[] {
  const wx = new Map(weather.map((w) => [w.home, w]));
  return weeks.map((week) => {
    const g = games.find((x) => x.week === week && (x.home === team || x.away === team));
    if (!g) return { week, opp: null, home: false, points: null, expected: null, parts: null, venue: null };
    const home = g.home === team, opp = home ? g.away : g.home;
    const thisWeek = week === fromWeek;
    const o = thisWeek ? odds.find((x) => x.home === g.home && x.away === g.away) : undefined;
    const line = o ? (home ? o.impliedAway : o.impliedHome) : null;
    const venue = kickVenue(g.home, week, thisWeek ? wx.get(g.home) ?? null : null);
    const expected = dstExpected(ctx, team, opp, { home, venue, line });
    if (!expected) return { week, opp, home, points: null, expected: null, parts: null, venue };
    const { points, parts } = dstPoints(expected, rules);
    return { week, opp, home, points, expected, parts, venue };
  });
}

function round1(n: number) { return Math.round(n * 10) / 10; }
function round2(n: number) { return Math.round(n * 100) / 100; }
