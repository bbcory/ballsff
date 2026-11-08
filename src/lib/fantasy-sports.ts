/** Client-safe fantasy sport registry. Football keeps its existing engine; other sports read from here. */

import { COLLEGE_DEFAULT_SLOTS, COLLEGE_POINTS, COLLEGE_POSITIONS, COLLEGE_TEAM_POINTS } from "./college-fantasy";

export type FantasySport = "nfl" | "nba" | "mlb" | "ncaaf" | "nhl";
/**
 * points = head-to-head fantasy points; categories = head-to-head, win each
 * category each week; roto = season-long: teams are ranked in every category
 * on season totals and the ranks add up (no weekly wins and losses).
 */
export type ScoringFormat = "points" | "categories" | "roto";

/** Formats that are scored by categories (the category list applies). */
export const usesCategories = (f: string | null | undefined) => f === "categories" || f === "roto";

/** Stat keys that add up: one key, several keys, or keys with weights (total bases = 1B + 2×2B…). */
export type StatSum = string | string[] | Record<string, number>;

export interface CategoryDef {
  key: string;
  label: string;
  /** Lower wins (turnovers, ERA). */
  lowerWins?: boolean;
  /**
   * Ratio categories are computed from the week's totals, never averaged:
   * sum(made) / sum(att) × scale. ERA = ER × 9 / IP, WHIP = (H + BB) / IP.
   */
  ratio?: { made: StatSum; att: StatSum; scale?: number };
  /** Counting category made of several stats (Saves + Holds). */
  sum?: string[];
  /** Decimal places when shown (ratios default to 3). */
  digits?: number;
}

export interface FantasySportDef {
  key: FantasySport;
  label: string;
  available: boolean;
  dailyLineups: boolean;
  positions: string[];
  /** Slot -> positions that may fill it. */
  slotEligibility: Record<string, string[]>;
  defaultSlots: { slot: string; count: number }[];
  defaultPoints: Record<string, number>;
  defaultCategories: string[];
  categories: CategoryDef[];
  statLabels: Record<string, string>;
}

const NBA: FantasySportDef = {
  key: "nba",
  label: "Basketball",
  available: true,
  dailyLineups: true,
  positions: ["PG", "SG", "SF", "PF", "C"],
  slotEligibility: {
    PG: ["PG"],
    SG: ["SG"],
    SF: ["SF"],
    PF: ["PF"],
    C: ["C"],
    G: ["PG", "SG"],
    F: ["SF", "PF"],
    UTIL: ["PG", "SG", "SF", "PF", "C"],
    BN: ["PG", "SG", "SF", "PF", "C"],
    IR: ["PG", "SG", "SF", "PF", "C"],
  },
  defaultSlots: [
    { slot: "PG", count: 1 },
    { slot: "SG", count: 1 },
    { slot: "SF", count: 1 },
    { slot: "PF", count: 1 },
    { slot: "C", count: 1 },
    { slot: "G", count: 1 },
    { slot: "F", count: 1 },
    { slot: "UTIL", count: 2 },
    { slot: "BN", count: 3 },
    { slot: "IR", count: 2 },
  ],
  defaultPoints: { pts: 1, reb: 1.2, ast: 1.5, stl: 3, blk: 3, tpm: 0.5, to: -1, fgm: 0, fga: 0, ftm: 0, fta: 0 },
  defaultCategories: ["pts", "reb", "ast", "stl", "blk", "tpm", "fgpct", "ftpct", "to"],
  categories: [
    { key: "pts", label: "PTS" },
    { key: "reb", label: "REB" },
    { key: "ast", label: "AST" },
    { key: "stl", label: "STL" },
    { key: "blk", label: "BLK" },
    { key: "tpm", label: "3PM" },
    { key: "fgpct", label: "FG%", ratio: { made: "fgm", att: "fga" } },
    { key: "ftpct", label: "FT%", ratio: { made: "ftm", att: "fta" } },
    { key: "to", label: "TO", lowerWins: true },
  ],
  statLabels: { pts: "PTS", reb: "REB", ast: "AST", stl: "STL", blk: "BLK", tpm: "3PM", to: "TO", fgm: "FGM", fga: "FGA", ftm: "FTM", fta: "FTA", min: "MIN" },
};

