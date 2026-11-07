/** Pure helpers for player-vs-team and player-vs-player history. */

export interface HistoryGame {
  id: string;
  date: string;
  /** Year ESPN files the season under (NBA 2024 = 2023-24). */
  season: number;
  post: boolean;
  home: boolean;
  result: string;
  score: string;
  teamId: string;
  team: string;
  oppId: string;
  opp: string;
  oppName: string;
  oppLogo: string;
  /** Stat name → display value ("10-18", "55.6", "28"). */
  stats: Record<string, string>;
}

export interface PlayerHistory {
  sport: string;
  playerId: string;
  name: string;
  headshot: string;
  position: string;
  team: string;
  labels: string[];
  names: string[];
  seasons: Array<{ year: number; label: string }>;
  games: HistoryGame[];
}

export type GameType = "all" | "reg" | "post";

export interface HistoryFilter {
  from?: number | undefined;
  to?: number | undefined;
  type?: GameType | undefined;
  oppId?: string | undefined;
}

export function filterGames(games: HistoryGame[], f: HistoryFilter): HistoryGame[] {
  return games.filter(
    (g) =>
      (f.from === undefined || g.season >= f.from) &&
      (f.to === undefined || g.season <= f.to) &&
      (!f.type || f.type === "all" || (f.type === "post" ? g.post : !g.post)) &&
      (!f.oppId || g.oppId === f.oppId),
  );
}

/** Range presets relative to the player's own seasons. */
export function presetRange(seasons: number[], preset: "season" | "last5" | "career"): { from?: number; to?: number } {
  if (!seasons.length || preset === "career") return {};
  const last = seasons[seasons.length - 1]!;
  return preset === "season" ? { from: last, to: last } : { from: last - 4, to: last };
}

const isPct = (name: string) => /pct|percentage/i.test(name);
const isMadeAtt = (v: string) => /^\d+-\d+$/.test(v);
const isMax = (name: string) => /^long|longest/i.test(name);
const isRate = (name: string) => /^(yardsPer|avg|average|era|whip|savePct|goalsAgainstAverage|ops|onBase|slugging)/i.test(name) || /Average$/.test(name);

