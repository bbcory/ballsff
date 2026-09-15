/**
 * Turns a raw weekly stat line into fantasy points using one league's rules.
 * Stat keys come from our cached NFL feed (stats_json).
 */
import type { ScoringRules } from "./league-settings";

export type StatLine = Record<string, number>;

function n(stats: StatLine, key: string) {
  const v = stats[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Points per reception for a position, honouring the TE premium bonus. */
export function receptionValue(scoring: ScoringRules, position: string) {
  return scoring.rec + (position === "TE" ? scoring.rec_te_bonus ?? 0 : 0);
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