const NHL_SKATERS = ["C", "LW", "RW", "D"];
const NHL: FantasySportDef = {
  key: "nhl",
  label: "Hockey",
  available: true,
  dailyLineups: true,
  positions: ["C", "LW", "RW", "D", "G"],
  slotEligibility: {
    C: ["C"],
    LW: ["LW"],
    RW: ["RW"],
    D: ["D"],
    G: ["G"],
    UTIL: NHL_SKATERS,
    BN: ["C", "LW", "RW", "D", "G"],
    IR: ["C", "LW", "RW", "D", "G"],
  },
  defaultSlots: [
    { slot: "C", count: 2 },
    { slot: "LW", count: 2 },
    { slot: "RW", count: 2 },
    { slot: "D", count: 4 },
    { slot: "G", count: 2 },
    { slot: "UTIL", count: 1 },
    { slot: "BN", count: 5 },
    { slot: "IR", count: 2 },
  ],
  defaultPoints: { g: 3, a: 2, pm: 0.5, sog: 0.4, hit: 0.3, blk: 0.5, w: 4, ga: -2, sv: 0.2, so: 3 },
  defaultCategories: ["g", "a", "pm", "sog", "hit", "blk", "w", "sv", "so"],
  categories: [
    { key: "g", label: "G" },
    { key: "a", label: "A" },
    { key: "pm", label: "+/-" },
    { key: "sog", label: "SOG" },
    { key: "hit", label: "HIT" },
    { key: "blk", label: "BLK" },
    { key: "w", label: "W" },
    { key: "sv", label: "SV" },
    { key: "so", label: "SO" },
    { key: "ga", label: "GA", lowerWins: true },
    { key: "svpct", label: "SV%", ratio: { made: "sv", att: "sa" } },
    // Goalie minutes are kept apart from skater ice time so team totals don't mix them.
    { key: "gaa", label: "GAA", lowerWins: true, ratio: { made: "ga", att: "gmin", scale: 60 }, digits: 2 },
    { key: "pim", label: "PIM" },
    { key: "fow", label: "FOW" },
    { key: "sa", label: "SA" },
  ],
  statLabels: { g: "G", a: "A", pm: "+/-", sog: "SOG", hit: "HIT", blk: "BLK", pim: "PIM", fow: "FOW", w: "W", ga: "GA", sv: "SV", sa: "SA", so: "SO", min: "TOI" },
};

const MLB_HITTERS = ["C", "1B", "2B", "3B", "SS", "OF", "DH"];
const MLB: FantasySportDef = {
  key: "mlb",
  label: "Baseball",
  available: true,
  dailyLineups: true,
  positions: ["C", "1B", "2B", "3B", "SS", "OF", "DH", "SP", "RP"],
  slotEligibility: {
    C: ["C"],
    "1B": ["1B"],
    "2B": ["2B"],
    "3B": ["3B"],
    SS: ["SS"],
    OF: ["OF"],
    UTIL: MLB_HITTERS,
    SP: ["SP"],
    RP: ["RP"],
    P: ["SP", "RP"],
    BN: [...MLB_HITTERS, "SP", "RP"],
    IR: [...MLB_HITTERS, "SP", "RP"],
  },
  defaultSlots: [
    { slot: "C", count: 1 },
    { slot: "1B", count: 1 },
    { slot: "2B", count: 1 },
    { slot: "3B", count: 1 },
    { slot: "SS", count: 1 },
    { slot: "OF", count: 3 },
    { slot: "UTIL", count: 2 },
    { slot: "SP", count: 2 },
    { slot: "RP", count: 2 },
    { slot: "P", count: 3 },
    { slot: "BN", count: 5 },
    { slot: "IR", count: 3 },
  ],
  defaultPoints: { r: 1, b1: 1, b2: 2, b3: 3, hr: 4, rbi: 1, bb: 1, sb: 2, k: -0.5, ip: 3, pk: 1, w: 5, l: -3, sv: 5, hld: 3, er: -2, ha: -1, pbb: -1 },
  defaultCategories: ["r", "hr", "rbi", "sb", "avg", "w", "sv", "pk", "era", "whip"],
  categories: [
    { key: "r", label: "R" },
    { key: "hr", label: "HR" },
    { key: "rbi", label: "RBI" },
    { key: "sb", label: "SB" },
    { key: "avg", label: "AVG", ratio: { made: "h", att: "ab" } },
    { key: "w", label: "W" },
    { key: "sv", label: "SV" },
    { key: "pk", label: "K" },
    { key: "era", label: "ERA", lowerWins: true, ratio: { made: "er", att: "ip", scale: 9 }, digits: 2 },
    { key: "whip", label: "WHIP", lowerWins: true, ratio: { made: ["ha", "pbb"], att: "ip" }, digits: 2 },
    // Walks stand in for HBP + sacrifice flies, which the box score doesn't carry.
    { key: "obp", label: "OBP", ratio: { made: ["h", "bb"], att: ["ab", "bb"] } },
    { key: "slg", label: "SLG", ratio: { made: { b1: 1, b2: 2, b3: 3, hr: 4 }, att: "ab" } },
    { key: "h", label: "H" },
    { key: "k", label: "K (bat)", lowerWins: true },
    { key: "hld", label: "HLD" },
    { key: "svhd", label: "SV+HLD", sum: ["sv", "hld"] },
    { key: "qs", label: "QS" },
    { key: "k9", label: "K/9", ratio: { made: "pk", att: "ip", scale: 9 }, digits: 2 },
    { key: "l", label: "L", lowerWins: true },
  ],
  statLabels: { r: "R", h: "H", ab: "AB", b1: "1B", b2: "2B", b3: "3B", hr: "HR", rbi: "RBI", bb: "BB", sb: "SB", k: "K", ip: "IP", pk: "K", w: "W", l: "L", sv: "SV", hld: "HLD", qs: "QS", er: "ER", ha: "H", pbb: "BB" },
};

