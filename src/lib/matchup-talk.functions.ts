import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const thread = z.object({ leagueId: z.string().uuid(), week: z.number().int().min(0).max(40), homeTeamId: z.string().uuid() });

async function season() {
  const { currentWeek } = await import("./lineup.server");
  return (await currentWeek()).season;
}

/** Trash talk for one head-to-head matchup; league members only (RLS). */
export const listMatchupTalk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof thread>) => thread.parse(d))
  .handler(async ({ data, context }) => {
    const s = await season();
    const { data: rows } = await context.supabase
      .from("matchup_messages")
      .select("id, user_id, body, created_at")
      .eq("league_id", data.leagueId).eq("season", s).eq("week", data.week).eq("home_team_id", data.homeTeamId)
      .order("created_at", { ascending: true })
      .limit(200);
    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const { data: profs } = ids.length
      ? await context.supabase.from("profiles").select("user_id, display_name").in("user_id", ids)
      : { data: [] as { user_id: string; display_name: string }[] };
    const name = new Map((profs ?? []).map((p) => [p.user_id, p.display_name]));
    return {
      me: context.userId,
      rows: (rows ?? []).map((r) => ({ ...r, name: name.get(r.user_id) ?? "Member" })),
    };
  });

export const postMatchupTalk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof thread> & { body: string }) => thread.extend({ body: z.string().trim().min(1).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await season();
    const { error } = await context.supabase.from("matchup_messages").insert({
      league_id: data.leagueId, season: s, week: data.week, home_team_id: data.homeTeamId, user_id: context.userId, body: data.body,
    });
    if (error) throw new Error("Only league members can post here.");
    return { ok: true };
  });

export const deleteMatchupTalk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("matchup_messages").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });
