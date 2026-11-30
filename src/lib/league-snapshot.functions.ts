import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  leagueId: z.string().uuid(),
  /** The person's own note, printed at the top ("rebuilding, need RBs"). */
  note: z.string().max(400).optional(),
});

/** The whole league as one block of text to paste into an AI chat. Any member of the league; nothing private in it. */
export const getLeagueSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin
      .from("league_members")
      .select("role")
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    return (await import("./league-snapshot.server")).leagueSnapshot(data.leagueId, context.userId, data.note?.trim() || null);
  });
