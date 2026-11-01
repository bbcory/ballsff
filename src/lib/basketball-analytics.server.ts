import type { BasketballGame, BasketballHistory } from "./basketball-analytics";
import { getLabDaily } from "./lab-daily.server";

let cached: { at: number; data: BasketballHistory } | null = null;
let pending: Promise<BasketballHistory> | null = null;
export async function getBasketballHistory(): Promise<BasketballHistory> {
  if (cached && Date.now() - cached.at < 15 * 60_000) return cached.data;
  if (pending) return pending;
  pending = loadHistory();
  try { const data = await pending; cached = { at: Date.now(), data }; return data; }
  finally { pending = null; }
}
async function loadHistory(): Promise<BasketballHistory> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { currentSeason } = await import("./daily-feeds.server");
  const { easternDayKey } = await import("./sports-config");
  const pool = await getLabDaily("nba");
  // Only completed current-season box scores. A missing game never proves absence.
  const from = `${currentSeason("nba") - 1}-10-01`, through = easternDayKey();
  const games: Record<string, BasketballGame[]> = {};
  const ids = pool.players.map((p) => p.id);
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.from("fantasy_player_games").select("player_id,game_id,game_date,opp_code,stats")
        .eq("sport", "nba").eq("final", true).in("player_id", chunk).gte("game_date", from).lte("game_date", through)
        .order("game_date").order("game_id").order("player_id").range(offset, offset + 999);
      if (error) throw new Error("Basketball game history is temporarily unavailable.");
      for (const g of data ?? []) {
        const stats = Object.fromEntries(Object.entries(g.stats ?? {}).filter(([, n]) => typeof n === "number" && Number.isFinite(n))) as Record<string, number>;
        if (typeof stats["min"] !== "number" || stats["min"] <= 0) continue;
        (games[g.player_id] ??= []).push({ id: g.game_id, date: g.game_date, opponent: g.opp_code, stats });
      }
      if ((data?.length ?? 0) < 1000) break;
    }
  }
  return { from, through, games };
}