/**
 * When NFL games are on and the app is at its busiest (pure, Eastern time): Sunday from noon,
 * Monday and Thursday nights. Background work that can wait (prospect research, repeated
 * projection rebuilds) checks this and stays out of the way. Added Dec 6, 2026 after the app
 * went down twice on one Sunday.
 */
export function nflBusyWindow(now: number = Date.now()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false }).formatToParts(new Date(now));
  const day = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  if (day === "Sun") return hour >= 12;
  if (day === "Mon" || day === "Thu") return hour >= 19;
  // The late game runs past midnight.
  if (day === "Tue" || day === "Fri" || day === "Mon") return hour < 1;
  return false;
}
