/**
 * Turns a raw weekly stat line into fantasy points using one league's rules.
 * Stat keys come from our cached NFL feed (stats_json).
 */
import type { ScoringRules } from "./league-settings";
import { defenseYardsPoints, expectedDefenseYardsPoints, normalCdf } from "./defense-scoring";

export type StatLine = Record<string, number>;

/**
 * `expected: true` scores a PROJECTED line. Bonuses and brackets are steps, and
 * a step scored at the average is wrong in both directions: a 280-yard passing
 * projection is not a 0% shot at a 300-yard bonus, and a 102-yard rushing
 * projection is not a sure 100-yard game. Projected lines weight each bonus and
 * bracket by its chance instead. Actual results are always scored exactly.
 */
export interface ScoreOptions {
  expected?: boolean;
}

/** Typical one-game spread around a projected yardage total. */
export function yardsSd(key: string, mean: number) {
  if (key === "pass_yd") return Math.max(45, 0.28 * mean);
  return Math.max(12, 0.55 * mean);
}

/** Chance a projected stat reaches a bonus threshold. */
export function chanceAtLeast(key: string, mean: number, threshold: number) {
  if (!(mean > 0)) return 0;
  return 1 - normalCdf((threshold - 0.5 - mean) / yardsSd(key, mean));
}

/** Typical one-game spread of points a defense allows around its expectation. */
export const POINTS_ALLOWED_SD = 9.5;

const PA_BRACKETS: Array<[number, keyof ScoringRules]> = [
  [0.5, "def_pa_0"], [6.5, "def_pa_1_6"], [13.5, "def_pa_7_13"], [17.5, "def_pa_14_17"],
  [21.5, "def_pa_18_27"], [27.5, "def_pa_22_27"], [34.5, "def_pa_28_34"], [45.5, "def_pa_35_45"], [Infinity, "def_pa_46_plus"],
];

/** 22-27 points allowed: its own rule when the league splits it (ESPN), else the 18-27 rule. */
const pa2227 = (s: ScoringRules) => s.def_pa_22_27 ?? s.def_pa_18_27;

/** Points-allowed bracket points: exact for results, probability-weighted for projections. */
export function pointsAllowedPoints(pa: number, s: ScoringRules, expected = false): number {
  if (!expected) {
    return pa === 0 ? s.def_pa_0 : pa <= 6 ? s.def_pa_1_6 : pa <= 13 ? s.def_pa_7_13 : pa <= 17 ? s.def_pa_14_17 : pa <= 21 ? s.def_pa_18_27 : pa <= 27 ? pa2227(s) : pa <= 34 ? s.def_pa_28_34 : pa <= 45 ? s.def_pa_35_45 : s.def_pa_46_plus;
  }
  let prev = 0;
  let total = 0;
  for (const [upper, key] of PA_BRACKETS) {
    const cdf = upper === Infinity ? 1 : normalCdf((upper - pa) / POINTS_ALLOWED_SD);
    total += (cdf - prev) * (Number(key === "def_pa_22_27" ? pa2227(s) : s[key]) || 0);
    prev = cdf;
  }
  return total;
}

