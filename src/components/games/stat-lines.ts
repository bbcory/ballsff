import { player, row, rowStat, teamOf, teamSeason, type PackIndex } from "@/lib/games/pack";
import { nflGroup } from "@/lib/games/strength";
import { seasonLabel } from "@/lib/games/sports";

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** One-line season stat summary for a player-team-season row. */
export function statLine(index: PackIndex, rowIdx: number): string {
  const r = row(index, rowIdx);
  const gp = Math.max(1, rowStat(r, "gp"));
  if (index.pack.sport !== "nfl") {
    return `${f1(rowStat(r, "pts") / gp)} PTS · ${f1((rowStat(r, "orb") + rowStat(r, "drb")) / gp)} REB · ${f1(rowStat(r, "ast") / gp)} AST · ${rowStat(r, "gp")} G`;
  }
  const g = nflGroup(player(index, r.p).p);
  const n = (c: string) => Math.round(rowStat(r, c)).toLocaleString("en-US");
  if (g === "QB") return `${n("pyd")} YDS · ${n("ptd")} TD · ${n("int")} INT · ${n("ryd")} RUSH`;
  if (g === "RB") return `${n("ryd")} RUSH · ${n("rtd")} TD · ${n("rec")} REC · ${n("wyd")} YDS`;
  if (g === "WR" || g === "TE") return `${n("rec")} REC · ${n("wyd")} YDS · ${n("wtd")} TD · ${rowStat(r, "gp")} G`;
  if (g === "EDGE") return `${f1(rowStat(r, "sacks"))} SACKS · ${n("tfl")} TFL · ${n("qbh")} QB HITS`;
  if (g === "DB") return `${n("dint")} INT · ${n("pd")} PD · ${n("tk")} TKL`;
  return `${rowStat(r, "gp")} G`;
}

/** "2016-17 Golden State Warriors" for a team-season. */
export function teamSeasonName(index: PackIndex, tsIdx: number): string {
  const t = teamSeason(index, tsIdx);
  return `${seasonLabel(index.pack.sport, t.s)} ${t.n}`;
}

export function teamColor(index: PackIndex, tsIdx: number): string {
  return teamOf(index, tsIdx).c;
}

export function rowTeamColor(index: PackIndex, rowIdx: number): string {
  return teamOf(index, row(index, rowIdx).ts).c;
}

export function rowLabel(index: PackIndex, rowIdx: number): string {
  const r = row(index, rowIdx);
  const t = teamSeason(index, r.ts);
  return `${seasonLabel(index.pack.sport, t.s)} ${t.a}`;
}
