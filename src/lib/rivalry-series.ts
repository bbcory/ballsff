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

/* ------------------------------------------------------------ rivalry score */

export interface RivalryHeat {
  /** 0–100: how much this pairing has going on. */
  score: number;
  /** Plain facts behind the score, strongest first. */
  reasons: string[];
}

/**
 * Rivalry score from the record itself: how often they've met, how even the
 * series is, how many games were close, playoff meetings, the current streak
 * and whether they've met recently. Pure and deterministic.
 */
export function rivalryHeat(s: Series, currentSeason?: number): RivalryHeat {
  const n = s.games.length;
  if (n === 0) return { score: 0, reasons: [] };
  const decided = s.aWins + s.bWins;
  const close = s.games.filter((g) => Math.abs(g.homePts - g.awayPts) < 10).length;
  const playoff = s.games.filter((g) => g.playoff).length;
  const latest = s.games[0]!; // games are newest first
  const parts: Array<{ pts: number; why: string | null }> = [];

  parts.push({ pts: (Math.min(n, 10) / 10) * 25, why: n >= 3 ? `${n} meetings` : null });
  const balance = decided === 0 ? 1 : 1 - Math.abs(s.aWins - s.bWins) / decided;
  // A 1–0 series isn't "even" in any useful sense; balance counts fully from 4 meetings.
  parts.push({ pts: balance * 25 * Math.min(1, n / 4), why: n >= 2 && s.aWins === s.bWins ? `Series tied ${s.aWins}–${s.bWins}` : n >= 4 && Math.abs(s.aWins - s.bWins) === 1 ? `Separated by one win` : null });
  parts.push({ pts: (close / n) * 20 * Math.min(1, n / 3), why: close >= 2 ? `${close} of ${n} decided by under 10` : null });
  parts.push({ pts: (Math.min(playoff, 3) / 3) * 15, why: playoff > 0 ? `Met ${playoff === 1 ? "once" : `${playoff} times`} in the playoffs` : null });
  parts.push({ pts: s.streak.count >= 3 ? 5 : 0, why: s.streak.count >= 3 ? `${s.streak.count}-game streak` : null });
  const recent = currentSeason == null || latest.season >= currentSeason - 1;
  parts.push({ pts: recent ? 10 : 0, why: null });

  const score = Math.max(0, Math.min(100, Math.round(parts.reduce((t, p) => t + p.pts, 0))));
  const reasons = parts.filter((p) => p.why).sort((x, y) => y.pts - x.pts).map((p) => p.why!);
  return { score, reasons };
}

/** Plain label for a rivalry score. */
export function heatLabel(score: number): string {
  if (score >= 75) return "Top rivalry";
  if (score >= 55) return "Real rivalry";
  if (score >= 35) return "Building";
  return "Early days";
}

/**
 * The week's best rivalry among this week's matchups: the pairing with the
 * highest rivalry score, ties broken by more meetings. Null when nobody has
 * met before or nothing scores at least 30.
 */
export function rivalryOfWeek(
  series: Series[],
  pairs: Array<{ homeId: string; awayId: string }>,
  currentSeason?: number,
): { pair: { homeId: string; awayId: string }; series: Series; heat: RivalryHeat } | null {
  let best: { pair: { homeId: string; awayId: string }; series: Series; heat: RivalryHeat } | null = null;
  for (const p of pairs) {
    const k = key(p.homeId, p.awayId);
    const s = series.find((x) => key(x.a, x.b) === k);
    if (!s) continue;
    const heat = rivalryHeat(s, currentSeason);
    if (heat.score < 30) continue;
    if (!best || heat.score > best.heat.score || (heat.score === best.heat.score && s.games.length > best.series.games.length)) best = { pair: p, series: s, heat };
  }
  return best;
}