function n(stats: StatLine, key: string) {
  const v = stats[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Points per reception for a position, honouring the TE premium bonus. */
export function receptionValue(scoring: ScoringRules, position: string) {
  return scoring.rec + (position === "TE" ? scoring.rec_te_bonus ?? 0 : 0);
}

/**
 * The optional categories (first downs, yardage bonuses, returns, missed
 * extra points, all fumbles). Every rule defaults to 0, so leagues that never
 * set them score exactly as before. Each item is [label, count, points each].
 */
function extraParts(st: StatLine, position: string, s: ScoringRules, expected = false): [string, number, number][] {
  const r = (v: number | undefined) => v ?? 0;
  const bonus = (key: string, threshold: number) => (expected ? chanceAtLeast(key, n(st, key), threshold) : n(st, key) >= threshold ? 1 : 0);
  const parts: [string, number, number][] = [
    ["Passing first downs", n(st, "pass_fd"), r(s.pass_fd)],
    ["Rushing first downs", n(st, "rush_fd"), r(s.rush_fd)],
    ["Receiving first downs", n(st, "rec_fd"), r(s.rec_fd)],
    ["300+ passing yards", bonus("pass_yd", 300), r(s.bonus_pass_300)],
    ["400+ passing yards", bonus("pass_yd", 400), r(s.bonus_pass_400)],
    ["100+ rushing yards", bonus("rush_yd", 100), r(s.bonus_rush_100)],
    ["200+ rushing yards", bonus("rush_yd", 200), r(s.bonus_rush_200)],
    ["100+ receiving yards", bonus("rec_yd", 100), r(s.bonus_rec_100)],
    ["200+ receiving yards", bonus("rec_yd", 200), r(s.bonus_rec_200)],
    // Long TDs: counts use Sleeper's keys (official rows) and the live parser writes the same ones.
    ["40+ yd passing TD", n(st, "pass_td_40p"), r(s.pass_td_40)],
    ["50+ yd passing TD", n(st, "pass_td_50p"), r(s.pass_td_50)],
    ["40+ yd rushing TD", n(st, "rush_td_40p"), r(s.rush_td_40)],
    ["50+ yd rushing TD", n(st, "rush_td_50p"), r(s.rush_td_50)],
    ["40+ yd receiving TD", n(st, "rec_td_40p"), r(s.rec_td_40)],
    ["50+ yd receiving TD", n(st, "rec_td_50p"), r(s.rec_td_50)],
    ["Missed extra points", n(st, "xpmiss"), r(s.xp_miss)],
    ["Fumbles", n(st, "fum"), r(s.fum)],
  ];
  // Team defenses already score returns under their own D/ST rules.
  if (position !== "DEF") {
    parts.push(["Return yards", n(st, "kr_yd") + n(st, "pr_yd"), r(s.ret_yd)]);
    parts.push(["Return TD", n(st, "st_td"), r(s.st_td)]);
  }
  return parts;
}

function extraPoints(st: StatLine, position: string, s: ScoringRules, expected = false) {
  return extraParts(st, position, s, expected).reduce((sum, [, count, per]) => sum + count * per, 0);
}

export function scoreStatLine(stats: StatLine | null | undefined, position: string, s: ScoringRules, opts: ScoreOptions = {}): number {
  if (!stats) return 0;
  const expected = opts.expected === true;
  const st = stats;
  let pts = 0;

  pts += n(st, "pass_yd") * s.pass_yd;
  pts += n(st, "pass_td") * s.pass_td;
  pts += n(st, "pass_int") * s.pass_int;
  pts += n(st, "pass_2pt") * s.pass_2pt;

  pts += n(st, "rush_yd") * s.rush_yd;
  pts += n(st, "rush_td") * s.rush_td;
  pts += n(st, "rush_2pt") * s.rush_rec_2pt;

  pts += n(st, "rec") * receptionValue(s, position);
  pts += n(st, "rec_yd") * s.rec_yd;
  pts += n(st, "rec_td") * s.rec_td;
  pts += n(st, "rec_2pt") * s.rush_rec_2pt;

  pts += n(st, "fum_lost") * s.fum_lost;
  pts += extraPoints(st, position, s, expected);

  // Kicking
  const short = n(st, "fgm_0_19") + n(st, "fgm_20_29") + n(st, "fgm_30_39");
  pts += short * s.fg_0_39;
  pts += n(st, "fgm_40_49") * s.fg_40_49;
  pts += n(st, "fgm_50_59") * s.fg_50_plus + n(st, "fgm_60p") * (s.fg_60_plus || s.fg_50_plus);
  pts += n(st, "fgmiss") * s.fg_miss;
  pts += n(st, "xpm") * s.xp;

  // Team defense / special teams.
  // The feed sometimes carries the same event under more than one key
  // (int/def_int, def_td/def_st_td/st_td). Take one value per event so a
  // defense is never paid twice for the same play.
  if (position === "DEF") {
    pts += n(st, "sack") * s.def_sack;
    pts += (st["def_int"] !== undefined ? n(st, "def_int") : n(st, "int")) * s.def_int;
    pts += n(st, "fum_rec") * s.def_fum_rec;
    const tds =
      st["def_st_td"] !== undefined ? n(st, "def_st_td") : n(st, "def_td") + n(st, "st_td");
    pts += tds * s.def_td;
    pts += n(st, "safe") * s.def_safety;
    pts += n(st, "blk_kick") * (s.def_block_kick ?? 0);
    pts += expected ? expectedDefenseYardsPoints(st["yds_allow"], s) : defenseYardsPoints(st["yds_allow"], s);

    if (st["pts_allow"] !== undefined) pts += pointsAllowedPoints(n(st, "pts_allow"), s, expected);
  }

  return Math.round(pts * 100) / 100;
}

/** Score a projected stat line (bonuses and brackets weighted by their chance). */
export function scoreProjection(stats: StatLine | null | undefined, position: string, s: ScoringRules): number {
  return scoreStatLine(stats, position, s, { expected: true });
}

export interface PointPart { label: string; value: string; points: number }

/** The same math as scoreStatLine, itemised: each stat with the points it earned. */
export function scoreBreakdown(stats: StatLine | null | undefined, position: string, s: ScoringRules, opts: ScoreOptions = {}): PointPart[] {
  if (!stats) return [];
  const expected = opts.expected === true;
  const out: PointPart[] = [];
  const add = (label: string, count: number, per: number, value = String(Math.round(count * 10) / 10)) => {
    if (!count) return;
    const pts = Math.round(count * per * 100) / 100;
    out.push({ label, value, points: pts });
  };
  const st = stats;
  add("Passing yards", n(st, "pass_yd"), s.pass_yd);
  add("Passing TD", n(st, "pass_td"), s.pass_td);
  add("Interceptions", n(st, "pass_int"), s.pass_int);
  add("Passing 2-pt", n(st, "pass_2pt"), s.pass_2pt);
  add("Rushing yards", n(st, "rush_yd"), s.rush_yd);
  add("Rushing TD", n(st, "rush_td"), s.rush_td);
  add("Rushing 2-pt", n(st, "rush_2pt"), s.rush_rec_2pt);
  add("Receptions", n(st, "rec"), receptionValue(s, position));
  add("Receiving yards", n(st, "rec_yd"), s.rec_yd);
  add("Receiving TD", n(st, "rec_td"), s.rec_td);
  add("Receiving 2-pt", n(st, "rec_2pt"), s.rush_rec_2pt);
  add("Fumbles lost", n(st, "fum_lost"), s.fum_lost);
  for (const [label, count, per] of extraParts(st, position, s, expected)) add(label, count, per);
  add("FG 0-39", n(st, "fgm_0_19") + n(st, "fgm_20_29") + n(st, "fgm_30_39"), s.fg_0_39);
  add("FG 40-49", n(st, "fgm_40_49"), s.fg_40_49);
  add("FG 50+", n(st, "fgm_50_59") + (s.fg_60_plus ? 0 : n(st, "fgm_60p")), s.fg_50_plus);
  if (s.fg_60_plus) add("FG 60+", n(st, "fgm_60p"), s.fg_60_plus);
  add("FG missed", n(st, "fgmiss"), s.fg_miss);
  add("Extra points", n(st, "xpm"), s.xp);
  if (position === "DEF") {
    add("Sacks", n(st, "sack"), s.def_sack);
    add("Interceptions", st["def_int"] !== undefined ? n(st, "def_int") : n(st, "int"), s.def_int);
    add("Fumble recoveries", n(st, "fum_rec"), s.def_fum_rec);
    add("Defensive/ST TD", st["def_st_td"] !== undefined ? n(st, "def_st_td") : n(st, "def_td") + n(st, "st_td"), s.def_td);
    add("Safeties", n(st, "safe"), s.def_safety);
    add("Blocked kicks", n(st, "blk_kick"), s.def_block_kick ?? 0);
    if (st["yds_allow"] !== undefined) {
      const ya = n(st, "yds_allow");
      const pts = expected ? Math.round(expectedDefenseYardsPoints(ya, s) * 100) / 100 : defenseYardsPoints(st["yds_allow"], s);
      out.push({ label: "Yards allowed", value: String(Math.round(ya)), points: pts });
    }
    if (st["pts_allow"] !== undefined) {
      const pa = n(st, "pts_allow");
      out.push({ label: "Points allowed", value: String(Math.round(pa * 10) / 10), points: Math.round(pointsAllowedPoints(pa, s, expected) * 100) / 100 });
    }
  }
  return out.filter((p) => p.points !== 0);
}
