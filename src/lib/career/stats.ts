/** Career — what the stat keys are called, which ones belong to each position, and how they read. Keys: docs/career/CONTRACT.md. */
import type { CareerPos, CareerSport } from "./contract";

export const STAT_NAME: Record<string, string> = {
  snaps: "Snaps", cmp: "Completions", att: "Attempts", pyd: "Passing yards", ptd: "Passing TDs", int: "Interceptions", sck: "Times sacked", car: "Carries", ryd: "Rushing yards", rtd: "Rushing TDs", fum: "Fumbles",
  tgt: "Targets", rec: "Catches", recyd: "Receiving yards", rectd: "Receiving TDs", drop: "Drops", tkl: "Tackles", tfl: "Tackles for loss", sack: "Sacks", prs: "Pressures", pd: "Passes defended", dint: "Interceptions", ff: "Forced fumbles", dtd: "Defensive TDs", allow: "Catches allowed",
  min: "Minutes", pts: "Points", reb: "Rebounds", orb: "Offensive boards", ast: "Assists", stl: "Steals", blk: "Blocks", tov: "Turnovers", fgm: "Shots made", fga: "Shots", tpm: "Threes", tpa: "Threes tried", ftm: "Free throws", fta: "Free throws tried", pf: "Fouls", pm: "Plus-minus",
};
/** The name when it is one: "Carries" → "Carry", "Tackles for loss" → "Tackle for loss", "Passes defended" → "Pass defended". */
export const oneStat = (name: string): string =>
  name.replace(/(\S+)( (?:for loss|allowed|defended|sacked|tried|made))?$/, (_, w: string, rest = "") => (/ies$/.test(w) ? w.replace(/ies$/, "y") : /(ch|ss)es$/.test(w) ? w.slice(0, -2) : /[^su]s$/.test(w) ? w.slice(0, -1) : w) + rest);
export const STAT_SHORT: Record<string, string> = {
  cmp: "CMP", att: "ATT", pyd: "YDS", ptd: "TD", int: "INT", car: "CAR", ryd: "RUSH", rtd: "TD", tgt: "TGT", rec: "REC", recyd: "YDS", rectd: "TD", tkl: "TKL", tfl: "TFL", sack: "SCK", prs: "PRS", pd: "PD", dint: "INT", ff: "FF",
  min: "MIN", pts: "PTS", reb: "REB", ast: "AST", stl: "STL", blk: "BLK", tov: "TO", tpm: "3PT",
};
const FOOTBALL: Partial<Record<CareerPos, string[]>> = {
  QB: ["pyd", "ptd", "int", "ryd"], RB: ["ryd", "rtd", "car", "recyd"], WR: ["rec", "recyd", "rectd", "tgt"], TE: ["rec", "recyd", "rectd", "tgt"],
  EDGE: ["sack", "tfl", "prs", "tkl"], LB: ["tkl", "tfl", "sack", "pd"], CB: ["dint", "pd", "tkl", "allow"], S: ["tkl", "dint", "pd", "ff"],
};
/** The four that matter most at his position, for cards and tables. */
export const mainStats = (sport: CareerSport, pos: CareerPos): string[] => (sport === "nba" ? ["pts", "reb", "ast", pos === "C" || pos === "PF" ? "blk" : "stl"] : (FOOTBALL[pos] ?? ["tkl"]));

/** Basketball reads per game, football as totals. */
export function readStat(sport: CareerSport, k: string, total: number, gp: number): string {
  if (sport === "nba") return gp ? (total / gp).toFixed(1) : "0.0";
  return Math.round(total).toLocaleString("en-US");
}
/** A game's line worth reading, biggest things first: skips zeros except the ones that matter at his spot. */
export function gameLine(sport: CareerSport, pos: CareerPos, s: Record<string, number>): { k: string; name: string; v: string }[] {
  const main = mainStats(sport, pos);
  const out: { k: string; name: string; v: string }[] = [];
  const pair = (a: string, b: string, name: string) => s[b] !== undefined && out.push({ k: a, name, v: `${s[a] ?? 0}/${s[b]}` });
  for (const k of main) if (s[k] !== undefined) out.push({ k, name: STAT_NAME[k] ?? k, v: String(Math.round(s[k]!)) });
  if (sport === "nba") {
    pair("fgm", "fga", "Shooting");
    pair("tpm", "tpa", "From three");
    pair("ftm", "fta", "Free throws");
  } else if (pos === "QB") pair("cmp", "att", "Completions");
  const skip = new Set([...main, "fgm", "fga", "tpm", "tpa", "ftm", "fta", "snaps", ...(pos === "QB" ? ["cmp", "att"] : [])]);
  for (const [k, v] of Object.entries(s)) if (!skip.has(k) && v && STAT_NAME[k]) out.push({ k, name: STAT_NAME[k]!, v: String(Math.round(v)) });
  return out.slice(0, 10);
}
export const POS_LONG: Record<CareerPos, string> = { QB: "Quarterback", RB: "Running back", WR: "Receiver", TE: "Tight end", EDGE: "Edge rusher", LB: "Linebacker", CB: "Cornerback", S: "Safety", PG: "Point guard", SG: "Shooting guard", SF: "Small forward", PF: "Power forward", C: "Center" };
export const feet = (inches: number) => `${Math.floor(inches / 12)}'${Math.round(inches % 12)}"`;
export const followers = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n));
