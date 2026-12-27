/**
 * Trade deadline countdown (pure). The deadline is a week number in league settings:
 * trading stays open through that week and shuts when the next one starts (football:
 * Tuesday 12:00 AM Eastern; daily sports: the first day of the league's next week).
 * The server works out that moment (`closesAt`); everything a screen or a reminder says
 * about it comes from here, so the tile, the Trades banner and the alerts never disagree.
 */

export interface DeadlineWindow {
  /** Null when the league has no deadline. */
  deadlineWeek: number | null;
  /** Whether trades can be sent right now. */
  open: boolean;
  /** The moment trading shuts (ISO), null with no deadline. */
  closesAt: string | null;
  /** After the deadline, teams whose season is over may still trade with each other (dynasty setting). */
  eliminatedOpen?: boolean;
}

export type DeadlineState = "none" | "open" | "week" | "day" | "hours" | "closed";

export interface DeadlineClock {
  state: DeadlineState;
  msLeft: number;
  /** "12d", "5d 3h", "14h 22m", "42m", or "Closed". */
  left: string;
  /** "Tue, Dec 8 at 12:00 AM ET" */
  when: string;
  /** One line for a banner. */
  line: string;
}

const HOUR = 3_600_000, DAY = 24 * HOUR;

/** Time left in the two biggest units that matter at that distance. */
export function leftLabel(ms: number) {
  if (ms <= 0) return "Closed";
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / HOUR), m = Math.floor((ms % HOUR) / 60_000);
  if (d >= 10) return `${d}d`;
  if (d >= 1) return `${d}d ${h}h`;
  if (h >= 1) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

/** The closing moment in Eastern time, the league's clock: "Tue, Dec 8 at 12:00 AM ET". */
export function closesLabel(iso: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(d);
  return `${day} at ${time} ET`;
}

/**
 * Where the league stands against its deadline. "none" covers no deadline and a deadline
 * that no longer applies (a dynasty offseason reopens trading after the week has passed).
 */
export function deadlineClock(w: DeadlineWindow | null | undefined, now: number): DeadlineClock {
  const none: DeadlineClock = { state: "none", msLeft: 0, left: "", when: "", line: "" };
  if (!w?.deadlineWeek || !w.closesAt) return none;
  const at = Date.parse(w.closesAt);
  if (!Number.isFinite(at)) return none;
  const when = closesLabel(w.closesAt);
  if (!w.open) return { state: "closed", msLeft: 0, left: "Closed", when, line: `The trade deadline passed ${when}. ${w.eliminatedOpen ? "Teams that are out can still trade with each other." : "No new trades this season."}` };
  const msLeft = at - now;
  // Open with the moment behind us: an offseason, or the week is being held for a late game.
  if (msLeft <= 0) return none;
  const left = leftLabel(msLeft);
  const state: DeadlineState = msLeft <= 6 * HOUR ? "hours" : msLeft <= 2 * DAY ? "day" : msLeft <= 7 * DAY ? "week" : "open";
  return { state, msLeft, left, when, line: `Trades close ${when}.` };
}

/** Choices for how long an offer stays open (league setting, hours). 0 = never. */
export const OFFER_HOURS = [
  { hours: 24, label: "1 day" },
  { hours: 48, label: "2 days" },
  { hours: 72, label: "3 days" },
  { hours: 168, label: "1 week" },
  { hours: 0, label: "Never" },
] as const;

/** When an offer made now closes on its own, or null when the league lets offers stand. */
export function offerExpiry(offerHours: number, now: number): string | null {
  return offerHours > 0 ? new Date(now + offerHours * HOUR).toISOString() : null;
}

/**
 * Offers sent before offers had a clock: they get the league's window from when they were
 * sent, but never less than a day from now, so nobody loses an offer the moment this ships.
 */
export function backfillExpiry(createdAt: string, offerHours: number, now: number): string | null {
  if (!(offerHours > 0)) return null;
  const made = Date.parse(createdAt);
  return new Date(Math.max((Number.isFinite(made) ? made : now) + offerHours * HOUR, now + DAY)).toISOString();
}

/** Reminder marks, widest first. Each goes out once per league per deadline. */
export const DEADLINE_MARKS = [
  { key: "3d", ms: 3 * DAY },
  { key: "1d", ms: DAY },
  { key: "3h", ms: 3 * HOUR },
] as const;

/**
 * The reminder owed at this distance: the tightest mark already reached. A league first
 * seen with 20 hours left gets the one-day reminder, not the three-day one as well.
 */
export function reminderDue(msLeft: number): (typeof DEADLINE_MARKS)[number]["key"] | null {
  if (msLeft <= 0) return null;
  let due: (typeof DEADLINE_MARKS)[number]["key"] | null = null;
  for (const m of DEADLINE_MARKS) if (msLeft <= m.ms) due = m.key;
  return due;
}

export function reminderText(key: (typeof DEADLINE_MARKS)[number]["key"], msLeft: number, when: string, leagueName: string) {
  const title = key === "3h" ? "Trade deadline tonight" : key === "1d" ? "Trade deadline in a day" : "Trade deadline this week";
  return { title, body: `${leagueName}: trades close in ${leftLabel(msLeft)} (${when}). Offers still open then can't be accepted.` };
}