const soon = (key: FantasySport, label: string): FantasySportDef => ({
  key,
  label,
  available: false,
  dailyLineups: false,
  positions: [],
  slotEligibility: {},
  defaultSlots: [],
  defaultPoints: {},
  defaultCategories: [],
  categories: [],
  statLabels: {},
});

export const FANTASY_SPORTS: Record<FantasySport, FantasySportDef> = {
  nfl: { ...soon("nfl", "Football"), available: true, dailyLineups: false },
  nba: NBA,
  mlb: MLB,
  ncaaf: {
    key: "ncaaf", label: "College Football", available: true, dailyLineups: true,
    positions: [...COLLEGE_POSITIONS, "TEAM_OFFENSE"],
    slotEligibility: {
      QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], FLEX: ["RB", "WR", "TE"],
      SUPERFLEX: COLLEGE_POSITIONS, TEAM_OFFENSE: ["TEAM_OFFENSE"], BN: [...COLLEGE_POSITIONS, "TEAM_OFFENSE"],
      IR: [...COLLEGE_POSITIONS],
    },
    // Player and Team Offense stats use disjoint keys, so one weight map scores both.
    defaultSlots: COLLEGE_DEFAULT_SLOTS, defaultPoints: { ...COLLEGE_POINTS, ...COLLEGE_TEAM_POINTS },
    defaultCategories: [], categories: [],
    statLabels: { pass_yd: "PYD", pass_td: "PTD", pass_int: "INT", rush_yd: "RYD", rush_td: "RTD", rec: "REC", rec_yd: "RECYD", rec_td: "RECTD", fum_lost: "FUM", conversion: "2PT", team_pass_yd: "PYD", team_rush_yd: "RYD", offensive_td: "TD", field_goal: "FG", win: "W", turnover: "TO" },
  },
  nhl: NHL,
};

export const FANTASY_SPORT_ORDER: FantasySport[] = ["nfl", "nba", "nhl", "mlb", "ncaaf"];

/**
 * Sports that run on the shared lineup engine (text player IDs, per-game kickoff locks, weekly matchups).
 * College football rides it too: one game a week per school makes per-game locks equal kickoff locks.
 */
export type DailySport = "nba" | "nhl" | "mlb" | "ncaaf";
export const DAILY_SPORTS: DailySport[] = ["nba", "nhl", "mlb", "ncaaf"];
export function isDailySport(v: unknown): v is DailySport {
  return v === "nba" || v === "nhl" || v === "mlb" || v === "ncaaf";
}

/** Short noun used in copy ("basketball league", "hockey league"). */
export function sportNoun(sport: string | null | undefined) {
  return sport === "nba" ? "basketball" : sport === "nhl" ? "hockey" : sport === "mlb" ? "baseball" : sport === "ncaaf" ? "college football" : "football";
}

/** Slots that never count toward the score. */
export function isReserveSlot(slot: string) {
  return slot === "BN" || slot === "IR";
}

