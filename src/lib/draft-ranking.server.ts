import { getLeagueSettings } from "./engine.server";
import { loadPlayerValues } from "./player-value.server";
import { rankDraftPool } from "./draft-ranking";
import { isSuperflexSlots } from "./league-settings";
import { durableLab } from "./lab-cache.server";
import type { DynastyRankRow } from "./dynasty-rank";

export interface RankedDraftPlayer {
  id: string; name: string; position: string; nflTeam: string; injury: string;
  headshot: string | null; rank: number; age: number | null;
  dynastyValue: number | null; ageMult: number | null;
  outlook: number; basis: "dynasty" | "redraft";
}

/** Durable, league-scoped full board shared by manual picks, autopick and mocks. */
export async function rankedNflDraftPool(leagueId: string): Promise<RankedDraftPlayer[]> {
  const settings = await getLeagueSettings(leagueId);
  const { currentWeek } = await import("./lineup.server");
  const state = await currentWeek();
  // Keyed on what changes rankings only (not the draft time/clock), and kept fresh for
  // 30 min / served stale up to a day while it rebuilds: building it is heavy (every
  // player's values + dynasty board) and a live draft must never wait on it.
  const { draft: _draft, ...rankingSettings } = settings;
  void _draft;
  const key = `draft-board-v5:${leagueId}:${state.season}:${state.week}:${JSON.stringify(rankingSettings)}`;
  return durableLab(key, 30 * 60_000, 24 * 3600_000, async () => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const players = [];
    for (let page = 0; page < 5; page++) {
      const { data, error } = await db.from("nfl_players")
        .select("id, full_name, position, nfl_team, injury_status, headshot_url, ppr_rank, age")
        .eq("is_fantasy", true).eq("is_active", true).order("id").range(page * 1000, page * 1000 + 999);
      if (error) throw new Error("Could not load draft players.");
      players.push(...(data ?? []));
      if ((data?.length ?? 0) < 1000) break;
    }
    const throughWeek = Math.max(settings.schedule.regular_season_weeks, ...settings.schedule.playoff_weeks);
    const values = await loadPlayerValues(settings, { throughWeek });
    let dynasty = new Map<string, DynastyRankRow>();
    if (settings.format === "dynasty") {
      const { nflDynastyBoard } = await import("./dynasty-rank.server");
      const superflex = isSuperflexSlots(settings.slots);
      dynasty = new Map((await nflDynastyBoard({ superflex, settings, values })).map((p) => [p.id, p]));
    }
    const mapped: RankedDraftPlayer[] = players.map((p) => {
      const d = dynasty.get(p.id);
      return {
        id: p.id, name: p.full_name, position: p.position ?? "", nflTeam: p.nfl_team ?? "",
        injury: p.injury_status ?? "", headshot: p.headshot_url, rank: p.ppr_rank ?? 9999, age: p.age,
        dynastyValue: d?.score ?? null, ageMult: d?.ageMult ?? null,
        outlook: Math.round((values.ros.get(p.id) ?? 0) / values.context.weeksLeft * 10) / 10,
        basis: settings.format === "dynasty" ? "dynasty" : "redraft",
      };
    });
    return rankDraftPool(mapped, values.ros, values.pool, settings,
      settings.format === "dynasty" ? new Map([...dynasty].map(([id, p]) => [id, p.dynastyRank])) : undefined);
  });
}