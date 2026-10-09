import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SPORT_KEYS, type SportKey } from "./sports-config";

/** Public Scores headlines, separate from NFL's player-alert pipeline. */
export const scoresNews = createServerFn({ method: "GET" })
  .inputValidator((input: { sport: SportKey; competition?: string }) =>
    z.object({ sport: z.enum(SPORT_KEYS as [SportKey, ...SportKey[]]), competition: z.string().max(80).optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { latestSportNews } = await import("./news.server");
    return { items: await latestSportNews(data.sport, 6, data.competition ?? "") };
  });

/** Latest breaking NFL headlines and injury notes (refreshes itself when stale). */
export const breakingNews = createServerFn({ method: "GET" })
  .inputValidator((input: { limit?: number; sport?: "nfl" | "nba" | "nhl" | "mlb" | "ncaaf" } | undefined) =>
    z.object({ limit: z.number().int().min(1).max(50).optional(), sport: z.enum(["nfl", "nba", "nhl", "mlb", "ncaaf"]).optional() }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    if (data.sport === "nhl" || data.sport === "mlb" || data.sport === "ncaaf") {
      const { latestSportNews } = await import("./news.server");
      return { items: await latestSportNews(data.sport, data.limit ?? 15), checkedAt: new Date().toISOString() };
    }
    if (data.sport === "nba") {
      const { latestNbaNews } = await import("./news.server");
      return { items: await latestNbaNews(data.limit ?? 15), checkedAt: new Date().toISOString() };
    }
    const { latestNews, lastSyncAt } = await import("./news.server");
    const items = await latestNews(data.limit ?? 15);
    return { items, checkedAt: await lastSyncAt() };
  });

/** Headlines mentioning one player, plus whether this user follows them. */
export const playerNewsFeed = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { playerId: string }) =>
    z.object({ playerId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { newsForPlayer } = await import("./news.server");
    const [items, { data: follow }] = await Promise.all([
      newsForPlayer(data.playerId),
      context.supabase
        .from("player_news_follows")
        .select("id")
        .eq("user_id", context.userId)
        .eq("player_id", data.playerId)
        .maybeSingle(),
    ]);
    return { items, following: Boolean(follow) };
  });

/** Turn alerts for one player on or off. */
export const togglePlayerNewsFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { playerId: string; follow: boolean }) =>
    z.object({ playerId: z.string().uuid(), follow: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.follow) {
      const { error } = await context.supabase
        .from("player_news_follows")
        .upsert({ user_id: context.userId, player_id: data.playerId }, { onConflict: "user_id,player_id" });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase
        .from("player_news_follows")
        .delete()
        .eq("user_id", context.userId)
        .eq("player_id", data.playerId);
      if (error) throw new Error(error.message);
    }
    return { following: data.follow };
  });
