/**
 * Turns a raw weekly stat line into fantasy points using one league's rules.
 * Stat keys come from our cached NFL feed (stats_json).
 */
import type { ScoringRules } from "./league-settings";
import { defenseYardsPoints } from "./defense-scoring";

export type StatLine = Record<string, number>;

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
function extraParts(st: StatLine, position: string, s: ScoringRules): [string, number, number][] {
  const r = (v: number | undefined) => v ?? 0;
  const parts: [string, number, number][] = [
    ["Passing first downs", n(st, "pass_fd"), r(s.pass_fd)],
    ["Rushing first downs", n(st, "rush_fd"), r(s.rush_fd)],
    ["Receiving first downs", n(st, "rec_fd"), r(s.rec_fd)],
    ["300+ passing yards", n(st, "pass_yd") >= 300 ? 1 : 0, r(s.bonus_pass_300)],
    ["400+ passing yards", n(st, "pass_yd") >= 400 ? 1 : 0, r(s.bonus_pass_400)],
    ["100+ rushing yards", n(st, "rush_yd") >= 100 ? 1 : 0, r(s.bonus_rush_100)],
    ["200+ rushing yards", n(st, "rush_yd") >= 200 ? 1 : 0, r(s.bonus_rush_200)],
    ["100+ receiving yards", n(st, "rec_yd") >= 100 ? 1 : 0, r(s.bonus_rec_100)],
    ["200+ receiving yards", n(st, "rec_yd") >= 200 ? 1 : 0, r(s.bonus_rec_200)],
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

function extraPoints(st: StatLine, position: string, s: ScoringRules) {
  return extraParts(st, position, s).reduce((sum, [, count, per]) => sum + count * per, 0);
}

export function scoreStatLine(stats: StatLine | null | undefined, position: string, s: ScoringRules): number {
  if (!stats) return 0;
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
  pts += extraPoints(st, position, s);

  // Kicking
  const short = n(st, "fgm_0_19") + n(st, "fgm_20_29") + n(st, "fgm_30_39");
  pts += short * s.fg_0_39;
  pts += n(st, "fgm_40_49") * s.fg_40_49;
  pts += (n(st, "fgm_50_59") + n(st, "fgm_60p")) * s.fg_50_plus;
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
    pts += defenseYardsPoints(st["yds_allow"], s);

    if (st["pts_allow"] !== undefined) {
      const pa = n(st, "pts_allow");
      pts +=
        pa === 0
          ? s.def_pa_0
          : pa <= 6
            ? s.def_pa_1_6
            : pa <= 13
              ? s.def_pa_7_13
              : pa <= 17
                ? s.def_pa_14_17
                : pa <= 27
                  ? s.def_pa_18_27
                  : pa <= 34
                    ? s.def_pa_28_34
                    : pa <= 45
                      ? s.def_pa_35_45
                      : s.def_pa_46_plus;
    }
  }

  return Math.round(pts * 100) / 100;
}

export interface PointPart { label: string; value: string; points: number }

/** The same math as scoreStatLine, itemised: each stat with the points it earned. */
export function scoreBreakdown(stats: StatLine | null | undefined, position: string, s: ScoringRules): PointPart[] {
  if (!stats) return [];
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
  for (const [label, count, per] of extraParts(st, position, s)) add(label, count, per);
  add("FG 0-39", n(st, "fgm_0_19") + n(st, "fgm_20_29") + n(st, "fgm_30_39"), s.fg_0_39);
  add("FG 40-49", n(st, "fgm_40_49"), s.fg_40_49);
  add("FG 50+", n(st, "fgm_50_59") + n(st, "fgm_60p"), s.fg_50_plus);
  add("FG missed", n(st, "fgmiss"), s.fg_miss);
  add("Extra points", n(st, "xpm"), s.xp);
  if (position === "DEF") {
    add("Sacks", n(st, "sack"), s.def_sack);
    add("Interceptions", st["def_int"] !== undefined ? n(st, "def_int") : n(st, "int"), s.def_int);
    add("Fumble recoveries", n(st, "fum_rec"), s.def_fum_rec);
    add("Defensive/ST TD", st["def_st_td"] !== undefined ? n(st, "def_st_td") : n(st, "def_td") + n(st, "st_td"), s.def_td);
    add("Safeties", n(st, "safe"), s.def_safety);
    add("Blocked kicks", n(st, "blk_kick"), s.def_block_kick ?? 0);
    if (st["yds_allow"] !== undefined) out.push({ label: "Yards allowed", value: String(n(st, "yds_allow")), points: defenseYardsPoints(st["yds_allow"], s) });
    if (st["pts_allow"] !== undefined) {
      const pa = n(st, "pts_allow");
      const pts = pa === 0 ? s.def_pa_0 : pa <= 6 ? s.def_pa_1_6 : pa <= 13 ? s.def_pa_7_13 : pa <= 17 ? s.def_pa_14_17 : pa <= 27 ? s.def_pa_18_27 : pa <= 34 ? s.def_pa_28_34 : pa <= 45 ? s.def_pa_35_45 : s.def_pa_46_plus;
      out.push({ label: "Points allowed", value: String(pa), points: pts });
    }
  }
  return out.filter((p) => p.points !== 0);
}
