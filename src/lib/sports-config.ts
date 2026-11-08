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
  { key: "wnba", label: "WNBA", path: "basketball/wnba", periodLabel: "Q", periods: 4 },
  { key: "ncaabsb", label: "CBSB", path: "baseball/college-baseball", periodLabel: "Inn", periods: 9 },
  { key: "nascar", label: "NASCAR", path: "racing/nascar-premier", periodLabel: "Lap", periods: 1 },
  { key: "f1", label: "F1", path: "racing/f1", periodLabel: "Lap", periods: 1 },
  { key: "golf", label: "Golf", path: "golf/pga", periodLabel: "R", periods: 4 },
  { key: "tennis", label: "Tennis", path: "tennis/atp", periodLabel: "Set", periods: 5 },
] as const;

export type SportKey = (typeof SPORTS)[number]["key"];

/** Default Scores picker order (3 per row). Users can reorder; saved orders get new sports slotted in by this list. */
export const DEFAULT_SPORT_ORDER: SportKey[] = [
  "nfl", "nba", "mlb",
  "nhl", "soccer", "ufc",
  "ncaaf", "ncaam", "ncaabsb",
  "nascar", "f1", "golf",
  "wnba", "ncaaw", "tennis",
];

/** Full names for headers/settings where the short pill label is ambiguous (CBB vs CBSB). */
export const SPORT_LONG_NAMES: Record<SportKey, string> = {
  nfl: "NFL", ncaaf: "College Football", nba: "NBA", ncaam: "Men's College Basketball", ncaaw: "Women's College Basketball",
  mlb: "MLB", nhl: "NHL", soccer: "Soccer", ufc: "UFC", wnba: "WNBA", ncaabsb: "College Baseball",
  nascar: "NASCAR", f1: "Formula 1", golf: "Golf", tennis: "Tennis",
};

/**
 * Merge a user's saved order with the default: saved sports keep their place,
 * sports they've never seen are inserted next to their default neighbour.
 */
export function mergeSportOrder(saved: readonly string[]): SportKey[] {
  const out = saved.filter((k): k is SportKey => (DEFAULT_SPORT_ORDER as string[]).includes(k)).filter((k, i, a) => a.indexOf(k) === i);
  if (out.length === 0) return [...DEFAULT_SPORT_ORDER];
  // Full orders saved before the six new sports existed predate the requested layout: start fresh.
  // Short orders are a user's picks (onboarding) and keep their place at the front.
  if (out.length >= 9 && !out.includes("tennis" as SportKey) && !out.includes("nascar" as SportKey)) return [...DEFAULT_SPORT_ORDER];
  if (out.length < 9) return [...out, ...DEFAULT_SPORT_ORDER.filter((k) => !out.includes(k))];
  for (const key of DEFAULT_SPORT_ORDER) {
    if (out.includes(key)) continue;
    const idx = DEFAULT_SPORT_ORDER.indexOf(key);
    let insertAt = out.length;
    for (let j = idx - 1; j >= 0; j -= 1) {
      const at = out.indexOf(DEFAULT_SPORT_ORDER[j]!);
      if (at >= 0) { insertAt = at + 1; break; }
    }
    out.splice(insertAt, 0, key);
  }
  return out;
}

/** Racing, golf and tennis are fields/draws, not home-vs-away games. */
export function isEventSport(sport: string) {
  return sport === "nascar" || sport === "f1" || sport === "golf" || sport === "tennis";
}

export function isRacing(sport: string) {
  return sport === "nascar" || sport === "f1";
}

export function isBaseball(sport: string) {
  return sport === "mlb" || sport === "ncaabsb";
}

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
  if (sport === "ufc" || sport === "golf") return `R${period}`;
  if (isRacing(sport)) return `Lap ${period}`;
  if (sport === "tennis") return `Set ${period}`;
  if (sport === "soccer" && period > cfg.periods) return period === 3 ? "ET" : "Pens";
  if (period > cfg.periods) return isBaseball(sport) ? `Inn ${period}` : "OT";
  return isBaseball(sport) ? `Inn ${period}` : `${cfg.periodLabel}${period}`;
}

/** Men's college basketball plays halves; everything else here is quarters/periods. */
export function isHoops(sport: string) {
  return sport === "nba" || sport === "ncaam" || sport === "ncaaw" || sport === "wnba";
}

/** College sports use AP rankings and conference groupings. */
export function isCollege(sport: string) {
  return sport === "ncaaf" || sport === "ncaam" || sport === "ncaaw" || sport === "ncaabsb";
}

/** Sports that have no running clock — the period/inning state is the status. */
export function sportHasClock(sport: SportKey) {
  return !isBaseball(sport) && sport !== "golf" && sport !== "tennis";
}

/** The right sport-specific word for when an event begins. */
export function startEventLabel(sport: SportKey) {
  if (isHoops(sport)) return "Tip-off";
  if (isBaseball(sport)) return "First pitch";
  if (isRacing(sport)) return "Green flag";
  if (sport === "golf") return "First tee";
  if (sport === "tennis") return "First serve";
  if (sport === "nhl") return "Puck drop";
  if (sport === "soccer") return "Kickoff";
  if (sport === "ufc") return "Fight time";
  return "Kickoff";
}

/** UFC entries are fights, not home/away team pages. */
export function sportHasTeamProfiles(sport: SportKey) {
  return sport !== "ufc" && !isEventSport(sport);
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
  wnba: ["09-10", "10-25"],
  ncaabsb: ["05-25", "06-25"],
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
