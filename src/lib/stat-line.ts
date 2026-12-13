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

/**
 * The full box for one player's game sheet (Dec 13, 2026; Cory: "I want targets and what not to
 * show up on here too"). The compact line above leaves out targets, carries for receivers and
 * zeros; a fan reading one player's game wants all of it: a receiver with 0 catches on 4 targets is
 * a different day from one who was never thrown to. Once the game has started the position's core
 * boxes show even at 0 (a player with no stats isn't in the box score yet, so 0 is the truth).
 * Targets only show where the feed reports them.
 */
export function fullStatParts(stats: RawStats, position: string, started: boolean): StatPart[] {
  const s = stats ?? {};
  const pos = (position || "").toUpperCase();
  const has = (k: string) => typeof s[k] === "number";
  const parts: StatPart[] = [];
  const add = (value: number, label: string, core = false) => push(parts, value, label, core && started);
  const twoPt = n(s, "pass_2pt") + n(s, "rush_2pt") + n(s, "rec_2pt");
  const receiving = (core: boolean) => {
    const tgt = n(s, "rec_tgt");
    const rec = n(s, "rec");
    if (has("rec_tgt") || (core && started)) add(tgt, "targets", core);
    add(rec, "rec", core);
    add(n(s, "rec_yd"), "rec yds", core);
    add(n(s, "rec_td"), "rec TD", core);
    if (rec > 0) parts.push({ label: "yds / rec", value: (n(s, "rec_yd") / rec).toFixed(1) });
    if (tgt > 0 && tgt >= rec) parts.push({ label: "catch rate", value: `${Math.round((rec / tgt) * 100)}%` });
  };
  const rushing = (core: boolean) => {
    const car = n(s, "rush_att");
    add(car, "carries", core);
    add(n(s, "rush_yd"), "rush yds", core);
    add(n(s, "rush_td"), "rush TD", core);
    if (car > 0) parts.push({ label: "yds / carry", value: (n(s, "rush_yd") / car).toFixed(1) });
  };

  if (pos === "QB") {
    const att = n(s, "pass_att");
    if (att || started) parts.push({ label: "cmp / att", value: `${Math.round(n(s, "pass_cmp"))}/${Math.round(att)}` });
    add(n(s, "pass_yd"), "pass yds", true);
    add(n(s, "pass_td"), "pass TD", true);
    add(n(s, "pass_int"), "INT", true);
    if (att > 0) parts.push({ label: "yds / att", value: (n(s, "pass_yd") / att).toFixed(1) });
    rushing(false);
    receiving(false);
  } else if (pos === "RB") {
    rushing(true);
    receiving(true);
  } else if (pos === "WR" || pos === "TE") {
    receiving(true);
    rushing(false);
  } else {
    return statParts(stats, position);
  }
  add(twoPt, "2-pt");
  add(n(s, "fum_lost"), "fumbles lost");
  return parts;
}

/** One compact line, e.g. "5 rec, 62 rec yds, 1 rec TD". */
export function formatStatLine(stats: RawStats, position: string): string {
  return statParts(stats, position)
    .map((p) => `${p.value} ${p.label}`)
    .join(", ");
}
