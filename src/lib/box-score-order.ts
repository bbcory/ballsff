import { isHoops } from "@/lib/sports-config";
import type { SportKey } from "./sports-config";

export interface OrderableBoxScoreRow {
  athleteId: string;
  values: string[];
}

export interface BoxScoreGrade {
  athleteId: string;
  score: number;
}

function numericValue(value: string | undefined): number {
  if (!value || value === "-" || value === "--" || value === "—") return Number.NEGATIVE_INFINITY;
  const clock = value.match(/^(\d+):(\d{1,2})$/);
  if (clock) return Number(clock[1]) + Number(clock[2]) / 60;
  const cleaned = value.replace(/,/g, "").replace(/[^0-9.\-]/g, "");
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : Number.NEGATIVE_INFINITY;
}

function columnIndex(columns: string[], patterns: RegExp[]) {
  const normalized = columns.map((column) => column.replace(/[^A-Za-z]/g, ""));
  for (const pattern of patterns) {
    const index = normalized.findIndex((column) => pattern.test(column));
    if (index >= 0) return index;
  }
  return -1;
}

/**
 * Basketball column order: production first (PTS REB AST STL BLK), then the
 * shooting stats, then rebounds detail, +/- and turnovers last. Unknown
 * columns keep their feed order after the known ones.
 */
const BASKETBALL_RANKS = ["MIN", "PTS", "REB", "AST", "STL", "BLK", "FG", "FG%", "3PT", "3P%", "FT", "FT%", "OREB", "DREB", "+/-", "TO"];

export function orderBasketballColumns(columns: string[]): number[] {
  const rank = (label: string) => {
    const index = BASKETBALL_RANKS.indexOf(label.trim().toUpperCase().replace(/\s+/g, ""));
    return index >= 0 ? index : BASKETBALL_RANKS.length + columns.indexOf(label);
  };
  return columns.map((_, index) => index).sort((a, b) => rank(columns[a] ?? "") - rank(columns[b] ?? ""));
}

/** Pick the most useful fallback column when a live BB Score has not arrived. */
export function boxScoreFallbackColumn(sport: SportKey, title: string, columns: string[]) {
  if (isHoops(sport) || sport === "nhl") {
    const minutes = columnIndex(columns, [/^(min|minutes|toi|timeonice)$/i]);
    if (minutes >= 0) return minutes;
  }

  const section = title.toLowerCase();
  const patterns = section.includes("pass")
    ? [/^(yds|yards|passingyards)$/i, /^(td|touchdowns|passingtouchdowns)$/i]
    : section.includes("rush") || section.includes("receiv") || section.includes("return")
      ? [/^(yds|yards|rushingyards|receivingyards|returnyards)$/i, /^(td|touchdowns)$/i]
      : section.includes("defen")
        ? [/^(tot|total|totaltackles|tackles)$/i, /^sacks$/i, /^interceptions$/i]
        : section.includes("pitch")
          ? [/^(ip|inningspitched)$/i, /^(so|k|strikeouts)$/i]
          : section.includes("batt")
            ? [/^(h|hits)$/i, /^(hr|homeruns)$/i, /^(rbi)$/i]
            : section.includes("goal")
              ? [/^(sv|saves)$/i, /^(toi|min|minutes)$/i]
              : [/^(pts|points|goals|g|h|hits|yds|yards|sv|saves)$/i];

  const primary = columnIndex(columns, patterns);
  if (primary >= 0) return primary;
  return columns.length > 0 ? 0 : -1;
}

/**
 * The columns a category is sorted by, the way ESPN and other box scores do it (Nov 29, 2026,
 * Cory): football by the category's main stat (passing / rushing / receiving / return yards,
 * tackles, interceptions, kicking points, punts), basketball by minutes, everything else by its
 * main counting stat. An empty list keeps the feed's own order: baseball's batting order and
 * pitchers in order of appearance, hockey lines and soccer lineups.
 */
export function boxScoreSortColumns(sport: SportKey, title: string, columns: string[]): number[] {
  const s = String(sport);
  if (s === "mlb" || s === "ncaabsb" || s === "nhl" || s === "soccer") return [];
  if (isHoops(sport)) {
    return [columnIndex(columns, [/^(min|minutes)$/i]), columnIndex(columns, [/^(pts|points)$/i])].filter((i) => i >= 0);
  }
  const section = title.toLowerCase();
  const pick = (...sets: RegExp[][]) => sets.map((p) => columnIndex(columns, p)).filter((i, n, all) => i >= 0 && all.indexOf(i) === n);
  if (section.includes("pass")) return pick([/^(yds|yards|passingyards)$/i], [/^(td|touchdowns|passingtouchdowns)$/i]);
  if (section.includes("rush") || section.includes("receiv") || section.includes("return")) return pick([/^(yds|yards|rushingyards|receivingyards|returnyards)$/i], [/^(td|touchdowns)$/i], [/^(rec|receptions|car|carries|no)$/i]);
  if (section.includes("interc")) return pick([/^(int|interceptions)$/i], [/^(yds|yards)$/i]);
  if (section.includes("fumbl")) return pick([/^(fum|fumbles)$/i], [/^(lost)$/i]);
  if (section.includes("defen")) return pick([/^(tot|total|totaltackles|tackles)$/i], [/^(sacks|sack)$/i], [/^(solo)$/i]);
  if (section.includes("kick")) return pick([/^(pts|points)$/i], [/^(fg)$/i]);
  if (section.includes("punt")) return pick([/^(no|punts)$/i], [/^(yds|yards)$/i]);
  const fallback = boxScoreFallbackColumn(sport, title, columns);
  return fallback >= 0 ? [fallback] : [];
}

/**
 * Stat order like other box scores (boxScoreSortColumns), then BB Score, then the feed's order.
 * Categories that keep the feed order (baseball, hockey, soccer) are returned as they came.
 */
export function orderBoxScoreRows<T extends OrderableBoxScoreRow>(
  rows: T[],
  columns: string[],
  title: string,
  sport: SportKey,
  grades: BoxScoreGrade[],
): T[] {
  const keys = boxScoreSortColumns(sport, title, columns);
  if (!keys.length) return rows;
  const scores = new Map(grades.map((grade) => [grade.athleteId, grade.score]));
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      for (const k of keys) {
        const av = numericValue(a.row.values[k]);
        const bv = numericValue(b.row.values[k]);
        if (av !== bv) {
          if (av === Number.NEGATIVE_INFINITY) return 1;
          if (bv === Number.NEGATIVE_INFINITY) return -1;
          return bv - av;
        }
      }
      const as = scores.get(a.row.athleteId);
      const bs = scores.get(b.row.athleteId);
      if (as != null && bs != null && as !== bs) return bs - as;
      if (as != null && bs == null) return -1;
      if (bs != null && as == null) return 1;
      return a.index - b.index;
    })
    .map(({ row }) => row);
}
