import { FANTASY_SPORTS, fantasyPoints } from "./fantasy-sports";
import type { LabDailyPlayer } from "./lab-daily";
import type { GraphPoint } from "./lab-graphs";

export interface BasketballGame { id: string; date: string; opponent: string | null; stats: Record<string, number> }
export interface BasketballHistory { from: string; through: string; games: Record<string, BasketballGame[]> }
export type BasketballMetric = "min" | "pts" | "reb" | "ast" | "stl" | "blk" | "tpm" | "to" | "fga" | "fantasy" | "fpm" | "ts" | "astto";
export const BASKETBALL_METRICS: { key: BasketballMetric; label: string; definition: string; read: string; lower?: boolean }[] = [
  { key: "min", label: "Minutes", definition: "Recorded playing minutes per game.", read: "More minutes create opportunity, not a guarantee of production." },
  { key: "fantasy", label: "Fantasy points", definition: "Recorded box scores scored with BB default basketball points: PTS 1, REB 1.2, AST 1.5, STL/BLK 3, 3PM 0.5, TO −1.", read: "Higher means more recorded fantasy production. These are historical default-scored points, not your league's projection." },
  { key: "fpm", label: "Fantasy / minute", definition: "Default fantasy points divided by total recorded minutes.", read: "Separates playing time from production rate. Small-minute samples can look unusually strong." },
  { key: "pts", label: "Scoring", definition: "Real basketball points per game.", read: "Scoring is one piece of fantasy value; assists, rebounds and defensive stats matter too." },
  { key: "reb", label: "Rebounds", definition: "Total rebounds per game.", read: "Compare against minutes to distinguish opportunity from rebounding production." },
  { key: "ast", label: "Assists", definition: "Assists per game.", read: "Shows playmaking production, not potential assists or passing quality." },
  { key: "stl", label: "Steals", definition: "Steals per game.", read: "Useful fantasy production, but not a complete defensive impact grade." },
  { key: "blk", label: "Blocks", definition: "Blocks per game.", read: "Highlights rim-protection events; this is not a rim-deterrence rating." },
  { key: "tpm", label: "Made threes", definition: "Three-pointers made per game.", read: "Captures perimeter scoring production, not shot quality." },
  { key: "to", label: "Turnovers", definition: "Turnovers per game.", read: "Lower is better in isolation, but high-volume creators handle the ball more.", lower: true },
  { key: "fga", label: "Shot attempts", definition: "Field-goal attempts per game.", read: "A direct measure of shooting opportunity, not usage percentage." },
  { key: "ts", label: "True shooting %", definition: "100 × points ÷ [2 × (field-goal attempts + 0.44 × free-throw attempts)], calculated from totals.", read: "Combines twos, threes and free throws. High efficiency with little volume is not the same as carrying an offense." },
  { key: "astto", label: "Assist / turnover", definition: "Total assists divided by total turnovers. No ratio is reported with zero turnovers.", read: "Higher indicates more assists per turnover; it does not measure every passing decision." },
];
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const needs = (k: BasketballMetric): string[] => k === "fantasy" || k === "fpm" ? ["pts", "reb", "ast", "stl", "blk", "tpm", "to", ...(k === "fpm" ? ["min"] : [])] : k === "ts" ? ["pts", "fga", "fta"] : k === "astto" ? ["ast", "to"] : [k];
export const metricCovered = (g: BasketballGame, k: BasketballMetric) => needs(k).every((s) => finite(g.stats[s]));
const round = (n: number) => Math.round(n * 100) / 100;
export function basketballValue(games: BasketballGame[], metric: BasketballMetric): number | null {
  if (!games.length || !games.every((g) => metricCovered(g, metric))) return null;
  const total = (key: string) => games.reduce((n, g) => n + (g.stats[key] ?? 0), 0);
  const fp = () => games.reduce((n, g) => n + fantasyPoints(g.stats, FANTASY_SPORTS.nba.defaultPoints), 0);
  let value: number;
  if (metric === "fpm") { if (total("min") <= 0) return null; value = fp() / total("min"); }
  else if (metric === "ts") { const d = 2 * (total("fga") + 0.44 * total("fta")); if (d <= 0) return null; value = 100 * total("pts") / d; }
  else if (metric === "astto") { if (total("to") <= 0) return null; value = total("ast") / total("to"); }
  else value = metric === "fantasy" ? fp() / games.length : total(metric) / games.length;
  return round(value);
}
/** Calendar weeks anchored to the snapshot, not each player's last appearance. */
export function basketballWindow(games: BasketballGame[], through: string, weeks: number) {
  const end = Date.parse(`${through}T00:00:00Z`);
  const start = weeks ? end - (weeks * 7 - 1) * 86400000 : -Infinity;
  return games.filter((g) => { const t = Date.parse(`${g.date}T00:00:00Z`); return t >= start && t <= end; }).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
export function basketballPoints(players: LabDailyPlayer[], history: BasketballHistory, x: BasketballMetric, y: BasketballMetric, weeks: number, pos: string, minGames: number): GraphPoint[] {
  return players.filter((p) => pos === "ALL" || p.pos.includes(pos)).flatMap((p) => {
    const games = basketballWindow(history.games[p.id] ?? [], history.through, weeks).filter((g) => metricCovered(g, x) && metricCovered(g, y));
    if (games.length < minGames) return [];
    const xv = basketballValue(games, x), yv = basketballValue(games, y);
    if (xv == null || yv == null) return [];
    const avg = basketballValue(games, "fantasy");
    return [{ id: p.id, name: p.name, team: p.team, pos: p.pos[0] ?? "", x: xv, y: yv, games: games.length, weeks: [], ...(avg == null ? {} : { avg }) }];
  });
}
/** Midrank ties; missing peers are excluded rather than assigned zero. */
export function basketballPercentile(value: number | null, peers: (number | null)[], lower = false): number | null {
  const vals = peers.filter(finite);
  if (value == null || vals.length < 2) return null;
  const below = vals.filter((n) => lower ? n > value : n < value).length;
  const equal = vals.filter((n) => n === value).length;
  return Math.round(100 * (below + equal / 2) / vals.length);
}