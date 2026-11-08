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
  /** Your starters ruled out / doubtful / on bye before kickoff (football). */
  issues: Array<{ name: string; why: string }>;
  /** Empty starter slots. */
  emptySlots: number;
  /** Pro teams your starters play for (football, canonical codes). */
  proTeams: string[];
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
 * Fantasy = things to fix (lineup problems + trades waiting on you), Live = games on, Status = your starters
 * playing right now, Cards = a free pack is waiting.
 */
export function startBadges(input: { lanes: Array<Pick<Lane, "mine" | "them"> & Partial<Pick<Lane, "issues" | "emptySlots">>>; liveGames: number; packReady: boolean; tradesWaiting?: number }): StartBadges {
  const fixes = fixCount(input.lanes) + (input.tradesWaiting ?? 0);
  const playing = input.lanes.reduce((n, l) => n + l.mine.inPlay, 0);
  return {
    fantasy: fixes || null,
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

/** Lineup problems across leagues: each ruled-out/bye starter, plus one per league with empty slots. */
export function fixCount(lanes: Array<Partial<Pick<Lane, "issues" | "emptySlots">>>): number {
  return lanes.reduce((n, l) => n + (l.issues?.length ?? 0) + ((l.emptySlots ?? 0) > 0 ? 1 : 0), 0);
}

/* ------------------------------ Hero moments ------------------------------ */

export type MomentKind = "live" | "fix" | "trade" | "recap" | "waivers" | "newset" | "closecall" | "matchups" | "pack" | "quiet";

/** Highest first. Live games always win; urgent things (lineup, trade) come next. */
export const MOMENT_ORDER: MomentKind[] = ["live", "fix", "trade", "recap", "waivers", "newset", "closecall", "matchups", "pack", "quiet"];

/** A swiped-away card stays hidden this long unless what it says changes (its id). */
export const DISMISS_MS = 6 * 60 * 60 * 1000;

/**
 * The hero moment to show. `available` maps each moment that has something to
 * say to an id describing its content; `dismissed` maps "kind:id" → when it was
 * swiped away. Live can't be dismissed; quiet is the fallback.
 */
export function pickMoment(available: Partial<Record<MomentKind, string>>, dismissed: Record<string, number>, now: number): MomentKind {
  for (const kind of MOMENT_ORDER) {
    const id = available[kind];
    if (id === undefined) continue;
    if (kind === "live") return kind;
    const at = dismissed[`${kind}:${id}`];
    if (at && now - at < DISMISS_MS) continue;
    return kind;
  }
  return "quiet";
}

/** Recap: Tuesday morning (New York) after Monday night's games finish the week. */
export function isRecapWindow(now: Date): boolean {
  const { day, minutes } = easternClock(now);
  return day === 2 && minutes < 12 * 60;
}

/** A card set counts as new for its first three days. */
export function isNewSet(startsOn: string, today: string): boolean {
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startsOn}T00:00:00Z`)) / 86_400_000;
  return days >= 0 && days <= 2;
}

/* ------------------------------ Games for you ----------------------------- */

export interface GameLite {
  sport: string;
  id: string;
  status: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  period: number;
  detail: string;
  startTime: string | null;
}

export type GameReason = "starters" | "follow" | "close" | "";

export interface GameForYou extends GameLite {
  reason: GameReason;
  leagues: number;
  team: string;
}

/** How late counts as "late" by sport (period number). */
const LATE_PERIOD: Record<string, number> = { nfl: 4, ncaaf: 4, nba: 4, wnba: 4, ncaamb: 2, ncaawb: 4, nhl: 3, mlb: 8 };
const CLOSE_MARGIN: Record<string, number> = { nfl: 8, ncaaf: 8, nba: 6, wnba: 6, ncaamb: 6, ncaawb: 6, nhl: 1, mlb: 2 };

export function isCloseFinish(g: GameLite): boolean {
  const late = LATE_PERIOD[g.sport];
  const margin = CLOSE_MARGIN[g.sport];
  if (late === undefined || margin === undefined) return false;
  return g.status === "in" && g.period >= late && Math.abs(g.homeScore - g.awayScore) <= margin;
}

/**
 * Live games ordered for you: games with your starters (more leagues first),
 * then teams you follow, then close finishes, then everything else.
 * `myTeams` maps "sport:CODE" → how many of your leagues have a starter there.
 */
export function rankLiveGames(games: GameLite[], myTeams: Record<string, number>, favorites: Record<string, string[]>): GameForYou[] {
  const tier: Record<GameReason, number> = { starters: 0, follow: 1, close: 2, "": 3 };
  return games
    .filter((g) => g.status === "in")
    .map((g): GameForYou => {
      const hl = myTeams[`${g.sport}:${g.home}`] ?? 0;
      const al = myTeams[`${g.sport}:${g.away}`] ?? 0;
      if (hl || al) return { ...g, reason: "starters", leagues: Math.max(hl, al), team: hl >= al ? g.home : g.away };
      const favs = favorites[g.sport] ?? [];
      const fav = favs.includes(g.home) ? g.home : favs.includes(g.away) ? g.away : "";
      if (fav) return { ...g, reason: "follow", leagues: 0, team: fav };
      return { ...g, reason: isCloseFinish(g) ? "close" : "", leagues: 0, team: "" };
    })
    .sort((a, b) => tier[a.reason] - tier[b.reason] || b.leagues - a.leagues || Math.abs(a.homeScore - a.awayScore) - Math.abs(b.homeScore - b.awayScore));
}

/** Your next games (your starters' teams or teams you follow), soonest first. */
export function upNextGames(games: GameLite[], myTeams: Record<string, number>, favorites: Record<string, string[]>, now: Date, limit = 3): GameForYou[] {
  const t = now.getTime();
  return rankLiveGames(games.map((g) => ({ ...g, status: "in" })), myTeams, favorites)
    .filter((g) => (g.reason === "starters" || g.reason === "follow") && g.startTime && Date.parse(g.startTime) > t)
    .sort((a, b) => Date.parse(a.startTime!) - Date.parse(b.startTime!))
    .slice(0, limit)
    .map((g) => ({ ...g, status: "pre" }));
}
