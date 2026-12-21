/**
 * When NFL games are on and the app is at its busiest (pure, Eastern time): Sunday from noon,
 * Monday and Thursday nights. Background work that can wait (prospect research, repeated
 * projection rebuilds) checks this and stays out of the way. Added Dec 6, 2026 after the app
 * went down twice on one Sunday.
 *
 * Dec 21, 2026: also the days the NFL moves games off its usual nights, which fall in the
 * fantasy playoffs: Thanksgiving (three games from 12:30 PM) and the Black Friday game,
 * Christmas Day, and the Saturdays from mid-December through the January playoffs. Each
 * day's late game runs past midnight, so the first hour of the next day counts too.
 */
const FMT = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hour12: false });

interface EtDay {
  dow: string;
  month: number;
  day: number;
}

function etParts(now: number): EtDay & { hour: number } {
  const parts = FMT.formatToParts(new Date(now));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { dow: get("weekday"), month: Number(get("month")), day: Number(get("day")), hour: Number(get("hour")) % 24 };
}

/** The Eastern hour NFL games start being on for this date, or null when there are none. */
export function gameDayStart({ dow, month, day }: EtDay): number | null {
  if (dow === "Sun") return 12;
  if (dow === "Thu") return month === 11 && day >= 22 && day <= 28 ? 12 : 19; // Thanksgiving: the 4th Thursday
  if (dow === "Mon") return 19;
  if (dow === "Fri") {
    if (month === 11 && day >= 23 && day <= 29) return 14; // Black Friday
    if (month === 12 && day === 25) return 12; // Christmas
    return null;
  }
  if (dow === "Sat") return (month === 12 && day >= 13) || month === 1 ? 12 : null;
  return null;
}

/** The Eastern hour NFL games start on the day `now` falls on (Eastern), or null when there are none. */
export function gameDayStartAt(now: number = Date.now()): number | null {
  return gameDayStart(etParts(now));
}

export function nflBusyWindow(now: number = Date.now()): boolean {
  const t = etParts(now);
  const start = gameDayStart(t);
  if (start !== null && t.hour >= start) return true;
  // The late game runs past midnight: the first hour after any game day.
  if (t.hour < 1) return gameDayStart(etParts(now - 2 * 3_600_000)) !== null;
  return false;
}
