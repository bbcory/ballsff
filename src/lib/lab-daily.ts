/** Client-safe Lab helpers for basketball, baseball and hockey. */

export type LabDailySport = "nba" | "mlb" | "nhl";
export const LAB_DAILY_SPORTS: { key: LabDailySport; label: string }[] = [
  { key: "nba", label: "Basketball" },
  { key: "mlb", label: "Baseball" },
  { key: "nhl", label: "Hockey" },
];
export function isLabDailySport(v: unknown): v is LabDailySport {
  return v === "nba" || v === "mlb" || v === "nhl";
}

export interface LabDailyPlayer {
  id: string;
  name: string;
  team: string;
  pos: string[];
  headshot: string | null;
  injury: string;
  /** Per-game fantasy projection in default points. */
  proj: number;
  /** Season value: projection scaled by how often he actually plays. */
  value: number;
  rank: number;
  gp: number;
  season: number;
  last5: number | null;
  last10: number | null;
  /** Games logged in the last 45 days. */
  recent: number;
  rostered: number | null;
  change: number | null;
  next: { date: string; opp: string; home: boolean } | null;
  stats: Record<string, number>;
  /** Playing time (minutes / plate appearances / innings): last 5 games vs the games before, plus last 8 for a sparkline. */
  use?: { now: number; before: number | null; series: number[] } | null;
  /** Fantasy points per unit of playing time over recent games. */
  rate?: number | null;
  /** Basketball: rank at each eligible position (1 = best). */
  posRanks?: Record<string, number>;
  /** Basketball: ESPN ownership (% rostered / started), ADP and player-rater ranks. */
  market?: { owned: number | null; started: number | null; adp: number | null; rank: number | null; posRank: number | null } | null;
  /** Basketball: where the projection comes from. */
  basis?: string;
  /** Games his NBA team plays in the next 7 days and the 7 after that. */
  games7?: number;
  games14?: number;
  /** Basketball: trade value per week above the waiver line at his best position (hoops-model.tradeValue). */
  trade?: number;
  /** Basketball: last 10 games vs the projection, per game. */
  last10Delta?: number | null;
  /** Basketball: games his NBA team plays in the fantasy playoff window. */
  playoffGames?: number;
}

export interface LabDailyTeamSchedule {
  team: string;
  /** Games by day for the next 14 days, from today. */
  days: { day: string; opp: string; home: boolean }[];
  games7: number;
  games14: number;
}

export interface LabDailyDvp {
  team: string;
  /** Fantasy points allowed per game to each group (default scoring) and the league rank (1 = allows most). */
  allowed: Record<string, { perGame: number; rank: number; games: number }>;
}

export interface LabDailyOut {
  team: string;
  /** Rotation players currently out, with the per-game value sidelined. */
  out: { id: string; name: string; proj: number; injury: string }[];
  minutesOut: number;
}

export interface LabDaily {
  sport: LabDailySport;
  updatedAt: string;
  positions: string[];
  statLabels: Record<string, string>;
  marketSource: string | null;
  players: LabDailyPlayer[];
  /** Scoring in use: a league of the user's, or the sport default. */
  scoringFrom?: { leagueId: string; name: string } | null;
  /** Basketball extras (absent for other sports). */
  schedule?: LabDailyTeamSchedule[];
  dvp?: LabDailyDvp[];
  outByTeam?: LabDailyOut[];
  today?: string;
  /** Fantasy playoff window and games per NBA team in it. */
  playoffs?: { from: string | null; to: string | null; label: string; byTeam: Record<string, number> };
}

/** Points allowed group for a player's eligible positions (any C → C, guards only → G, else F). */
export function dvpGroup(pos: string[]): "G" | "F" | "C" {
  if (pos.includes("C")) return "C";
  if (pos.length && pos.every((x) => x === "PG" || x === "SG")) return "G";
  return "F";
}

/** Streaming value: per-game projection times games in the window. */
export function streamScore(p: LabDailyPlayer, games: number) {
  if (isHurtOut(p.injury)) return 0;
  return Math.round(p.proj * games * 10) / 10;
}

