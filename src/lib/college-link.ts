/**
 * A pro's college seasons (Dec 12, 2026, Cory: comparing Jeremiah Smith with Ja'Marr Chase's
 * LSU years). The outside source keeps one athlete number across a sport's leagues, so a pro's
 * college record is the same number asked under the college league. Checked for football
 * (Chase, LSU 2018 and 2019) and basketball (Zion Williamson, Duke 2018-19). Hockey has no
 * college league in the app, so NHL players have none. Pure.
 */
import type { SportKey } from "./sports-config";

export const PRO_TO_COLLEGE: Partial<Record<SportKey, SportKey>> = { nfl: "ncaaf", nba: "ncaam", wnba: "ncaaw", mlb: "ncaabsb" };
export const COLLEGE_TO_PRO: Partial<Record<SportKey, SportKey[]>> = { ncaaf: ["nfl"], ncaam: ["nba"], ncaaw: ["wnba"], ncaabsb: ["mlb"] };

export const collegeOf = (sport: SportKey): SportKey | null => PRO_TO_COLLEGE[sport] ?? null;
/** A player found in `hit` can be compared on the `tab` sport's screen through his college seasons. */
export const playsCollegeIn = (hit: SportKey, tab: SportKey): boolean => (COLLEGE_TO_PRO[tab] ?? []).includes(hit);

export interface SeasonRow {
  /** Unique within one player: college seasons are prefixed so "2019" at LSU never clashes with a pro "2019". */
  key: string;
  season: string;
  team: string;
  labels: string[];
  values: string[];
  college: boolean;
}

type Career = { labels: string[]; rows: { season: string; team: string; values: string[] }[] } | null | undefined;
const TOTAL = /^(TOT|TOTAL|\d+TM)$/i;

/** One line per season (the last row of a season is its combined line), with every team he played for that season. */
function rowsOf(career: Career, college: boolean): SeasonRow[] {
  if (!career) return [];
  const by = new Map<string, SeasonRow>();
  for (const r of career.rows) {
    const teams = [...new Set(career.rows.filter((x) => x.season === r.season).map((x) => x.team).filter((t) => t && !TOTAL.test(t)))].join("/");
    by.set(r.season, { key: `${college ? "c:" : ""}${r.season}`, season: r.season, team: teams, labels: career.labels, values: r.values, college });
  }
  return [...by.values()];
}

/** Every season on record for a player, oldest first: college years, then pro years. */
export function allSeasons(page: { career?: Career; college?: Career } | null | undefined): SeasonRow[] {
  if (!page) return [];
  return [...rowsOf(page.college, true), ...rowsOf(page.career, false)];
}
