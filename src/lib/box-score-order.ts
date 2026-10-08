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
  return columns.map((_, index) => index).sort((a, b) => rank(columns[a]) - rank(columns[b]));
}

/** Permute columns, values and totals together for a reordered box score. */
export function applyColumnOrder<T>(columns: string[], values: (values: string[]) => string[][], order: number[]) {
  return {
    columns: order.map((index) => columns[index]),
    rows: values(columns).map((row) => order.map((index) => row[index])),
  };
}

/** Pick the most useful fallback column when a live BB Score has not arrived. */
export function boxScoreFallbackColumn(sport: SportKey, title: string, columns: string[]) {
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw" || sport === "nhl") {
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

/** BB Score first; missing grades use a sport-aware stat and stable feed-order ties. */
export function orderBoxScoreRows<T extends OrderableBoxScoreRow>(
  rows: T[],
  columns: string[],
  title: string,
  sport: SportKey,
  grades: BoxScoreGrade[],
): T[] {
  const scores = new Map(grades.map((grade) => [grade.athleteId, grade.score]));
  const fallbackIndex = boxScoreFallbackColumn(sport, title, columns);

  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aScore = scores.get(a.row.athleteId);
      const bScore = scores.get(b.row.athleteId);
      if (aScore != null || bScore != null) {
        if (aScore == null) return 1;
        if (bScore == null) return -1;
        if (aScore !== bScore) return bScore - aScore;
      }

      if (fallbackIndex >= 0) {
        const statDifference = numericValue(b.row.values[fallbackIndex]) - numericValue(a.row.values[fallbackIndex]);
        if (Number.isFinite(statDifference) && statDifference !== 0) return statDifference;
      }
      return a.index - b.index;
    })
    .map(({ row }) => row);
}