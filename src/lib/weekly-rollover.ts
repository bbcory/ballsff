/**
 * When each league's week turns over. Pure so it can be tested.
 *
 * NFL leagues follow the app's fantasy clock (currentWeek(): Tuesday 12 AM ET,
 * held until the week's last game is final). Daily-sport leagues (NBA, NHL,
 * MLB, college) run 7-day matchup weeks from their own season start, so their
 * week turns over at 12 AM ET the day after the week's last day.
 */

/** Matchup week (1-based) a daily-sport league is in on `today` (YYYY-MM-DD, Eastern), capped at the season length. */
export function dailyLeagueWeek(seasonStart: string | null, today: string, weeks: number): number {
  if (!seasonStart || !/^\d{4}-\d{2}-\d{2}/.test(seasonStart)) return 1;
  const days = Math.round((Date.parse(today.slice(0, 10)) - Date.parse(seasonStart.slice(0, 10))) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return 1;
  return Math.max(1, Math.min(Math.max(1, weeks), Math.floor(days / 7) + 1));
}

/** True once a week has actually been played, i.e. there is a finished week to roll over from. */
export function hasFinishedWeek(seasonStart: string | null, today: string, weeks: number): boolean {
  if (!seasonStart) return false;
  const days = Math.round((Date.parse(today.slice(0, 10)) - Date.parse(seasonStart.slice(0, 10))) / 86_400_000);
  // Past the last week: the final week has finished too, and that turnover still needs its run.
  return Number.isFinite(days) && days >= 7 && dailyLeagueWeek(seasonStart, today, weeks) >= 1;
}

/** The week number a daily league's turnover job is keyed by: the new week, or one past the last week once the season ends. */
export function dailyRolloverWeek(seasonStart: string | null, today: string, weeks: number): number | null {
  if (!hasFinishedWeek(seasonStart, today, weeks)) return null;
  const days = Math.round((Date.parse(today.slice(0, 10)) - Date.parse((seasonStart ?? "").slice(0, 10))) / 86_400_000);
  const raw = Math.floor(days / 7) + 1;
  // One run after the final week ends (week weeks+1), then nothing until next season.
  return Math.min(raw, Math.max(1, weeks) + 1);
}
