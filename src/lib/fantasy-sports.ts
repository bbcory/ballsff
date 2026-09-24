/** Client-safe fantasy sport registry. Football keeps its existing engine; other sports read from here. */

export type FantasySport = "nfl" | "nba" | "mlb" | "ncaaf" | "nhl";
export type ScoringFormat = "points" | "categories";

export interface CategoryDef {
  key: string;
  label: string;
  /** Lower wins (turnovers). */
  lowerWins?: boolean;
  /** Ratio categories are computed from totals, never averaged. */
  ratio?: { made: string; att: string };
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

const soon = (key: FantasySport, label: string): FantasySportDef => ({
  key,
  label,
  available: false,
  dailyLineups: key === "mlb" || key === "nhl",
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
  mlb: soon("mlb", "Baseball"),
  ncaaf: soon("ncaaf", "College FB"),
  nhl: soon("nhl", "Hockey"),
};

export const FANTASY_SPORT_ORDER: FantasySport[] = ["nfl", "nba", "mlb", "ncaaf", "nhl"];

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

export function categoryValue(def: CategoryDef, totals: StatLine): number | null {
  if (def.ratio) {
    const att = totals[def.ratio.att] ?? 0;
    return att > 0 ? (totals[def.ratio.made] ?? 0) / att : null;
  }
  return totals[def.key] ?? 0;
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