/** What "playing time" means per sport. */
export function usageLabel(sport: LabDailySport, p: { pos: string[] }) {
  if (sport !== "mlb") return "minutes";
  return p.pos.some((x) => x === "SP" || x === "RP" || x === "P") ? "innings" : "plate appearances";
}

export const isHurtOut = (s: string) => /^out|injur|suspen|^il|^ir/i.test(s);

/** Trade fairness: total value each side, with a small consolidation bonus for the best player in the deal. */
export function tradeScore(side: LabDailyPlayer[], other: LabDailyPlayer[]) {
  const total = side.reduce((s, p) => s + p.value, 0);
  const best = Math.max(0, ...side.map((p) => p.value));
  const otherBest = Math.max(0, ...other.map((p) => p.value));
  // Depth pieces are worth less than one better player — roster spots are limited.
  const sorted = [...side].sort((a, b) => b.value - a.value);
  const depth = sorted.reduce((s, p, i) => s + p.value * (i === 0 ? 1 : i === 1 ? 0.8 : 0.6), 0);
  return { total: Math.round(total * 10) / 10, adjusted: Math.round((depth + (best > otherBest ? best * 0.1 : 0)) * 10) / 10 };
}

/** Next game chance: 0 when ruled out or no game in the next 2 days. */
export function startScore(p: LabDailyPlayer, now = Date.now()) {
  if (isHurtOut(p.injury)) return 0;
  if (!p.next) return 0;
  const soon = Date.parse(p.next.date) - now < 2 * 86_400_000;
  if (!soon) return 0;
  const form = p.last5 ?? p.proj;
  const doubt = /doubt|day-to-day|dtd|question/i.test(p.injury) ? 0.75 : 1;
  return Math.round((p.proj * 0.6 + form * 0.4) * doubt * 10) / 10;
}

/** Risers and fallers: last 5 vs season. Hurt players never count as fallers. */
export function trendBoard(players: LabDailyPlayer[], dir: "up" | "down") {
  return players
    .filter((p) => p.last5 != null && p.recent >= 3 && p.season > 0)
    .filter((p) => (dir === "down" ? !p.injury : true))
    .map((p) => ({ p, diff: Math.round(((p.last5 ?? 0) - p.season) * 10) / 10 }))
    .filter((x) => (dir === "up" ? x.diff > 0 : x.diff < 0))
    .sort((a, b) => (dir === "up" ? b.diff - a.diff : a.diff - b.diff))
    .slice(0, 25);
}

export type BuySell = { p: LabDailyPlayer; score: number; why: string };

/**
 * Buy low: healthy, well-projected players whose last 10 games sit well under
 * their projection (rate of return), better with a heavy schedule ahead.
 * Sell high: players running well above projection on a short sample,
 * better with a light schedule ahead. Observational, not a prediction.
 */
export function buySellBoard(players: LabDailyPlayer[], kind: "buy" | "sell"): BuySell[] {
  const out: BuySell[] = [];
  for (const p of players) {
    if (p.last10 == null || p.recent < 5 || p.proj < 12 || isHurtOut(p.injury)) continue;
    const delta = (p.last10 - p.proj) / p.proj;
    const games = p.games14 ?? 7;
    if (kind === "buy") {
      if (delta > -0.1) continue;
      const score = Math.round((-delta * 100 * (p.proj / 30) + (games - 7) * 4) * 10) / 10;
      out.push({ p, score, why: `${p.last10} last 10 vs ${p.proj} projected (${Math.round(delta * 100)}%)${games >= 8 ? ` · ${games} games next 2 weeks` : ""}` });
    } else {
      if (delta < 0.12) continue;
      const score = Math.round((delta * 100 * (p.proj / 30) - (games - 7) * 4) * 10) / 10;
      out.push({ p, score, why: `${p.last10} last 10 vs ${p.proj} projected (+${Math.round(delta * 100)}%)${games <= 6 ? ` · only ${games} games next 2 weeks` : ""}` });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 25);
}
