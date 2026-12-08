/**
 * Rookie Board for one dynasty league: reads the class, the league's rules and the manager's
 * roster, and hands them to rookie-fit.ts. Every read here is already cached by its owner
 * (prospect board, weekly mock edition, pro rosters), so this adds no heavy work of its own.
 */
import type { Incumbent } from "./pro-draft";
import type { FitProspect, FitRow, LeagueRules, RoomRead, FitPos } from "./rookie-fit";

export interface RookieFitRow extends FitRow { espnId: string | null; letter: string | null; trend: number | null; headshot: string | null; mockTeam: string | null; mockPick: number | null; size: string; age: string; classYear: string; note: string | null; boardRank: number | null; stat: { labels: string[]; values: string[] } | null }
export interface RookieFit {
  leagueId: string; leagueName: string; year: number; rules: LeagueRules;
  /** False when the manager has no team here: the "My team" view then equals the league view. */
  hasTeam: boolean;
  rooms: Record<FitPos, RoomRead> | null;
  rows: RookieFitRow[];
}

export async function rookieFit(leagueId: string, userId: string): Promise<RookieFit> {
  const [{ draftLeagueContext, teamRosters }, { getLeagueSettings }, { prospectBoard }, { getMockEdition }, { fitBoard, rulesFromSettings }] = await Promise.all([
    import("./pro-draft.server"), import("./engine.server"), import("./prospects.server"), import("./scouting.server"), import("./rookie-fit"),
  ]);
  const [ctx, settings, board, edition, rosters] = await Promise.all([
    draftLeagueContext(leagueId, userId),
    getLeagueSettings(leagueId),
    prospectBoard("nfl"),
    getMockEdition("nfl").catch(() => null),
    teamRosters("nfl").catch(() => new Map<string, Incumbent[]>()),
  ]);
  const rules = rulesFromSettings({ slots: settings.slots, rec: Number(settings.scoring.rec), teBonus: Number(settings.scoring.rec_te_bonus ?? 0), teams: ctx.teams.length || settings.teamCount });
  // Landing grades come from the weekly mock, when it is for this class. Matched by the draft feed's id.
  const landing = new Map((edition && edition.year === board.year ? edition.rookies : []).map((r) => [r.id, r.grade] as const));
  const prospects: FitProspect[] = board.rows.map((r) => ({
    id: r.id, name: r.name, pos: r.pos, school: r.school, boardRank: r.rank, mockPick: r.mockPick,
    landing: (r.espnId ? landing.get(r.espnId) : null) ?? null, gradeRank: r.grade?.rank ?? null,
  }));
  const mine = ctx.myTeamId ? new Set(Object.entries(ctx.owners).filter(([, team]) => team === ctx.myTeamId).map(([id]) => id)) : null;
  const roster = mine ? [...rosters.values()].flat().filter((p) => mine.has(p.id)) : null;
  const { rows, rooms } = fitBoard(prospects, rules, roster);
  const byId = new Map(board.rows.map((r) => [r.id, r] as const));
  return {
    leagueId, leagueName: ctx.leagueName, year: board.year, rules, hasTeam: Boolean(roster), rooms,
    // The rookie draft never reaches past a few rounds; 100 players covers every league size.
    rows: rows.filter((r) => Math.min(r.rank.league, r.rank.mine, r.rank.overall) <= 100).map((r) => {
      const b = byId.get(r.id);
      return { ...r, espnId: b?.espnId ?? null, letter: b?.grade?.letter ?? null, trend: b?.trend ?? null, headshot: b?.headshot ?? null, mockTeam: b?.mockTeam ?? null, mockPick: b?.mockPick ?? null, size: b?.size ?? "", age: b?.age ?? "", classYear: b?.classYear ?? "", note: b?.tag ?? null, boardRank: b?.rank ?? null, stat: b?.stat ? { labels: b.stat.labels.slice(0, 4), values: b.stat.values.slice(0, 4) } : null };
    }),
  };
}
