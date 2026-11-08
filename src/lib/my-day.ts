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
};

export function myDayGames<G extends GameLike>(input: {
  today: string;
  favorites: Record<string, string[]>;
  followed: Set<string>;
  games: G[];
}): Array<MyDayGame<G>> {
  const seen = new Set<string>();
  const out: Array<MyDayGame<G>> = [];
  for (const g of input.games) {
    const key = `${g.sport}:${g.competition}:${g.externalId}`;
    if (seen.has(key)) continue;
    const favs = input.favorites[g.sport] ?? [];
    const mine = favs.includes(g.home.code) ? g.home.code : favs.includes(g.away.code) ? g.away.code : "";
    const followed = input.followed.has(g.externalId);
    if (!mine && !followed) continue;
    const group: MyDayGroup | null =
      g.status === "in" ? "live"
      : g.gameDate === input.today ? (g.status === "post" ? "final" : "today")
      : g.gameDate > input.today && g.status === "pre" ? "tomorrow"
      : null;
    if (!group) continue;
    seen.add(key);
    out.push({ ...g, group, mine, followed });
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