function numeric(v: string | undefined): number | null {
  if (v === undefined || v === "" || v === "-" || v === "--") return null;
  // Minutes "34:12" → 34.2
  const clock = v.match(/^(\d+):(\d{2})$/);
  if (clock) return Number(clock[1]) + Number(clock[2]) / 60;
  const n = Number(v.replace(/[%,]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export interface StatAverage {
  name: string;
  label: string;
  /** Per-game average (or recomputed % / max). */
  value: number | null;
  /** Display, e.g. "8.4-17.1" or "48.9". */
  display: string;
  total: string;
}

/** Per-game averages over a set of games, label by label. */
export function averages(h: Pick<PlayerHistory, "labels" | "names">, games: HistoryGame[]): StatAverage[] {
  const n = games.length;
  return h.names.map((name, i) => {
    const label = h.labels[i] ?? name;
    const values = games.map((g) => g.stats[name]);
    const present = values.filter((v): v is string => v !== undefined && v !== "-" && v !== "");
    if (!n || !present.length) return { name, label, value: null, display: "–", total: "–" };
    if (present.some(isMadeAtt)) {
      let made = 0, att = 0;
      for (const v of present) {
        const [m, a] = v.split("-").map(Number);
        made += m ?? 0;
        att += a ?? 0;
      }
      return { name, label, value: made / present.length, display: `${(made / present.length).toFixed(1)}-${(att / present.length).toFixed(1)}`, total: `${made}-${att}` };
    }
    // Shooting % recomputed from the made-attempted column before it.
    if (isPct(name) && i > 0) {
      const prev = h.names[i - 1]!;
      let made = 0, att = 0, ok = false;
      for (const g of games) {
        const v = g.stats[prev];
        if (v && isMadeAtt(v)) {
          const [m, a] = v.split("-").map(Number);
          made += m ?? 0;
          att += a ?? 0;
          ok = true;
        }
      }
      if (ok) {
        const pct = att ? (made / att) * 100 : 0;
        return { name, label, value: pct, display: att ? pct.toFixed(1) : "–", total: att ? pct.toFixed(1) : "–" };
      }
    }
    const nums = present.map(numeric).filter((x): x is number => x !== null);
    if (!nums.length) return { name, label, value: null, display: "–", total: "–" };
    if (isMax(name)) {
      const m = Math.max(...nums);
      return { name, label, value: m, display: String(m), total: String(m) };
    }
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = sum / nums.length;
    if (isPct(name) || isRate(name)) return { name, label, value: avg, display: avg.toFixed(avg < 10 ? 2 : 1), total: avg.toFixed(avg < 10 ? 2 : 1) };
    return { name, label, value: avg, display: avg.toFixed(1), total: Number.isInteger(sum) ? String(sum) : sum.toFixed(1) };
  });
}

export function record(games: HistoryGame[]) {
  let w = 0, l = 0, t = 0;
  for (const g of games) {
    if (g.result === "W") w += 1;
    else if (g.result === "L") l += 1;
    else if (g.result === "T" || g.result === "D") t += 1;
  }
  return { w, l, t, text: t ? `${w}-${l}-${t}` : `${w}-${l}` };
}

/** Headline stat names per sport family, in order; first available wins. */
const KEY_STATS: Record<string, string[]> = {
  basketball: ["points", "totalRebounds", "assists", "steals", "blocks", "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "fieldGoalPct"],
  football: ["passingYards", "passingTouchdowns", "interceptions", "rushingYards", "rushingTouchdowns", "receptions", "receivingYards", "receivingTouchdowns", "receivingTargets", "totalTackles", "sacks"],
  baseball: ["hits", "homeRuns", "RBIs", "runs", "avg", "OPS", "strikeouts", "innings", "ERA", "earnedRuns"],
  hockey: ["goals", "assists", "points", "shotsTotal", "plusMinus", "saves", "savePct", "goalsAgainst"],
  soccer: ["totalGoals", "goalAssists", "totalShots", "shotsOnTarget", "saves"],
};

export function sportFamilyOf(sport: string) {
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw" || sport === "wnba") return "basketball";
  if (sport === "nfl" || sport === "ncaaf") return "football";
  if (sport === "mlb") return "baseball";
  if (sport === "nhl") return "hockey";
  return "soccer";
}

/** Up to `max` headline stats this player actually records. */
const FOOTBALL_BY_POS: Record<string, string[]> = {
  QB: ["passingYards", "passingTouchdowns", "interceptions", "rushingYards", "rushingTouchdowns"],
  RB: ["rushingYards", "rushingTouchdowns", "receptions", "receivingYards", "receivingTouchdowns"],
  WR: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"],
  TE: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"],
};
/** ESPN reuses "YDS"/"TD"/"AVG" across categories; make them unambiguous. */
const CLEAR_LABEL: Record<string, string> = {
  passingYards: "Pass Yds", passingTouchdowns: "Pass TD", rushingYards: "Rush Yds", rushingTouchdowns: "Rush TD",
  receivingYards: "Rec Yds", receivingTouchdowns: "Rec TD", receivingTargets: "Tgts", yardsPerReception: "Yds/Rec",
  yardsPerRushAttempt: "Yds/Car", longReception: "Long Rec", longRushing: "Long Rush", rushingAttempts: "Car",
};
export const clearLabel = (a: StatAverage): StatAverage => (CLEAR_LABEL[a.name] ? { ...a, label: CLEAR_LABEL[a.name]! } : a);

export function keyStats(sport: string, avgs: StatAverage[], max = 4, position = ""): StatAverage[] {
  const fam = sportFamilyOf(sport);
  const wanted = (fam === "football" && FOOTBALL_BY_POS[position.toUpperCase()]) || KEY_STATS[fam] || [];
  const byName = new Map(avgs.map((a) => [a.name, a]));
  const out: StatAverage[] = [];
  for (const name of wanted) {
    const a = byName.get(name);
    // Skip stats he never really records (a WR's 0.0 passing yards).
    if (a && a.value !== null && (a.value > 0.05 || /pct|avg|era/i.test(name))) out.push(clearLabel(a));
    if (out.length >= max) break;
  }
  return out.length ? out : avgs.filter((a) => a.value !== null).slice(0, max).map(clearLabel);
}

/** Stats where a lower number is better. */
export const LOWER_BETTER = /turnovers|fouls|interceptions|fumbles|ERA|WHIP|earnedRuns|goalsAgainst|strikeouts$/;

/** Opponents faced in a set of games, most games first. */
export function opponents(games: HistoryGame[]) {
  const map = new Map<string, { id: string; abbr: string; name: string; logo: string; games: number }>();
  for (const g of games) {
    if (!g.oppId) continue;
    const cur = map.get(g.oppId) ?? { id: g.oppId, abbr: g.opp, name: g.oppName, logo: g.oppLogo, games: 0 };
    cur.games += 1;
    map.set(g.oppId, cur);
  }
  return [...map.values()].sort((a, b) => a.abbr.localeCompare(b.abbr));
}

/** Games both players appeared in on opposite teams, paired. */
export function headToHead(a: HistoryGame[], b: HistoryGame[]) {
  const bById = new Map(b.map((g) => [g.id, g]));
  const out: Array<{ a: HistoryGame; b: HistoryGame }> = [];
  for (const g of a) {
    const other = bById.get(g.id);
    if (other && g.teamId && other.teamId && g.teamId !== other.teamId) out.push({ a: g, b: other });
  }
  return out;
}

/** Played at all in the game (a DNP line has no stats). */
export function appeared(g: HistoryGame) {
  return Object.values(g.stats).some((v) => v && v !== "0" && v !== "-" && v !== "0-0" && v !== "0:00");
}

/** Where one opponent ranks among every opponent faced, per stat (1 = his best). */
export function opponentRanks(h: Pick<PlayerHistory, "labels" | "names">, games: HistoryGame[], oppId: string, statNames: string[]) {
  const byOpp = new Map<string, HistoryGame[]>();
  for (const g of games) if (g.oppId) byOpp.set(g.oppId, [...(byOpp.get(g.oppId) ?? []), g]);
  const avgByOpp = new Map([...byOpp].map(([id, gs]) => [id, new Map(averages(h, gs).map((a) => [a.name, a.value]))]));
  const out: Record<string, { rank: number; of: number }> = {};
  for (const name of statNames) {
    const lower = LOWER_BETTER.test(name);
    const vals = [...avgByOpp].map(([id, m]) => ({ id, v: m.get(name) })).filter((x): x is { id: string; v: number } => typeof x.v === "number");
    const mine = vals.find((x) => x.id === oppId);
    if (!mine) continue;
    const better = vals.filter((x) => (lower ? x.v < mine.v : x.v > mine.v)).length;
    out[name] = { rank: better + 1, of: vals.length };
  }
  return out;
}

export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

// ---------------------------------------------------------------------------
// BB Score per logged game (game-log stat names → BB Score inputs).
import { computeBBScore, hasBBScore } from "./bb-score";

function n(stats: Record<string, string>, ...names: string[]): number {
  for (const name of names) {
    const v = stats[name];
    if (v === undefined) continue;
    const x = Number(String(v).replace(/[%,]/g, ""));
    if (Number.isFinite(x)) return x;
  }
  return 0;
}
function madeAtt(stats: Record<string, string>, name: string): [number, number] {
  const v = stats[name];
  if (!v || !/^\d+-\d+$/.test(v)) return [0, 0];
  const [m, a] = v.split("-").map(Number);
  return [m ?? 0, a ?? 0];
}
const DEF_POS = /^(DE|DT|NT|LB|ILB|OLB|MLB|CB|S|FS|SS|DB|DL|EDGE)$/;

/** BB Score (0-100) for one logged game, or null when the sport has none. */
export function gameBBScore(sport: string, g: HistoryGame, position = ""): number | null {
  if (!hasBBScore(sport) || !appeared(g)) return null;
  const s = g.stats;
  const won = g.result === "W" ? true : g.result === "L" ? false : null;
  const m = g.score.match(/(\d+)-(\d+)/);
  const margin = m ? Math.abs(Number(m[1]) - Number(m[2])) * (won === false ? -1 : 1) : 0;
  let stats: Record<string, number> = {};
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") {
    const [, fga] = madeAtt(s, "fieldGoalsMade-fieldGoalsAttempted");
    const [fg3m] = madeAtt(s, "threePointFieldGoalsMade-threePointFieldGoalsAttempted");
    const [, fta] = madeAtt(s, "freeThrowsMade-freeThrowsAttempted");
    stats = { pts: n(s, "points"), reb: n(s, "totalRebounds", "rebounds"), ast: n(s, "assists"), stl: n(s, "steals"), blk: n(s, "blocks"), tov: n(s, "turnovers"), pf: n(s, "fouls"), fg3m, fga, fta, plus_minus: n(s, "plusMinus") };
  } else if (sport === "nfl" || sport === "ncaaf") {
    const def = DEF_POS.test(position.toUpperCase());
    stats = {
      pass_yd: n(s, "passingYards"), pass_td: n(s, "passingTouchdowns"), pass_cmp: n(s, "completions"), pass_att: n(s, "passingAttempts"),
      pass_int: def ? 0 : n(s, "interceptions"), def_int: def ? n(s, "interceptions") : 0,
      rush_yd: n(s, "rushingYards"), rush_td: n(s, "rushingTouchdowns"), rush_att: n(s, "rushingAttempts"),
      rec: n(s, "receptions"), rec_yd: n(s, "receivingYards"), rec_td: n(s, "receivingTouchdowns"), fum_lost: n(s, "fumblesLost"),
      tackles: n(s, "totalTackles"), tfl: n(s, "tacklesForLoss"), sacks: def ? n(s, "sacks") : 0, pass_sacked: def ? 0 : 0,
      pass_def: n(s, "passesDefended"), forced_fum: n(s, "fumblesForced"), fum_rec: n(s, "fumblesRecovered"),
      fgm: n(s, "fieldGoalsMade"), xpm: n(s, "extraPointsMade"),
    };
    const [fgm, fga] = madeAtt(s, "fieldGoalsMade-fieldGoalAttempts");
    if (fga) Object.assign(stats, { fgm, fg_miss: fga - fgm });
  } else if (sport === "mlb") {
    const pitcher = /^(P|SP|RP)$/.test(position.toUpperCase()) || s["innings"] !== undefined;
    if (pitcher) {
      const ipRaw = n(s, "innings");
      const ip = Math.floor(ipRaw) + ((ipRaw % 1) * 10) / 3;
      stats = { ip, k: n(s, "strikeouts"), er: n(s, "earnedRuns"), bb_allowed: n(s, "walks"), h_allowed: n(s, "hits"), win: /W/.test(s["decisions"] ?? s["wins"] ?? "") ? 1 : 0 };
    } else {
      const xb = n(s, "doubles") + 2 * n(s, "triples") + 3 * n(s, "homeRuns");
      stats = { h: n(s, "hits"), extra_bases: xb, hr: n(s, "homeRuns"), rbi: n(s, "RBIs"), r: n(s, "runs"), bb: n(s, "walks"), sb: n(s, "stolenBases"), so: n(s, "strikeouts"), ab: n(s, "atBats") };
    }
  } else if (sport === "nhl") {
    const saves = n(s, "saves");
    const ga = n(s, "goalsAgainst");
    stats = saves || ga
      ? { saves, goals_against: ga, shots_against: saves + ga, shutout: saves && !ga ? 1 : 0 }
      : { g: n(s, "goals"), a: n(s, "assists"), sog: n(s, "shotsTotal"), plus_minus: n(s, "plusMinus"), blk: n(s, "blockedShots"), hits: n(s, "hits"), pim: n(s, "penaltyMinutes") };
  }
  else if (sport === "soccer") {
    const keeper = position.toUpperCase() === "G" || position.toUpperCase() === "GK";
    const conceded = n(s, "goalsConceded");
    stats = {
      played: 1, goals: n(s, "totalGoals"), assists: n(s, "goalAssists"), shots_on_target: n(s, "shotsOnTarget"), shots: n(s, "totalShots"),
      fouls_won: n(s, "foulsSuffered"), fouls: n(s, "foulsCommitted"), yellow: n(s, "yellowCards"), red: n(s, "redCards"), own_goals: n(s, "ownGoals"),
      ...(keeper ? { saves: n(s, "saves"), goals_conceded: conceded, clean_sheet: conceded === 0 ? 1 : 0 } : {}),
    };
  }
  return computeBBScore(sport, stats, { won, margin, position }).score;
}

/** Average BB Score across games, ignoring games without one. */
export function avgBBScore(sport: string, games: HistoryGame[], position = ""): number | null {
  const vals = games.map((g) => gameBBScore(sport, g, position)).filter((x): x is number => x !== null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
