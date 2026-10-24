/** Client-safe shapes for the compact PFF season blob (see pff.server.ts). */
export interface PffWeek {
  routes?: number; routeRate?: number; yprr?: number; tprr?: number; tgt?: number;
  slot?: number; wide?: number; inline?: number; grRoute?: number; grOff?: number;
  adotP?: number; cRate?: number; mtfRec?: number; yacR?: number;
  mtfRush?: number; elusive?: number; ycoAtt?: number; breakaway?: number; grRun?: number; zone?: number; att?: number;
  grPass?: number; btt?: number; twp?: number; ttt?: number; acc?: number; p2s?: number; dropbacks?: number;
  pressPct?: number; blitzPct?: number; grPress?: number; scrambles?: number;
}
/** Snap-weighted unit grade sums for one team-week: xG / xS = grade. */
export type PffTeamWeek = Partial<Record<"pbG" | "pbS" | "rbG" | "rbS" | "prG" | "prS" | "rdG" | "rdS" | "cvG" | "cvS" | "db" | "prAllowed" | "sackAllowed" | "prGen" | "prWins" | "prOpp", number>>;
export interface PffSeason {
  /** Keyed by ESPN athlete id. `our` = nfl_players id when linked. */
  players: Record<string, { our?: string | undefined; pos: string; team: string; w: Record<string, PffWeek> }>;
  teams: Record<string, Record<string, PffTeamWeek>>;
}

export type UnitKey = "pb" | "rb" | "pr" | "rd" | "cv";

/** Season-to-date unit grades through `throughWeek` (inclusive), weeks after are never seen. */
export function unitGrades(season: PffSeason | null | undefined, throughWeek: number) {
  const out: Record<string, Partial<Record<UnitKey, number>> & { games: number; db: number }> = {};
  for (const [t, weeks] of Object.entries(season?.teams ?? {})) {
    const acc: Record<string, number> = {};
    let games = 0;
    for (const [w, s] of Object.entries(weeks)) {
      if (Number(w) > throughWeek) continue;
      games++;
      for (const [k, v] of Object.entries(s)) acc[k] = (acc[k] ?? 0) + (v ?? 0);
    }
    const g: Partial<Record<UnitKey, number>> & { games: number; db: number } = { games, db: acc["db"] ?? 0 };
    for (const u of ["pb", "rb", "pr", "rd", "cv"] as UnitKey[]) if (acc[`${u}S`]) g[u] = acc[`${u}G`]! / acc[`${u}S`]!;
    out[t] = g;
  }
  return out;
}
