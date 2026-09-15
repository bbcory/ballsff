import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Public Live Scores Hub endpoints. Reads are public (signed out works);
 * follows are scoped to the signed-in user.
 */

export const getLiveWeek = createServerFn({ method: "GET" }).handler(async () => {
  const { currentWeek } = await import("@/lib/lineup.server");
  const state = await currentWeek();
  return { season: state.season, week: state.week };
});

export const getLiveGames = createServerFn({ method: "GET" })
  .inputValidator((input: { season?: number; week?: number } | undefined) => input ?? {})
  .handler(async ({ data }) => {
    const { currentWeek } = await import("@/lib/lineup.server");
    const { listWeekGames } = await import("@/lib/live-scores.server");
    const { syncGames, anyGameLive } = await import("@/lib/nfl-live.server");
    const state = await currentWeek();
    const season = data.season ?? state.season;
    const week = Math.min(18, Math.max(1, data.week ?? state.week));

    // Keep the board honest without waiting on the feed when it is fresh.
    await syncGames(season, week, 12_000).catch(() => null);
    const games = await listWeekGames(season, week);
    const live = await anyGameLive(season, week).catch(() => false);
    return { season, week, currentWeek: state.week, live, games };
  });

export const getLiveGame = createServerFn({ method: "GET" })
  .inputValidator((input: { gameId: string }) => ({ gameId: String(input.gameId).slice(0, 40) }))
  .handler(async ({ data }) => {
    const { getGame, listPlays, syncGamePlays } = await import("@/lib/live-scores.server");
    const { syncGames } = await import("@/lib/nfl-live.server");

    let game = await getGame(data.gameId);
    if (game) {
      await syncGames(game.season, game.week, 10_000).catch(() => null);
      if (game.status !== "pre") await syncGamePlays(data.gameId).catch(() => null);
      game = await getGame(data.gameId);
    }
    const plays = game ? await listPlays(data.gameId, 80) : [];
    return { game, plays };
  });

export const getNewerPlays = createServerFn({ method: "GET" })
  .inputValidator((input: { gameId: string; after: number }) => ({
    gameId: String(input.gameId).slice(0, 40),
    after: Number(input.after) || 0,
  }))
  .handler(async ({ data }) => {
    const { listPlays } = await import("@/lib/live-scores.server");
    return { plays: await listPlays(data.gameId, 60, data.after) };
  });

/** Players on any of your teams who are in this game. */
export const getMyPlayersInGame = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { gameId: string }) => ({ gameId: String(input.gameId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { getGame } = await import("@/lib/live-scores.server");
    const game = await getGame(data.gameId);
    if (!game) return { players: [] as Array<{ id: string; name: string; position: string; team: string }> };

    const { supabase, userId } = context;
    const { data: teams } = await supabase.from("teams_v2").select("id").eq("owner_user_id", userId);
    const teamIds = (teams ?? []).map((t) => t.id as string);
    if (teamIds.length === 0) return { players: [] };

    const { data: spots } = await supabase
      .from("roster_spots")
      .select("player_id, nfl_players(id, full_name, position, nfl_team)")
      .in("team_id", teamIds);

    const seen = new Set<string>();
    const players: Array<{ id: string; name: string; position: string; team: string }> = [];
    for (const row of spots ?? []) {
      const p = (row as { nfl_players?: { id: string; full_name: string; position: string; nfl_team: string } }).nfl_players;
      if (!p || seen.has(p.id)) continue;
      if (p.nfl_team !== game.home && p.nfl_team !== game.away) continue;
      seen.add(p.id);
      players.push({ id: p.id, name: p.full_name, position: p.position ?? "", team: p.nfl_team ?? "" });
    }
    return { players };
  });

export const getMyFollows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("game_follows")
      .select("external_game_id, team_code")
      .eq("user_id", context.userId);
    return {
      games: (data ?? []).map((r) => r.external_game_id as string | null).filter(Boolean) as string[],
      teams: (data ?? []).map((r) => r.team_code as string | null).filter(Boolean) as string[],
    };
  });

export const toggleGameFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { gameId: string; follow: boolean }) => ({
    gameId: String(input.gameId).slice(0, 40),
    follow: Boolean(input.follow),
  }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.follow) {
      await supabase
        .from("game_follows")
        .upsert(
          { user_id: userId, sport: "nfl", external_game_id: data.gameId, team_code: null },
          { onConflict: "user_id,sport,external_game_id,team_code" },
        );
    } else {
      await supabase
        .from("game_follows")
        .delete()
        .eq("user_id", userId)
        .eq("external_game_id", data.gameId);
    }
    return { following: data.follow };
  });
