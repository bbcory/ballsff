import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import type { TradeGrade } from "./trade-value";

interface GradeInput {
  leagueId: string;
  teamAId: string;
  teamBId: string;
  sendA: string[];
  sendB: string[];
  picksA?: string[];
  picksB?: string[];
  marketWeight?: number;
  playoffWeighted?: boolean;
}

/**
 * Grade a trade with the league's own value engine.
 *
 * League value is rest-of-season points above replacement in this league's
 * exact scoring, ordered by the commissioner's rankings board. The public
 * market is rescaled onto the same points scale as a second opinion, and the
 * old standalone formula is carried along as a third column.
 */
export const gradeTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: GradeInput) => d)
  .handler(async ({ data, context }): Promise<TradeGrade> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: membership } = await supabaseAdmin
      .from("league_members")
      .select("role")
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!membership) throw new Error("You are not in this league.");

    const { computeTradeGrade } = await import("./trade-grade.server");
    return computeTradeGrade(data);
  });

/** Recent auto-generated trade alerts for this league's news feed. */
export const getTradeNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; limit?: number; mode?: "promoted" | "archive" | "all" }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: membership } = await supabaseAdmin
      .from("league_members")
      .select("role")
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!membership) throw new Error("You are not in this league.");

    const { listTradeNews } = await import("./trade-news.server");
    return { rows: await listTradeNews(data.leagueId, data.limit ?? 3, data.mode ?? "all") };
  });
