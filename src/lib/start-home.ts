/**
 * Start screen ("smart hero + launcher") — pure rules, tested in
 * tests/start-home.test.ts. The server builds one Lane per league you manage;
 * these helpers order them, decide which hero moment wins and work out the
 * launcher badges. No I/O here.
 */

export interface LaneSide {
  name: string;
  actual: number;
  liveProjected: number;
  inPlay: number;
  yetToPlay: number;
}

export interface Lane {
  leagueId: string;
  leagueName: string;
  sport: string;
  week: number;
  mine: LaneSide;
  them: LaneSide;
  /** 0-100 chance you win, from win-probability.ts. */
  chance: number;
  decided: boolean;
  /** Your top scorer so far this week, if any points are in. */
  top: { name: string; points: number } | null;
  note: string;
}

export type HeroKind = "live" | "waivers" | "matchups" | "quiet";

/** Live games first, then the closest race, then the rest; finished games last. */
export function sortLanes<T extends Pick<Lane, "chance" | "decided" | "mine" | "them">>(lanes: T[]): T[] {
  const live = (l: T) => l.mine.inPlay + l.them.inPlay > 0;
  return [...lanes].sort((a, b) => {
    if (a.decided !== b.decided) return a.decided ? 1 : -1;
    if (live(a) !== live(b)) return live(a) ? -1 : 1;
    return Math.abs(a.chance - 50) - Math.abs(b.chance - 50);
  });
}

/** "2–1" across your leagues: ahead (over 50%) vs behind (under 50%). Coin flips count for neither. */
export function laneRecord(lanes: Pick<Lane, "chance">[]): { up: number; down: number } {
  return {
    up: lanes.filter((l) => l.chance > 50).length,
    down: lanes.filter((l) => l.chance < 50).length,
  };
}

export function laneIsLive(l: Pick<Lane, "mine" | "them">): boolean {
  return l.mine.inPlay + l.them.inPlay > 0;
}

/** Day of week and minutes after midnight in New York. */
export function easternClock(now: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/**
 * Waiver night: all of Tuesday (New York) after Monday night's games, up to
 * the first claims run Wednesday morning (league process time, "HH:MM").
 */
export function isWaiverWindow(now: Date, processTime = "06:00"): boolean {
  const { day, minutes } = easternClock(now);
  const [h, m] = processTime.split(":").map((x) => Number(x) || 0);
  const process = (h ?? 6) * 60 + (m ?? 0);
  return day === 2 || (day === 3 && minutes < process);
}

/** Which hero moment wins right now (Phase 1: live → waivers → matchups → quiet). */
export function pickHero(input: { lanes: Pick<Lane, "mine" | "them">[]; waiverWindow: boolean; hasWaiverLeague: boolean }): HeroKind {
  if (input.lanes.some(laneIsLive)) return "live";
  if (input.waiverWindow && input.hasWaiverLeague) return "waivers";
  if (input.lanes.length) return "matchups";
  return "quiet";
}

export interface StartBadges {
  fantasy: number | null;
  live: number | null;
  status: number | null;
  cards: boolean;
}

/**
 * Launcher badges — only for things that are yours or live right now, never promos.
 * Fantasy = leagues with a live game, Live = games on, Status = your starters
 * playing right now, Cards = a free pack is waiting.
 */
export function startBadges(input: { lanes: Pick<Lane, "mine" | "them">[]; liveGames: number; packReady: boolean }): StartBadges {
  const liveLeagues = input.lanes.filter(laneIsLive).length;
  const playing = input.lanes.reduce((n, l) => n + l.mine.inPlay, 0);
  return {
    fantasy: liveLeagues || null,
    live: input.liveGames || null,
    status: playing || null,
    cards: input.packReady,
  };
}

/** Where a race token sits on the track (6-94%), from the win chance. */
export function tokenSpot(chance: number): number {
  const c = Math.min(100, Math.max(0, chance));
  return Math.round(6 + (c / 100) * 88);
}

/** "6:00 AM" from a league's "HH:MM" New York process time. */
export function processLabel(processTime: string): string {
  const [h0, m0] = processTime.split(":").map((x) => Number(x) || 0);
  const h = h0 ?? 6;
  const m = m0 ?? 0;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
