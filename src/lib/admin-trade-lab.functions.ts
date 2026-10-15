import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertOwner(userId: string, supabase: { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

export const getTradeLab = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const lab = await import("./admin-trade-lab.server");
    const board = await lab.buildLabBoard();
    const { buildHqExtras } = await import("./fantasy-hq.server");
    const [history, extras] = await Promise.all([
      lab.tradeHistory(board).catch(() => []),
      buildHqExtras(board, context.userId),
    ]);
    return { board, history, extras, updatedAt: new Date().toISOString() };
  });

export const getRankGaps = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await import("./admin-trade-lab.server")).rankGapReport();
  });

export const tradeLabQuery = queryOptions({ queryKey: ["admin", "trade-lab"], queryFn: () => getTradeLab(), staleTime: 5 * 60_000 });
export const rankGapsQuery = queryOptions({ queryKey: ["admin", "rank-gaps"], queryFn: () => getRankGaps(), staleTime: 5 * 60_000 });
