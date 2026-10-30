/** All-time head-to-head records between two fantasy teams. Pure. */

export interface SeriesGame {
  season: number;
  week: number;
  homeId: string;
  awayId: string;
  homePts: number;
  awayPts: number;
  playoff?: boolean;
}

export interface Series {
  a: string;
  b: string;
  aWins: number;
  bWins: number;
  ties: number;
  aPts: number;
  bPts: number;
  games: SeriesGame[];
  /** Current streak from the most recent game: who, how many. */
  streak: { teamId: string | null; count: number };
  biggest: SeriesGame | null;
  closest: SeriesGame | null;
}

const key = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);

export function buildSeries(games: SeriesGame[]): Series[] {
  const map = new Map<string, Series>();
  const sorted = [...games].sort((p, q) => p.season - q.season || p.week - q.week);
  for (const g of sorted) {
    const k = key(g.homeId, g.awayId);
    const [a, b] = k.split("|") as [string, string];
    let s = map.get(k);
    if (!s) {
      s = { a, b, aWins: 0, bWins: 0, ties: 0, aPts: 0, bPts: 0, games: [], streak: { teamId: null, count: 0 }, biggest: null, closest: null };
      map.set(k, s);
    }
    const aPts = g.homeId === a ? g.homePts : g.awayPts;
    const bPts = g.homeId === a ? g.awayPts : g.homePts;
    s.aPts += aPts;
    s.bPts += bPts;
    const winner = aPts > bPts ? a : bPts > aPts ? b : null;
    if (winner === a) s.aWins++;
    else if (winner === b) s.bWins++;
    else s.ties++;
    if (winner && s.streak.teamId === winner) s.streak.count++;
    else s.streak = { teamId: winner, count: winner ? 1 : 0 };
    const margin = Math.abs(aPts - bPts);
    if (!s.biggest || margin > Math.abs(s.biggest.homePts - s.biggest.awayPts)) s.biggest = g;
    if (!s.closest || margin < Math.abs(s.closest.homePts - s.closest.awayPts)) s.closest = g;
    s.games.push(g);
  }
  for (const s of map.values()) {
    s.aPts = Math.round(s.aPts * 10) / 10;
    s.bPts = Math.round(s.bPts * 10) / 10;
    s.games.reverse();
  }
  return [...map.values()].sort((x, y) => y.games.length - x.games.length);
}

/** One series as seen from `teamId` (wins first). */
export function fromSide(s: Series, teamId: string) {
  const mine = s.a === teamId;
  return {
    opponentId: mine ? s.b : s.a,
    wins: mine ? s.aWins : s.bWins,
    losses: mine ? s.bWins : s.aWins,
    ties: s.ties,
    pointsFor: mine ? s.aPts : s.bPts,
    pointsAgainst: mine ? s.bPts : s.aPts,
  };
}
