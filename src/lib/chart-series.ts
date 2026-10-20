/** Pure helpers shared by the chart kit. Missing values stay null — never filled in. */

export type ChartRange = "l5" | "l10" | "season";
export const RANGE_LABEL: Record<ChartRange, string> = { l5: "Last 5", l10: "Last 10", season: "Season" };

/** Parse a box-score cell ("12", "4.5", "7-12", "45%") into a number, or null when blank. */
export function cellNumber(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s || s === "-" || s === "–" || s === "—") return null;
  const m = s.match(/^-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** Keep the most recent N points of a chronological series. */
export function windowed<T>(series: T[], range: ChartRange): T[] {
  if (range === "season") return series;
  const n = range === "l5" ? 5 : 10;
  return series.slice(Math.max(0, series.length - n));
}

export function mean(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x != null && Number.isFinite(x));
  if (!v.length) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

/** One plain takeaway: recent window vs the rest. Null when there isn't enough data. */
export function trendTakeaway(values: (number | null)[], label: string, recent = 3): string | null {
  const v = values.filter((x): x is number => x != null);
  if (v.length < recent + 2) return null;
  const last = mean(v.slice(-recent))!;
  const before = mean(v.slice(0, -recent))!;
  if (before === 0) return null;
  const pct = Math.round(((last - before) / Math.abs(before)) * 100);
  if (Math.abs(pct) < 8) return `${label} steady: ${last} last ${recent} vs ${before} before`;
  return `${label} ${pct > 0 ? "up" : "down"} ${Math.abs(pct)}% last ${recent} (${last} vs ${before})`;
}
