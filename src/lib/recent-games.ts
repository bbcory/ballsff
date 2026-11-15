/**
 * "Recent performances" on a player's page (pure, tested): this season's games, newest
 * first, each with its BB Score and the three numbers that matter for that player
 * (RB: yards / TD / catches; QB: pass yards / TD / INT; NBA: pts / reb / ast …).
 */
import { appeared, gameBBScore, type HistoryGame } from "./player-history";

export interface StatBit { value: string; label: string }

export interface RecentGame {
  id: string;
  date: string;
  home: boolean;
  opp: string;
  oppLogo: string;
  result: string;
  score: string;
  post: boolean;
  bb: number | null;
  line: StatBit[];
}

function num(stats: Record<string, string>, ...names: string[]): number {
  for (const name of names) {
    const v = stats[name];
    if (v === undefined || v === "" || v === "-") continue;
    const x = Number(String(v).replace(/[%,]/g, ""));
    if (Number.isFinite(x)) return x;
  }
  return 0;
}
function made(stats: Record<string, string>, name: string): number {
  const v = stats[name];
  if (!v || !/^\d+-\d+$/.test(v)) return 0;
  return Number(v.split("-")[0]) || 0;
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const bits = (...pairs: Array<[number | string, string]>): StatBit[] => pairs.map(([v, label]) => ({ value: typeof v === "number" ? fmt(v) : v, label }));

const DEF = /^(DE|DT|NT|LB|ILB|OLB|MLB|CB|S|FS|SS|DB|DL|EDGE)$/;

/** The three headline numbers for one game. */
export function gameLine(sport: string, g: HistoryGame, position = ""): StatBit[] {
  const s = g.stats;
  const pos = position.toUpperCase();
  if (sport === "nfl" || sport === "ncaaf") {
    const passYd = num(s, "passingYards");
    const rushYd = num(s, "rushingYards");
    const recYd = num(s, "receivingYards");
    const td = num(s, "rushingTouchdowns") + num(s, "receivingTouchdowns");
    if (pos === "QB" || (!pos && passYd > rushYd + recYd)) return bits([passYd, "yds"], [num(s, "passingTouchdowns") + num(s, "rushingTouchdowns"), "td"], [num(s, "interceptions"), "int"]);
    if (pos === "K" || pos === "PK") return bits([made(s, "fieldGoalsMade-fieldGoalAttempts") || num(s, "fieldGoalsMade"), "fg"], [made(s, "extraPointsMade-extraPointAttempts") || num(s, "extraPointsMade"), "xp"], [num(s, "longFieldGoalMade", "longFieldGoal"), "lng"]);
    if (DEF.test(pos)) return bits([num(s, "totalTackles"), "tkl"], [num(s, "sacks"), "sack"], [num(s, "interceptions"), "int"]);
    if (pos === "RB" || pos === "FB" || (!pos && rushYd >= recYd)) return bits([rushYd + recYd, "yds"], [td, "td"], [num(s, "receptions"), "rec"]);
    return bits([recYd, "yds"], [td, "td"], [num(s, "receptions"), "rec"]);
  }
  if (sport === "nba" || sport === "wnba" || sport === "ncaam" || sport === "ncaaw") {
    return bits([num(s, "points"), "pts"], [num(s, "totalRebounds", "rebounds"), "reb"], [num(s, "assists"), "ast"]);
  }
  if (sport === "mlb") {
    if (/^(P|SP|RP)$/.test(pos) || s["innings"] !== undefined) return bits([s["innings"] ?? "0", "ip"], [num(s, "strikeouts"), "k"], [num(s, "earnedRuns"), "er"]);
    return bits([num(s, "hits"), "h"], [num(s, "homeRuns"), "hr"], [num(s, "RBIs"), "rbi"]);
  }
  if (sport === "nhl") {
    if (pos === "G" || s["saves"] !== undefined) return bits([num(s, "saves"), "sv"], [num(s, "goalsAgainst"), "ga"], [s["savePct"] ?? "-", "sv%"]);
    return bits([num(s, "goals"), "g"], [num(s, "assists"), "a"], [num(s, "shotsTotal"), "sog"]);
  }
  if (sport === "soccer") {
    if (pos === "G" || pos === "GK") return bits([num(s, "saves"), "sv"], [num(s, "goalsConceded"), "ga"], [num(s, "goalsConceded") === 0 ? "Yes" : "No", "cs"]);
    return bits([num(s, "totalGoals"), "g"], [num(s, "goalAssists"), "a"], [num(s, "shotsOnTarget"), "sot"]);
  }
  // Anything else: the first three numbers in the line.
  return Object.entries(s).filter(([, v]) => /^-?\d+(\.\d+)?$/.test(v)).slice(0, 3).map(([k, v]) => ({ value: v, label: k.slice(0, 4).toLowerCase() }));
}

/** The season in progress: the latest season in the log (regular + playoffs), games played only. */
export function currentSeasonGames(games: HistoryGame[]): HistoryGame[] {
  const played = games.filter(appeared);
  if (!played.length) return [];
  const latest = Math.max(...played.map((g) => g.season));
  return played.filter((g) => g.season === latest);
}

/** This season's games, newest first, ready to show. */
export function recentGames(sport: string, games: HistoryGame[], position = ""): RecentGame[] {
  return currentSeasonGames(games)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((g) => ({
      id: g.id, date: g.date, home: g.home, opp: g.opp, oppLogo: g.oppLogo, result: g.result, score: g.score, post: g.post,
      bb: gameBBScore(sport, g, position),
      line: gameLine(sport, g, position),
    }));
}

/** Season BB Score average (games with a score only), one decimal. */
export function seasonBBAverage(rows: RecentGame[]): number | null {
  const vals = rows.map((r) => r.bb).filter((x): x is number => x != null);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}