export function isFantasySport(v: unknown): v is FantasySport {
  return typeof v === "string" && v in FANTASY_SPORTS;
}

export function canFill(sport: FantasySport, slot: string, positions: string[]) {
  const allowed = FANTASY_SPORTS[sport].slotEligibility[slot] ?? [];
  return positions.some((p) => allowed.includes(p));
}

export type StatLine = Record<string, number>;

export function sumStats(lines: StatLine[]): StatLine {
  const out: StatLine = {};
  for (const l of lines) for (const [k, v] of Object.entries(l)) out[k] = (out[k] ?? 0) + (Number(v) || 0);
  return out;
}

export function fantasyPoints(line: StatLine, weights: Record<string, number>) {
  let total = 0;
  for (const [k, w] of Object.entries(weights)) total += (line[k] ?? 0) * w;
  return Math.round(total * 100) / 100;
}

const STAT_LABELS: Record<string, string> = {
  pts: "Points", reb: "Rebounds", ast: "Assists", stl: "Steals", blk: "Blocks", tpm: "3-pointers", to: "Turnovers",
  fgm: "FG made", fga: "FG attempts", ftm: "FT made", fta: "FT attempts", oreb: "Off. rebounds", dreb: "Def. rebounds",
  g: "Goals", a: "Assists", pm: "Plus/minus", sog: "Shots on goal", hit: "Hits", w: "Wins", l: "Losses", sv: "Saves", ga: "Goals against", so: "Shutouts", ppp: "Power-play points", shp: "Shorthanded points", gwg: "Game-winning goals", fow: "Faceoffs won", sa: "Shots against", pim: "Penalty minutes",
  r: "Runs", h: "Hits", hr: "Home runs", rbi: "RBI", sb: "Stolen bases", bb: "Walks", k: "Strikeouts", "1b": "Singles", "2b": "Doubles", "3b": "Triples", ip: "Innings pitched", er: "Earned runs", qs: "Quality starts", hld: "Holds", cs: "Caught stealing", hbp: "Hit by pitch",
  pass_yd: "Passing yards", pass_td: "Passing TD", pass_int: "Interceptions", rush_yd: "Rushing yards", rush_td: "Rushing TD", rec: "Receptions", rec_yd: "Receiving yards", rec_td: "Receiving TD", fum_lost: "Fumbles lost", conversion: "2-pt conversions",
  team_rush_yd: "Team rushing yards", team_rec_yd: "Team receiving yards", team_pass_yd: "Team passing yards", offensive_td: "Offensive TD", field_goal: "Field goals", win: "Win", turnover: "Turnovers",
};

/** fantasyPoints, itemised: each weighted stat with the points it earned. */
export function weightBreakdown(line: StatLine, weights: Record<string, number>) {
  const out: Array<{ label: string; value: string; points: number }> = [];
  for (const [k, w] of Object.entries(weights)) {
    const v = line[k] ?? 0;
    if (!v || !w) continue;
    out.push({ label: STAT_LABELS[k] ?? k.toUpperCase(), value: String(Math.round(v * 10) / 10), points: Math.round(v * w * 100) / 100 });
  }
  return out;
}

/** Adds the stat keys a category is built from. */
export function sumOf(totals: StatLine, keys: StatSum): number {
  if (typeof keys === "string") return totals[keys] ?? 0;
  if (Array.isArray(keys)) return keys.reduce((n, k) => n + (totals[k] ?? 0), 0);
  return Object.entries(keys).reduce((n, [k, w]) => n + (totals[k] ?? 0) * w, 0);
}

export function categoryValue(def: CategoryDef, totals: StatLine): number | null {
  if (def.ratio) {
    const att = sumOf(totals, def.ratio.att);
    return att > 0 ? (sumOf(totals, def.ratio.made) / att) * (def.ratio.scale ?? 1) : null;
  }
  if (def.sum) return sumOf(totals, def.sum);
  return totals[def.key] ?? 0;
}

/** A category value as shown: ratios to 3 places (.287), ERA-style to 2, counts whole. */
export function formatCategory(def: Pick<CategoryDef, "ratio" | "digits">, v: number | null): string {
  if (v == null) return "—";
  if (!def.ratio) return Number.isInteger(v) ? String(v) : v.toFixed(1);
  const digits = def.digits ?? 3;
  const out = v.toFixed(digits);
  // Batting-average style drops the leading zero (.287), like every box score.
  return digits === 3 && v < 1 ? out.replace(/^0/, "") : out;
}

