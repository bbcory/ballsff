/** Shared Stubs shapes and math. Client-safe. */

export type StubSide = "home" | "away" | "neutral";
export type StubResult = "W" | "L" | "T" | null;

export interface StubLeader {
  team: string;
  label: string;
  player: string;
  stat: string;
  headshot: string;
}

export interface Stub {
  id: string;
  sport: string;
  competition: string;
  game_id: string | null;
  home_team: string;
  away_team: string;
  home_code: string;
  away_code: string;
  home_logo: string;
  away_logo: string;
  home_color: string;
  away_color: string;
  home_score: number | null;
  away_score: number | null;
  status: string;
  side: StubSide;
  game_date: string;
  venue: string;
  seat: string | null;
  note: string | null;
  leaders: StubLeader[];
  stage: string;
  created_at: string;
}

export function stubFinal(s: Stub) {
  return s.status === "post" && s.home_score != null && s.away_score != null;
}

export function stubResult(s: Stub): StubResult {
  if (s.side === "neutral" || !stubFinal(s)) return null;
  const mine = s.side === "home" ? s.home_score! : s.away_score!;
  const theirs = s.side === "home" ? s.away_score! : s.home_score!;
  return mine > theirs ? "W" : mine < theirs ? "L" : "T";
}

export function stubWinner(s: Stub) {
  if (!stubFinal(s)) return null;
  if (s.home_score! === s.away_score!) return "Tie";
  return s.home_score! > s.away_score! ? s.home_team : s.away_team;
}

export function teamKey(name: string, code: string) {
  return (code || name).trim().toLowerCase();
}

export function venueName(v: string) {
  return v.split(" · ")[0]?.trim() ?? "";
}

export function stubStats(stubs: Stub[]) {
  let w = 0, l = 0, t = 0;
  const venues = new Map<string, number>();
  const teams = new Set<string>();
  const bySport = new Map<string, number>();
  const byYear = new Map<string, number>();
  for (const s of stubs) {
    const r = stubResult(s);
    if (r === "W") w++;
    else if (r === "L") l++;
    else if (r === "T") t++;
    const v = venueName(s.venue);
    if (v) venues.set(v, (venues.get(v) ?? 0) + 1);
    // Events aren't teams; they still count toward venues, sports and years.
    if (!isEventStub(s)) {
      teams.add(teamKey(s.home_team, s.home_code));
      teams.add(teamKey(s.away_team, s.away_code));
    }
    bySport.set(s.sport, (bySport.get(s.sport) ?? 0) + 1);
    const y = s.game_date.slice(0, 4);
    byYear.set(y, (byYear.get(y) ?? 0) + 1);
  }
  // Streak: newest-first decided games.
  let streak = "";
  const decided = stubs.map(stubResult).filter((r): r is "W" | "L" | "T" => r !== null);
  if (decided.length) {
    const first = decided[0]!;
    let n = 0;
    for (const r of decided) {
      if (r !== first) break;
      n++;
    }
    streak = `${first}${n}`;
  }
  const decidedCount = w + l + t;
  return {
    games: stubs.length,
    w, l, t,
    pct: decidedCount ? (w + t * 0.5) / decidedCount : null,
    venues: [...venues.entries()].sort((a, b) => b[1] - a[1]),
    teams: teams.size,
    streak,
    bySport: [...bySport.entries()].sort((a, b) => b[1] - a[1]),
    byYear: [...byYear.entries()].sort((a, b) => b[0].localeCompare(a[0])),
  };
}

export function recordText(w: number, l: number, t: number) {
  return t ? `${w}-${l}-${t}` : `${w}-${l}`;
}

export function stubDate(d: string, style: "short" | "long" = "short") {
  const [y, m, day] = d.split("-").map(Number);
  const dt = new Date(y ?? 2026, (m ?? 1) - 1, day ?? 1);
  return dt.toLocaleDateString(undefined, style === "long"
    ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
    : { month: "short", day: "numeric", year: "numeric" });
}

export const SPORT_LABEL_OTHER = "Other";

/** Leagues with a fixed set of home buildings to collect. */
export const PASSPORT_LEAGUES: Record<string, { label: string; teams: number; place: string }> = {
  nfl: { label: "NFL", teams: 32, place: "stadiums" },
  nba: { label: "NBA", teams: 30, place: "arenas" },
  mlb: { label: "MLB", teams: 30, place: "ballparks" },
  nhl: { label: "NHL", teams: 32, place: "arenas" },
};

export interface PassportRow { sport: string; label: string; place: string; visited: number; total: number; homes: string[] }

/**
 * Stadium passport: how many teams' home buildings you've seen a game in,
 * per league. Counted by home team, so a team's new stadium still counts once.
 */
export function stubPassport(stubs: Stub[]): PassportRow[] {
  const by = new Map<string, Map<string, string>>();
  for (const s of stubs) {
    if (!PASSPORT_LEAGUES[s.sport] || !s.home_team) continue;
    const homes = by.get(s.sport) ?? new Map<string, string>();
    homes.set(teamKey(s.home_team, s.home_code), s.home_team);
    by.set(s.sport, homes);
  }
  return [...by.entries()]
    .map(([sport, homes]) => {
      const lg = PASSPORT_LEAGUES[sport]!;
      return { sport, label: lg.label, place: lg.place, visited: Math.min(homes.size, lg.teams), total: lg.teams, homes: [...homes.values()].sort() };
    })
    .sort((a, b) => b.visited / b.total - a.visited / a.total);
}

/** Games you were at on today's date in earlier years, newest first. */
export function onThisDay(stubs: Stub[], today: string): Array<{ stub: Stub; yearsAgo: number }> {
  const md = today.slice(5, 10);
  const year = Number(today.slice(0, 4));
  return stubs
    .filter((s) => s.game_date.slice(5, 10) === md && Number(s.game_date.slice(0, 4)) < year)
    .map((stub) => ({ stub, yearsAgo: year - Number(stub.game_date.slice(0, 4)) }))
    .sort((a, b) => a.yearsAgo - b.yearsAgo);
}

/** NASCAR, F1, golf and tennis stubs are events (no home/away): home_team holds the event, away_team its series. */
export function isEventStub(s: Pick<Stub, "sport">) {
  return s.sport === "nascar" || s.sport === "f1" || s.sport === "golf" || s.sport === "tennis";
}

/** "Daytona 500" for events, "DAL @ PHI" for games. `short` prefers codes. */
export function stubTitle(s: Pick<Stub, "sport" | "home_team" | "away_team" | "home_code" | "away_code">, short = true) {
  if (isEventStub(s)) return s.home_team;
  const away = short ? s.away_code || s.away_team : s.away_team;
  const home = short ? s.home_code || s.home_team : s.home_team;
  return `${away} @ ${home}`;
}

/** "Winner: Kyle Larson" from an event stub's podium. */
export function eventWinner(s: Pick<Stub, "leaders">) {
  const w = s.leaders.find((l) => l.label === "Winner" || l.label === "Champion");
  return w ? `${w.label}: ${w.player}` : "";
}
