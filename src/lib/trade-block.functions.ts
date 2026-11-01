import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import type { BlockStatus } from "./trade-block.server";

async function member(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role;
}

/** Everything the trade hub renders, in one call. */
export const tradeHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await member(data.leagueId, context.userId);
    const { getTradeHub } = await import("./trade-block.server");
    return getTradeHub(data.leagueId, context.userId, role);
  });

export const setBlockStatusFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { leagueId: string; teamId: string; playerId: string; status: BlockStatus | null; note?: string; asking?: string[] }) => d,
  )
  .handler(async ({ data, context }) => {
    const role = await member(data.leagueId, context.userId);
    const { setBlockStatus } = await import("./trade-block.server");
    return setBlockStatus({
      ...data,
      userId: context.userId,
      isCommish: role === "commissioner" || role === "co_commissioner",
    });
  });

export const setPickBlockFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { leagueId: string; teamId: string; pickId: string; status: BlockStatus | null; note?: string }) => d,
  )
  .handler(async ({ data, context }) => {
    const role = await member(data.leagueId, context.userId);
    const { setPickBlock } = await import("./trade-block.server");
    return setPickBlock({
      ...data,
      userId: context.userId,
      isCommish: role === "commissioner" || role === "co_commissioner",
    });
  });

export const toggleTargetFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; teamId: string; playerId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await member(data.leagueId, context.userId);
    const { toggleTarget } = await import("./trade-block.server");
    return toggleTarget({
      ...data,
      userId: context.userId,
      isCommish: role === "commissioner" || role === "co_commissioner",
    });
  });

export const saveWantsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { leagueId: string; teamId: string; positions: string[]; rounds: number[]; note: string }) => d,
  )
  .handler(async ({ data, context }) => {
    const role = await member(data.leagueId, context.userId);
    const { saveWants } = await import("./trade-block.server");
    return saveWants({
      ...data,
      userId: context.userId,
      isCommish: role === "commissioner" || role === "co_commissioner",
    });
  });

/** Packages from my roster that balance what I'm asking for. */
export const suggestPackagesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { leagueId: string; myTeamId: string; wantValue: number; excludeIds: string[] }) => d,
  )
  .handler(async ({ data, context }) => {
    await member(data.leagueId, context.userId);
    const { suggestPackages } = await import("./trade-block.server");
    return { options: await suggestPackages(data) };
  });
