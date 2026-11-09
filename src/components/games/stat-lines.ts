import { player, row, rowStat, teamOf, teamSeason, type PackIndex } from "@/lib/games/pack";
import { nflGroup } from "@/lib/games/strength";
import { SPORT_GAMES, seasonLabel } from "@/lib/games/sports";
import { isPitcherRow } from "@/lib/games/strength-baseball";

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** One-line season stat summary for a player-team-season row. */
export function statLine(index: PackIndex, rowIdx: number): string {
  const r = row(index, rowIdx);
  const gp = Math.max(1, rowStat(r, "gp"));
  const family = SPORT_GAMES[index.pack.sport].family;
  const n0 = (c: string) => Math.round(rowStat(r, c)).toLocaleString("en-US");
  if (family === "hockey") {
    if (player(index, r.p).p === "G") {
      const sa = rowStat(r, "sa");
      const sv = sa > 0 ? (rowStat(r, "sv") / sa).toFixed(3).replace(/^0/, "") : "—";
      const gaa = rowStat(r, "gtoi") > 0 ? ((rowStat(r, "ga") * 60) / rowStat(r, "gtoi")).toFixed(2) : "—";
      return `${n0("gw")} W · ${sv} SV% · ${gaa} GAA · ${n0("gs")} GS`;
    }
    const pm = rowStat(r, "pm");
    return `${n0("g")} G · ${n0("a")} A · ${n0("pts")} PTS · ${pm > 0 ? "+" : ""}${pm} · ${rowStat(r, "gp")} GP`;
  }
  if (family === "baseball") {
    if (isPitcherRow(r)) {
      const ip = rowStat(r, "ipo") / 3;
      const era = ip > 0 ? ((rowStat(r, "per") * 9) / ip).toFixed(2) : "—";
      const sv = rowStat(r, "sv");
      return `${n0("w")}-${n0("l")} · ${era} ERA · ${n0("pso")} K · ${Math.round(ip)} IP${sv >= 5 ? ` · ${sv} SV` : ""}`;
    }
    const ab = rowStat(r, "ab");
    const avg = ab > 0 ? (rowStat(r, "h") / ab).toFixed(3).replace(/^0/, "") : "—";
    return `${avg} · ${n0("hr")} HR · ${n0("rbi")} RBI · ${n0("sb")} SB`;
  }
  if (family === "hoops") {
    return `${f1(rowStat(r, "pts") / gp)} PTS · ${f1((rowStat(r, "orb") + rowStat(r, "drb")) / gp)} REB · ${f1(rowStat(r, "ast") / gp)} AST · ${rowStat(r, "gp")} G`;
  }
  const g = nflGroup(player(index, r.p).p);
  const n = (c: string) => Math.round(rowStat(r, c)).toLocaleString("en-US");
  if (g === "QB") return `${n("pyd")} YDS · ${n("ptd")} TD · ${n("int")} INT · ${n("ryd")} RUSH`;
  if (g === "RB") return `${n("ryd")} RUSH · ${n("rtd")} TD · ${n("rec")} REC · ${n("wyd")} YDS`;
  if (g === "WR" || g === "TE") return `${n("rec")} REC · ${n("wyd")} YDS · ${n("wtd")} TD · ${rowStat(r, "gp")} G`;
  if (g === "EDGE") return `${f1(rowStat(r, "sacks"))} SACKS · ${n("tfl")} TFL · ${n("qbh")} QB HITS`;
  if (g === "DB") return `${n("dint")} INT · ${n("pd")} PD · ${n("tk")} TKL`;
  if (g === "DEF") {
    const t = teamSeason(index, r.ts);
    const d = rowStat(r, "dunit") / gp;
    return `${f1(t.pa / Math.max(1, t.g))} PTS ALLOWED/G · ${d >= 0 ? "+" : ""}${f1(d)} vs avg schedule`;
  }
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
