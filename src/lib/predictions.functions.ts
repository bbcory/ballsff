import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Pregame prediction endpoints. Reading is public; picking needs an account. */

function sportOf(input: { sport?: string }) {
  return (isSportKey(input.sport) ? input.sport : "nfl") as SportKey;
}

export const getPredictionMarkets = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { listMarkets } = await import("@/lib/predictions.server");
    const { markets, locked } = await listMarkets(data.sport, data.gameId);
    return { markets, locked };
  });

export const getMyPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data, context }) => {
    const { listMyPicks } = await import("@/lib/predictions.server");
    return { picks: await listMyPicks(context.userId, data.sport, data.gameId) };
  });

export const submitPrediction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      sport?: string;
      gameId: string;
      kind: "winner" | "spread" | "total" | "prop";
      propKey?: string;
      selection: string;
      line?: number | null;
      label?: string;
    }) => ({
      sport: sportOf(input ?? {}),
      gameId: String(input.gameId).slice(0, 40),
      kind: input.kind,
      propKey: String(input.propKey ?? "").slice(0, 80),
      selection: String(input.selection).slice(0, 20),
      line: input.line == null ? null : Number(input.line),
      label: String(input.label ?? "").slice(0, 120),
    }),
  )
  .handler(async ({ data, context }) => {
    const { savePrediction } = await import("@/lib/predictions.server");
    return savePrediction({
      userId: context.userId,
      sport: data.sport,
      externalGameId: data.gameId,
      kind: data.kind,
      propKey: data.propKey,
      selection: data.selection,
      line: data.line,
      label: data.label,
    });
  });

export const removePrediction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; gameId: string; kind: string; propKey?: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
    kind: String(input.kind).slice(0, 20),
    propKey: String(input.propKey ?? "").slice(0, 80),
  }))
  .handler(async ({ data, context }) => {
    const { clearPrediction } = await import("@/lib/predictions.server");
    return clearPrediction(context.userId, data.sport, data.gameId, data.kind, data.propKey);
  });

export const getMyAccuracy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getAccuracy } = await import("@/lib/predictions.server");
    return { rows: await getAccuracy(context.userId) };
  });

export const getMyPickHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string | undefined } | undefined) => ({
    sport: input?.sport && isSportKey(input.sport) ? (input.sport as SportKey) : null,
  }))
  .handler(async ({ data, context }) => {
    let picksQuery = context.supabase
      .from("game_predictions")
      .select("sport, external_game_id, game_date, kind, prop_key, selection, line, label, result, created_at")
      .eq("user_id", context.userId)
      .order("game_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300);
    if (data.sport) picksQuery = picksQuery.eq("sport", data.sport);
    const { data: picks, error: picksError } = await picksQuery;
    if (picksError) throw picksError;

    const gameIds = Array.from(new Set((picks ?? []).map((pick) => pick.external_game_id)));
    const { data: games, error: gamesError } = gameIds.length
      ? await context.supabase
          .from("sport_games")
          .select("sport, external_id, game_date, start_time, status, home_code, home_name, home_logo, home_score, away_code, away_name, away_logo, away_score")
          .in("external_id", gameIds)
      : { data: [], error: null };
    if (gamesError) throw gamesError;

    const gameByKey = new Map((games ?? []).map((game) => [`${game.sport}|${game.external_id}`, game]));
    const grouped = new Map<string, {
      sport: SportKey;
      gameId: string;
      gameDate: string;
      startTime: string | null;
      status: string;
      home: { code: string; name: string; logo: string; score: number };
      away: { code: string; name: string; logo: string; score: number };
      picks: Array<{ kind: string; label: string; selection: string; result: string }>;
    }>();

    for (const pick of picks ?? []) {
      const key = `${pick.sport}|${pick.external_game_id}`;
      const game = gameByKey.get(key);
      let group = grouped.get(key);
      if (!group) {
        group = {
          sport: pick.sport as SportKey,
          gameId: pick.external_game_id,
          gameDate: game?.game_date ?? pick.game_date,
          startTime: game?.start_time ?? null,
          status: game?.status ?? "",
          home: {
            code: game?.home_code ?? "Home",
            name: game?.home_name ?? "Home",
            logo: game?.home_logo ?? "",
            score: game?.home_score ?? 0,
          },
          away: {
            code: game?.away_code ?? "Away",
            name: game?.away_name ?? "Away",
            logo: game?.away_logo ?? "",
            score: game?.away_score ?? 0,
          },
          picks: [],
        };
        grouped.set(key, group);
      }
      group.picks.push({
        kind: pick.kind,
        label: pick.label || `${pick.kind} — ${pick.selection}`,
        selection: pick.selection,
        result: pick.result ?? "pending",
      });
    }

    return { games: Array.from(grouped.values()) };
  });

export const getPredictionLeaderboard = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string | undefined } | undefined) => ({
    sport: input?.sport && isSportKey(input.sport) ? (input.sport as SportKey) : null,
  }))
  .handler(async ({ data }) => {
    const { getLeaderboard } = await import("@/lib/predictions.server");
    return { rows: await getLeaderboard(data.sport) };
  });

/* ------------------------------------------------------------- live props */

export const getLiveProps = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { getLiveWindow, gradeLiveProps } = await import("@/lib/live-props.server");
    await gradeLiveProps(10).catch(() => null);
    return { window: await getLiveWindow(data.sport, data.gameId) };
  });

export const getMyLivePicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data, context }) => {
    const { listMyLivePicks } = await import("@/lib/live-props.server");
    return { picks: await listMyLivePicks(context.userId, data.sport, data.gameId) };
  });

export const submitLivePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; gameId: string; phaseKey: string; propKey: string; selection: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
    phaseKey: String(input.phaseKey).slice(0, 40),
    propKey: String(input.propKey).slice(0, 40),
    selection: String(input.selection).slice(0, 20),
  }))
  .handler(async ({ data, context }) => {
    const { saveLivePick } = await import("@/lib/live-props.server");
    return saveLivePick({
      userId: context.userId,
      sport: data.sport,
      externalGameId: data.gameId,
      phaseKey: data.phaseKey,
      propKey: data.propKey,
      selection: data.selection,
    });
  });