export interface CategoryResult {
  key: string;
  label: string;
  a: number | null;
  b: number | null;
  winner: "a" | "b" | "tie";
}

/** Head-to-head category scoreboard from each side's weekly totals. */
export function compareCategories(sport: FantasySport, keys: string[], a: StatLine, b: StatLine) {
  const defs = FANTASY_SPORTS[sport].categories.filter((c) => keys.includes(c.key));
  const results: CategoryResult[] = defs.map((d) => {
    const av = categoryValue(d, a);
    const bv = categoryValue(d, b);
    let winner: CategoryResult["winner"] = "tie";
    if (av !== null && bv !== null && av !== bv) winner = (av > bv) !== !!d.lowerWins ? "a" : "b";
    else if (av !== null && bv === null) winner = "a";
    else if (bv !== null && av === null) winner = "b";
    return { key: d.key, label: d.label, a: av, b: bv, winner };
  });
  const wins = results.filter((r) => r.winner === "a").length;
  const losses = results.filter((r) => r.winner === "b").length;
  return { results, wins, losses, ties: results.length - wins - losses };
}

/** Position filter chips for player lists ("ALL" first). Football keeps its own list. */
export function positionFilters(sport: string | null | undefined): string[] {
  if (sport === "ncaaf") return ["ALL", ...COLLEGE_POSITIONS, "TEAM_OFFENSE"];
  if (sport === "nba") return ["ALL", "PG", "SG", "SF", "PF", "C"];
  if (sport === "nhl") return ["ALL", "C", "LW", "RW", "D", "G"];
  if (sport === "mlb") return ["ALL", "C", "1B", "2B", "3B", "SS", "OF", "SP", "RP"];
  return ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"];
}

/** What a game start is called, for lock copy. */
export function startWord(sport: string | null | undefined) {
  return sport === "nba" ? "tip-off" : sport === "nhl" ? "puck drop" : sport === "mlb" ? "first pitch" : "kickoff";
}

/** Pro league short name shown on player boards. */
export function leagueAbbr(sport: string | null | undefined) {
  return sport === "ncaaf" ? "CFB" : sport === "nba" ? "NBA" : sport === "nhl" ? "NHL" : sport === "mlb" ? "MLB" : "NFL";
}

export interface RotoRow {
  teamId: string;
  /** Sum of category points (more is better). */
  points: number;
  cats: Record<string, { value: number | null; points: number; rank: number }>;
}

/**
 * Rotisserie table: in each category the best season total earns N points
 * (N = teams), the worst 1; tied teams split the points they cover. A team
 * with no value in a ratio category (no innings, no at-bats) ranks last there.
 * Lower-is-better categories (ERA, WHIP, turnovers) rank ascending.
 */
export function rotoTable(sport: FantasySport, keys: string[], totals: Map<string, StatLine>): RotoRow[] {
  const defs = FANTASY_SPORTS[sport].categories.filter((c) => keys.includes(c.key));
  const ids = [...totals.keys()];
  const n = ids.length;
  const rows = new Map<string, RotoRow>(ids.map((id) => [id, { teamId: id, points: 0, cats: {} }]));
  for (const def of defs) {
    const vals = ids.map((id) => ({ id, v: categoryValue(def, totals.get(id) ?? {}) }));
    // Best first; teams without a value go last.
    const better = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : def.lowerWins ? a - b : b - a);
    vals.sort((a, b) => better(a.v, b.v));
    let i = 0;
    while (i < vals.length) {
      let j = i;
      while (j + 1 < vals.length && better(vals[i]!.v, vals[j + 1]!.v) === 0) j += 1;
      // Positions i..j share points (n - i) .. (n - j), averaged.
      let sum = 0;
      for (let k = i; k <= j; k += 1) sum += n - k;
      const pts = vals[i]!.v === null ? 0 : sum / (j - i + 1);
      for (let k = i; k <= j; k += 1) {
        const row = rows.get(vals[k]!.id)!;
        row.cats[def.key] = { value: vals[k]!.v, points: Math.round(pts * 10) / 10, rank: i + 1 };
        row.points += pts;
      }
      i = j + 1;
    }
  }
  return [...rows.values()].map((r) => ({ ...r, points: Math.round(r.points * 10) / 10 })).sort((a, b) => b.points - a.points);
}
