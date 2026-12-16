import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertSiteAdmin(context: { supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> }; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

/** Injury desk: every tagged player and the admin's calls in force. Site admin only. */
export const getInjuryDesk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSiteAdmin(context as never);
    return (await import("./injury-calls.server")).injuryDesk();
  });

export const searchInjuryDesk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ q: z.string().trim().min(2).max(60) }).parse(input))
  .handler(async ({ context, data }) => {
    await assertSiteAdmin(context as never);
    return (await import("./injury-calls.server")).searchDeskPlayers(data.q);
  });

/** One player's tag and your call on him, for the admin row on the player card. */
export const getPlayerInjuryCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ playerId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    await assertSiteAdmin(context as never);
    return (await import("./injury-calls.server")).playerCall(data.playerId);
  });

/** Set a player's status yourself (final word this week), or `auto` to hand him back. */
export const setInjuryCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ playerId: z.string().uuid(), code: z.enum(["auto", "Active", "Questionable", "Doubtful", "Out"]) }).parse(input))
  .handler(async ({ context, data }) => {
    await assertSiteAdmin(context as never);
    const code = data.code === "auto" ? null : data.code === "Active" ? "" : data.code;
    return (await import("./injury-calls.server")).setInjuryCall(data.playerId, code);
  });
