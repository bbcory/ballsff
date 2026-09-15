/**
 * Position-aware live stat line, the way a fantasy app shows it: only the
 * categories that matter for that position, and only when they are non-zero.
 * Pure and client-safe so matchup rows, roster rows and the player card all
 * format identically.
 */

export type RawStats = Record<string, number> | null | undefined;

export interface StatPart {
  label: string;
  value: string;
}

function n(stats: RawStats, key: string) {
  const v = stats?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function push(parts: StatPart[], value: number, label: string, always = false) {
  if (!always && !value) return;
  parts.push({ label, value: String(Math.round(value * 10) / 10) });
}

export function statParts(stats: RawStats, position: string): StatPart[] {
  if (!stats) return [];
  const pos = (position || "").toUpperCase();
  const parts: StatPart[] = [];

  if (pos === "QB") {
    const attempts = n(stats, "pass_att");
    const completions = n(stats, "pass_cmp");
    if (attempts) parts.push({ label: "cmp", value: `${Math.round(completions)}/${Math.round(attempts)}` });
    push(parts, n(stats, "pass_yd"), "pass yds", attempts > 0);
    push(parts, n(stats, "pass_td"), "pass TD");
    push(parts, n(stats, "pass_int"), "INT");
    push(parts, n(stats, "rush_yd"), "rush yds");
    push(parts, n(stats, "rush_td"), "rush TD");
  } else if (pos === "RB") {
    const carries = n(stats, "rush_att");
    push(parts, carries, "car");
    push(parts, n(stats, "rush_yd"), "rush yds", carries > 0);
    push(parts, n(stats, "rush_td"), "rush TD");
    push(parts, n(stats, "rec"), "rec");
    push(parts, n(stats, "rec_yd"), "rec yds");
    push(parts, n(stats, "rec_td"), "rec TD");
  } else if (pos === "WR" || pos === "TE") {
    const rec = n(stats, "rec");
    push(parts, rec, "rec");
    push(parts, n(stats, "rec_yd"), "rec yds", rec > 0);
    push(parts, n(stats, "rec_td"), "rec TD");
    push(parts, n(stats, "rush_yd"), "rush yds");
    push(parts, n(stats, "rush_td"), "rush TD");
  } else if (pos === "K") {
    const made = n(stats, "fgm_0_19") + n(stats, "fgm_20_29") + n(stats, "fgm_30_39") + n(stats, "fgm_40_49") + n(stats, "fgm_50_59") + n(stats, "fgm_60p");
    const missed = n(stats, "fgmiss");
    if (made || missed) parts.push({ label: "FG", value: `${Math.round(made)}/${Math.round(made + missed)}` });
    push(parts, n(stats, "xpm"), "XP");
  } else if (pos === "DEF" || pos === "DST" || pos === "D/ST") {
    if (stats["pts_allow"] !== undefined) parts.push({ label: "pts allow", value: String(Math.round(n(stats, "pts_allow"))) });
    push(parts, n(stats, "sack"), "sack");
    const picks = stats["def_int"] !== undefined ? n(stats, "def_int") : n(stats, "int");
    push(parts, picks + n(stats, "fum_rec"), "TO");
    const tds = stats["def_st_td"] !== undefined ? n(stats, "def_st_td") : n(stats, "def_td") + n(stats, "st_td");
    push(parts, tds, "TD");
  } else {
    push(parts, n(stats, "rec"), "rec");
    push(parts, n(stats, "rec_yd"), "rec yds");
    push(parts, n(stats, "rush_yd"), "rush yds");
  }

  const fumbles = n(stats, "fum_lost");
  if (fumbles && pos !== "DEF") push(parts, fumbles, "FUM");

  return parts;
}

/** One compact line, e.g. "5 rec, 62 rec yds, 1 rec TD". */
export function formatStatLine(stats: RawStats, position: string): string {
  return statParts(stats, position)
    .map((p) => `${p.value} ${p.label}`)
    .join(", ");
}
