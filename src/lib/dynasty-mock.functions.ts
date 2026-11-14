import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import type { SlotDef } from "./league-settings";
import type { DynastyMockPlayer } from "./dynasty-mock";

export interface DynastyMockLeague {
  id: string;
  name: string;
  format: string;
  teamCount: number;
  slots: SlotDef[];
  rounds: number;
  minRounds: number;
  secondsPerPick: number;
  /** League teams in draft-slot order (names only), and which one is yours. */
  teams: { id: string; name: string }[];
  myTeamId: string | null;
}

export interface DynastyMockBoard {
  players: DynastyMockPlayer[];
  superflex: boolean;
  /** When the dynasty trade-market values were last pulled (ISO). */
  valuesUpdatedAt: string | null;
  builtAt: string;
  league: DynastyMockLeague | null;
}

/**
 * Board for a dynasty startup mock: the live football dynasty rankings. With a
 * football league you belong to, the board uses that league's scoring, lineup
 * and size (same numbers as its rankings page and draft room). Market values are
 * refreshed first if the nightly pull is more than a day old.
 */
export const getDynastyMockBoard = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId?: string | null; superflex?: boolean }) => ({
    leagueId: d?.leagueId ? String(d.leagueId).slice(0, 40) : null,
    superflex: !!d?.superflex,
  }))
  .handler(async ({ data }): Promise<DynastyMockBoard> => {
    const { currentUserId, db } = await import("./session.server");
    const userId = await currentUserId();
    const conn = await db();
    const { freshDynastyValues, nflDynastyBoard } = await import("./dynasty-rank.server");
    const valuesUpdatedAt = await freshDynastyValues().catch(() => null);

    let league: DynastyMockLeague | null = null;
    let settings: Awaited<ReturnType<typeof import("./engine.server").getLeagueSettings>> | null = null;
    if (data.leagueId) {
      const [{ data: member }, { data: lg }] = await Promise.all([
        conn.from("league_members").select("league_id").eq("league_id", data.leagueId).eq("user_id", userId).maybeSingle(),
        conn.from("leagues").select("id, name, sport, league_format").eq("id", data.leagueId).maybeSingle(),
      ]);
      if (member && lg && (lg.sport ?? "nfl") === "nfl") {
        const { getLeagueSettings } = await import("./engine.server");
        const { minDraftRounds } = await import("./league-settings");
        settings = await getLeagueSettings(data.leagueId).catch(() => null);
        if (settings) {
          const { data: teams } = await conn.from("teams_v2").select("id, name, draft_slot, owner_user_id").eq("league_id", data.leagueId).order("draft_slot");
          const list = (teams ?? []) as { id: string; name: string | null; draft_slot: number | null; owner_user_id: string | null }[];
          league = {
            id: lg.id,
            name: lg.name ?? "Your league",
            format: lg.league_format ?? "redraft",
            teamCount: settings.teamCount,
            slots: settings.slots,
            rounds: Math.max(minDraftRounds(settings.slots), settings.draft.rounds),
            minRounds: minDraftRounds(settings.slots),
            secondsPerPick: settings.draft.seconds_per_pick,
            teams: list.map((t, i) => ({ id: t.id, name: t.name?.trim() || `Team ${i + 1}` })),
            myTeamId: list.find((t) => t.owner_user_id === userId)?.id ?? null,
          };
        }
      }
    }
    const superflex = settings
      ? settings.slots.some((s) => (s.slot === "SUPERFLEX" && s.count > 0) || (s.slot === "QB" && s.count > 1))
      : data.superflex;
    const rows = await nflDynastyBoard(settings ? { superflex, settings } : { superflex });
    const players: DynastyMockPlayer[] = rows.slice(0, 600).map((r) => ({
      id: r.id,
      name: r.name,
      position: r.position,
      team: r.team,
      age: r.age,
      headshot: r.headshot,
      rank: r.dynastyRank,
      score: r.score,
      rookie: r.rookie,
    }));
    return { players, superflex, valuesUpdatedAt, builtAt: new Date().toISOString(), league };
  });

export const dynastyMockBoardQuery = (leagueId: string | null, superflex: boolean) =>
  queryOptions({
    queryKey: ["dynasty-mock", leagueId ?? "", leagueId ? "league" : superflex ? "sf" : "1qb"],
    queryFn: () => getDynastyMockBoard({ data: { leagueId, superflex } }),
    staleTime: 10 * 60_000,
  });
