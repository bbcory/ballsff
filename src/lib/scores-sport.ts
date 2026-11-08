import { isSportKey, type SportKey } from "./sports-config";

const KEY = "bb-scores-sport";

/** Remember the last sport opened on Scores (device only). */
export function rememberScoresSport(sport: SportKey) {
  try {
    window.localStorage.setItem(KEY, sport);
  } catch {
    /* storage unavailable */
  }
}

/** The last sport opened on Scores, if any. */
export function lastScoresSport(): SportKey | null {
  try {
    const v = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
    return isSportKey(v) ? v : null;
  } catch {
    return null;
  }
}

/** Eastern calendar day (YYYY-MM-DD) for an ISO time — the key Scores uses for a slate. */
export function easternDayOf(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return undefined;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);
}
