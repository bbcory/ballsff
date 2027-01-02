/**
 * Random Year Bracket for the Post Agent (pure, tested in tests/post-agent-years.test.ts): eight all-time names at a
 * position, and every matchup spins one year of his own career for each of the two. More PPR points in that whole season
 * goes on. From the Games pack (seasons since 1999). Rendered by social/templates/random-year-bracket.
 *
 * Season totals, never an average: the pack counts only games in which a man has a stat, so "a game" came out too high.
 */
import { player, rowStat, teamSeason, type PackIndex } from "./games/pack";
import { round1 } from "./post-agent";

/** Games a season needs to be one of his years, and how many of his best seasons decide who the eight are. */
export const YEAR_GAMES = 8;
export const BEST_YEARS = 7;

export interface YearMan { id: string; name: string; best: number; years: Map<number, { team: string; points: number }> }

/** The eight: the most points over a man's seven best seasons. His years: finished seasons, 8 games or more, all with one team. */
export function yearEight(index: PackIndex, pos: string): YearMan[] {
  const men: YearMan[] = [];
  index.byPlayer.forEach((rows, i) => {
    const p = player(index, i);
    if (p.p !== pos) return;
    const by = new Map<number, number[]>(), years: YearMan["years"] = new Map();
    for (const r of rows) { const y = teamSeason(index, index.rows[r]!.ts).s; by.set(y, [...(by.get(y) ?? []), r]); }
    for (const [y, list] of by) {
      const r = index.rows[list[0]!]!;
      if (list.length === 1 && y !== index.live && rowStat(r, "gp") >= YEAR_GAMES) years.set(y, { team: teamSeason(index, r.ts).a, points: round1(rowStat(r, "ppr")) });
    }
    if (years.size < BEST_YEARS) return;
    const best = [...years.values()].map((v) => v.points).sort((a, b) => b - a).slice(0, BEST_YEARS).reduce((a, b) => a + b, 0);
    men.push({ id: p.id, name: p.n, best, years });
  });
  return men.sort((a, b) => b.best - a.best || (a.id < b.id ? -1 : 1)).slice(0, 8);
}

/** [a, b, [year of a, year of b], points of a, points of b, winner, [team of a, team of b]] */
export type YearMatch = [number, number, [number, number], number, number, number, [string, string]];

/** One bracket: any of a man's own years as likely as the next, never the same year twice for him; ties go to the higher seed. */
export function drawYears(men: readonly YearMan[], rand: () => number): { log: YearMatch[]; champ: number } {
  const log: YearMatch[] = [], used = men.map(() => new Set<number>());
  const spin = (p: number) => {
    const left = [...men[p]!.years.keys()].filter((y) => !used[p]!.has(y)).sort((a, b) => a - b), y = left[Math.floor(rand() * left.length)]!;
    used[p]!.add(y);
    return { y, ...men[p]!.years.get(y)! };
  };
  const game = (a: number, b: number) => {
    const x = spin(a), y = spin(b), win = x.points > y.points ? a : y.points > x.points ? b : Math.min(a, b);
    log.push([a, b, [x.y, y.y], x.points, y.points, win, [x.team, y.team]]);
    return win;
  };
  const r = [game(0, 7), game(3, 4), game(1, 6), game(2, 5)] as const, s = [game(r[0], r[1]), game(r[2], r[3])] as const;
  return { log, champ: game(s[0], s[1]) };
}

/** What the template draws. null: fewer than eight such careers. */
export function yearEpisode(index: PackIndex, pos: string, rand: () => number) {
  const men = yearEight(index, pos);
  if (men.length < 8) return null;
  const { log, champ } = drawYears(men, rand);
  return { position: pos, since: index.pack.first, last: index.lastFull, players: men.map((m) => ({ name: m.name, team: mainTeam(m), years: m.years.size })), log, champ };
}

/** Where he had most of these years (his color in the small bracket). */
function mainTeam(m: YearMan) {
  const n = new Map<string, number>();
  for (const v of m.years.values()) n.set(v.team, (n.get(v.team) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]![0];
}
