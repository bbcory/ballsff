/** The leagues the Live Scores area covers. Shared by client and server. */
export const SPORTS = [
  { key: "nfl", label: "NFL", path: "football/nfl", periodLabel: "Q", periods: 4 },
  { key: "ncaaf", label: "CFB", path: "football/college-football", periodLabel: "Q", periods: 4 },
  { key: "nba", label: "NBA", path: "basketball/nba", periodLabel: "Q", periods: 4 },
  { key: "ncaam", label: "CBB", path: "basketball/mens-college-basketball", periodLabel: "H", periods: 2 },
  { key: "ncaaw", label: "WCBB", path: "basketball/womens-college-basketball", periodLabel: "Q", periods: 4 },
  { key: "mlb", label: "MLB", path: "baseball/mlb", periodLabel: "Inn", periods: 9 },
  { key: "nhl", label: "NHL", path: "hockey/nhl", periodLabel: "P", periods: 3 },
  { key: "soccer", label: "Soccer", path: "soccer/eng.1", periodLabel: "H", periods: 2 },
  { key: "ufc", label: "UFC", path: "mma/ufc", periodLabel: "R", periods: 5 },
] as const;

export type SportKey = (typeof SPORTS)[number]["key"];

export const SPORT_KEYS = SPORTS.map((s) => s.key) as SportKey[];

export function isSportKey(value: unknown): value is SportKey {
  return typeof value === "string" && (SPORT_KEYS as string[]).includes(value);
}

export function sportConfig(key: SportKey) {
  return SPORTS.find((s) => s.key === key) ?? SPORTS[0];
}

/** "Q3", "P2", "Inn 7", "OT" — whatever reads right for that league. */
export function periodText(sport: SportKey, period: number, label: string) {
  if (label) return label;
  const cfg = sportConfig(sport);
  if (!period) return "";
  if (sport === "ufc") return `R${period}`;
  if (sport === "soccer" && period > cfg.periods) return period === 3 ? "ET" : "Pens";
  if (period > cfg.periods) return sport === "mlb" ? `Inn ${period}` : "OT";
  return sport === "mlb" ? `Inn ${period}` : `${cfg.periodLabel}${period}`;
}

/** Men's college basketball plays halves; everything else here is quarters/periods. */
export function isHoops(sport: SportKey) {
  return sport === "nba" || sport === "ncaam" || sport === "ncaaw";
}

/** College sports use AP rankings and conference groupings. */
export function isCollege(sport: SportKey) {
  return sport === "ncaaf" || sport === "ncaam" || sport === "ncaaw";
}

/** Sports that have no running clock — the period/inning state is the status. */
export function sportHasClock(sport: SportKey) {
  return sport !== "mlb";
}

/** The right sport-specific word for when an event begins. */
export function startEventLabel(sport: SportKey) {
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") return "Tip-off";
  if (sport === "mlb") return "First pitch";
  if (sport === "nhl") return "Puck drop";
  if (sport === "soccer") return "Kickoff";
  if (sport === "ufc") return "Fight time";
  return "Kickoff";
}

/** UFC entries are fights, not home/away team pages. */
export function sportHasTeamProfiles(sport: SportKey) {
  return sport !== "ufc";
}

/**
 * Rough postseason windows (month/day, US Eastern). The bracket link only
 * appears once a sport is within a week of its postseason.
 */
const POSTSEASON_WINDOWS: Partial<Record<SportKey, [string, string]>> = {
  nfl: ["01-04", "02-15"],
  ncaaf: ["12-01", "01-25"],
  nba: ["04-10", "06-25"],
  ncaam: ["03-10", "04-10"],
  ncaaw: ["03-10", "04-10"],
  mlb: ["09-25", "11-05"],
  nhl: ["04-10", "06-30"],
};

/** True when the sport is within ~a week of, or inside, its postseason. */
export function bracketInSeason(sport: SportKey, today = easternDayKey()) {
  const window = POSTSEASON_WINDOWS[sport];
  if (!window) return false;
  const [startMd, endMd] = window;
  const md = today.slice(5);
  const lead = shiftDate(today, 7).slice(5);
  const within = (a: string, b: string) => (a <= b ? md >= a && md <= b : md >= a || md <= b);
  const leadWithin = (a: string, b: string) => (a <= b ? lead >= a && lead <= b : lead >= a || lead <= b);
  return within(startMd, endMd) || leadWithin(startMd, endMd);
}

/**
 * The US Eastern calendar day. Every game is grouped by this day, so "today"
 * has to be measured the same way or evening slates look like yesterday.
 */
export function easternDayKey(at: Date = new Date(), offsetDays = 0) {
  const d = new Date(at.getTime() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Local YYYY-MM-DD for a date. */
export function dateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftDate(key: string, days: number) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  return dateKey(dt);
}

export function dayLabel(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
  const today = easternDayKey();
  if (key === today) return "Today";
  if (key === shiftDate(today, -1)) return "Yest";
  if (key === shiftDate(today, 1)) return "Tmrw";
  return dt.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
}
