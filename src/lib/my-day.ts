/**
 * My Day ordering (pure, client-safe): which of your teams' and followed
 * games to show and in what order — live first, then the rest of today by
 * start time, then today's finals, then tomorrow's first games.
 */

export type MyDayGroup = "live" | "today" | "final" | "tomorrow";

interface GameLike {
  sport: string;
  competition: string;
  externalId: string;
  gameDate: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  home: { code: string };
  away: { code: string };
}

export type MyDayGame<G extends GameLike = GameLike> = G & {
  group: MyDayGroup;
  /** Your favorite team's code in this game ("" when it's only followed). */
  mine: string;
  followed: boolean;
  /** Your fantasy players in this game, by name (Dec 22, 2026: My games). */
  players: string[];
};

const TEAM_ALIASES: Record<string, Record<string, string>> = {
  nfl: { ARZ: "ARI", BLT: "BAL", CLV: "CLE", HST: "HOU", JAC: "JAX", OAK: "LV", SD: "LAC", STL: "LAR", WSH: "WAS" },
  nhl: { UTAH: "UTA" },
};

/** One spelling per team, so a fantasy roster's team code finds its game ("WSH"/"WAS", "UTAH"/"UTA"). */
export function teamKey(sport: string, code: string): string {
  const c = (code ?? "").trim().toUpperCase();
  return TEAM_ALIASES[sport]?.[c] ?? c;
}

export function myDayGames<G extends GameLike>(input: {
  today: string;
  favorites: Record<string, string[]>;
  followed: Set<string>;
  games: G[];
  /** Your fantasy players by sport, then team code (any spelling), then names. */
  players?: Record<string, Record<string, string[]>>;
}): Array<MyDayGame<G>> {
  const seen = new Set<string>();
  const out: Array<MyDayGame<G>> = [];
  const byTeam = new Map<string, string[]>();
  for (const [sport, teams] of Object.entries(input.players ?? {})) {
    for (const [code, names] of Object.entries(teams)) {
      const k = `${sport}:${teamKey(sport, code)}`;
      byTeam.set(k, [...(byTeam.get(k) ?? []), ...names]);
    }
  }
  for (const g of input.games) {
    const key = `${g.sport}:${g.competition}:${g.externalId}`;
    if (seen.has(key)) continue;
    const favs = input.favorites[g.sport] ?? [];
    const mine = favs.includes(g.home.code) ? g.home.code : favs.includes(g.away.code) ? g.away.code : "";
    const followed = input.followed.has(g.externalId);
    const players = [...new Set([...(byTeam.get(`${g.sport}:${teamKey(g.sport, g.away.code)}`) ?? []), ...(byTeam.get(`${g.sport}:${teamKey(g.sport, g.home.code)}`) ?? [])])];
    if (!mine && !followed && players.length === 0) continue;
    const group: MyDayGroup | null =
      g.status === "in" ? "live"
      : g.gameDate === input.today ? (g.status === "post" ? "final" : "today")
      : g.gameDate > input.today && g.status === "pre" ? "tomorrow"
      : null;
    if (!group) continue;
    seen.add(key);
    out.push({ ...g, group, mine, followed, players });
  }
  const rank: Record<MyDayGroup, number> = { live: 0, today: 1, final: 2, tomorrow: 3 };
  return out.sort((a, b) => rank[a.group] - rank[b.group] || (a.group === "final" ? (b.startTime ?? "").localeCompare(a.startTime ?? "") : (a.startTime ?? "").localeCompare(b.startTime ?? "")));
}

/** "Good morning" / "Good afternoon" / "Good evening" / "Late night" by local hour. */
export function greeting(hour: number): string {
  if (hour < 5) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "J. Chase, T. Higgins +2": your fantasy players in a game, for the card's bottom line. */
export function playersNote(players: string[] | undefined): string | undefined {
  if (!players?.length) return undefined;
  return players.slice(0, 3).join(", ") + (players.length > 3 ? ` +${players.length - 3}` : "");
}
