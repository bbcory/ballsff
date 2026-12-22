/**
 * Favorite-team alerts (Dec 22, 2026). One switch: every game your favorite teams play sends the alerts you pick,
 * with no per-game setup. Pure rules, tested in tests/team-alerts.test.ts; sending in live-alerts.server.ts.
 *
 * Stored as one row in game_alert_prefs with this target instead of a real game (no new table or column).
 * Nothing that reads game_alert_prefs can match it to a game: there is no sport "all" and no game id "favorites".
 */
export const FAVORITES_TARGET = { sport: "all", competition: "", externalGameId: "favorites" } as const;

/** What a new switch turns on: the start, every score (lead changes in basketball), a close finish, the final. */
export const DEFAULT_TEAM_ALERTS = ["start", "score", "close", "final"] as const;

export const TEAM_ALERT_CHOICES: Array<{ id: string; label: string }> = [
  { id: "start", label: "Game starts" },
  { id: "score", label: "Scores" },
  { id: "close", label: "Close late" },
  { id: "final", label: "Final" },
];

export interface FavoriteFan {
  userId: string;
  events: string[];
  /** Favorite team codes by sport, from user_sport_prefs.favorite_teams. */
  teams: Record<string, string[]>;
}

/** Team codes as stored on games: upper case, letters and digits only (favorites are typed by hand). */
export function cleanCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** The fans of either team in this game who want this alert. */
export function fansFor(fans: FavoriteFan[], game: { sport: string; home_code: string; away_code: string }, event: string): string[] {
  const home = cleanCode(game.home_code ?? "");
  const away = cleanCode(game.away_code ?? "");
  return fans
    .filter((f) => f.events.includes(event))
    .filter((f) => {
      const teams = (f.teams[game.sport] ?? []).map(cleanCode);
      return (home !== "" && teams.includes(home)) || (away !== "" && teams.includes(away));
    })
    .map((f) => f.userId);
}

/** Every (sport, team) pair someone follows, for finding today's games. */
export function followedTeams(fans: FavoriteFan[]): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  for (const f of fans) for (const [sport, codes] of Object.entries(f.teams)) for (const c of codes) if (cleanCode(c)) (out[sport] ??= new Set()).add(cleanCode(c));
  return Object.fromEntries(Object.entries(out).map(([s, set]) => [s, [...set]]));
}
