import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * My Day: today's games for your favorite teams and the games you follow,
 * plus the races, tournaments and Grands Prix you've turned alerts on for.
 * Fantasy matchups, BB Level and challenges come from their own queries.
 */
export const getMyDay = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { easternDayKey, isSportKey, isEventSport } = await import("@/lib/sports-config");
    const { toGame } = await import("@/lib/sports-scores.server");
    const { myDayGames } = await import("@/lib/my-day");
    const db = supabaseAdmin as any;
    const today = easternDayKey();
    const days = [easternDayKey(new Date(), -1), today, easternDayKey(new Date(), 1)];

    const [{ data: prefs }, { data: follows }, { data: alertRows }] = await Promise.all([
      context.supabase.from("user_sport_prefs").select("favorite_teams").eq("user_id", context.userId).maybeSingle(),
      context.supabase.from("game_follows").select("external_game_id").eq("user_id", context.userId),
      context.supabase.from("game_alert_prefs").select("sport, competition, external_game_id").eq("user_id", context.userId),
    ]);
    const favorites = ((prefs?.favorite_teams ?? {}) as Record<string, string[]>);
    const favSports = Object.keys(favorites).filter((s) => isSportKey(s) && !isEventSport(s) && (favorites[s]?.length ?? 0) > 0);

    // Your fantasy players' teams, per sport (Dec 22, 2026: My games). A failed sport just adds nothing.
    const { myLiveFantasyAthletes } = await import("@/lib/live-fantasy.server");
    const short = (name: string) => { const parts = name.trim().split(/\s+/); return parts.length > 1 ? `${parts[0]![0]}. ${parts.slice(1).join(" ")}` : name; };
    const players: Record<string, Record<string, string[]>> = {};
    await Promise.all((["nfl", "nba", "nhl", "mlb", "ncaaf"] as const).map(async (sport) => {
      const map = await myLiveFantasyAthletes(context.userId, sport).catch(() => ({}) as Record<string, { name: string; team: string }>);
      for (const a of Object.values(map)) {
        if (!a.team) continue;
        const bySport = (players[sport] ??= {});
        (bySport[a.team] ??= []).push(short(a.name));
      }
    }));
    const playerSports = Object.keys(players);
    const gameSports = [...new Set([...favSports, ...playerSports])];
    const followed = (follows ?? []).map((f: { external_game_id: string | null }) => f.external_game_id).filter(Boolean) as string[];
    const alertIds = (alertRows ?? []).map((r: { external_game_id: string }) => r.external_game_id).filter(Boolean);

    const [favRows, followRows] = await Promise.all([
      gameSports.length
        ? db.from("sport_games").select("*").in("sport", gameSports).in("game_date", days).then((r: { data: unknown[] | null }) => r.data ?? [])
        : Promise.resolve([]),
      followed.length || alertIds.length
        ? db.from("sport_games").select("*").in("external_id", [...new Set([...followed, ...alertIds])].slice(0, 200)).in("game_date", days).then((r: { data: unknown[] | null }) => r.data ?? [])
        : Promise.resolve([]),
    ]);
    const games = myDayGames({
      today,
      favorites,
      followed: new Set([...followed, ...alertIds]),
      players,
      games: [...(favRows as Record<string, unknown>[]), ...(followRows as Record<string, unknown>[])].map((r) => toGame(r)),
    });

    // Events with alerts on: their stored detail (name, state, status line) from event_snapshots.
    const eventPrefs = ((alertRows ?? []) as Array<{ sport: string; competition: string; external_game_id: string }>).filter((r) => isEventSport(r.sport));
    const eventKeys = eventPrefs.map((r) => `detail:${r.sport}:${r.competition ?? ""}:${r.external_game_id}:`);
    const { data: snaps } = eventKeys.length
      ? await db.from("event_snapshots").select("key, payload").in("key", eventKeys)
      : { data: [] };
    const events = ((snaps ?? []) as Array<{ key: string; payload: Record<string, unknown> | null }>).flatMap((s) => {
      const p = s.payload;
      if (!p) return [];
      const [, sport, competition, id] = s.key.split(":");
      if (p["state"] === "post") return [];
      return [{
        sport: sport ?? "",
        competition: competition ?? "",
        id: id ?? "",
        name: String(p["name"] ?? ""),
        state: String(p["state"] ?? "pre"),
        statusLine: String(p["statusLine"] ?? p["detail"] ?? ""),
        countdownTo: typeof p["countdownTo"] === "string" ? (p["countdownTo"] as string) : "",
      }];
    });

    return { today, games, events, hasFavorites: favSports.length > 0, hasPlayers: playerSports.length > 0 };
  });

export const myDayQuery = queryOptions({
  queryKey: ["my-day"],
  queryFn: () => getMyDay(),
  staleTime: 15_000,
  refetchInterval: (q) => ((q.state.data?.games ?? []).some((g) => g.status === "in") ? 15_000 : 120_000),
  refetchIntervalInBackground: false,
});
