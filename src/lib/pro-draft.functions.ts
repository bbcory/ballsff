import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isProDraftSport, type ProDraftSport } from "./pro-draft";

/** The real draft for a sport: picks, who's next, fantasy reads. Public, works signed out. */
export const getProDraftFn = createServerFn({ method: "GET" })
  .inputValidator((d: { sport?: string }) => ({ sport: (isProDraftSport(d?.sport) ? d.sport : "nfl") as ProDraftSport }))
  .handler(async ({ data }) => {
    const { getProDraft } = await import("./pro-draft.server");
    return getProDraft(data.sport);
  });

/** Which drafts are near, live or just finished (only in their draft weeks). Public. */
export const getDraftPulsesFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getDraftPulses } = await import("./pro-draft.server");
  return getDraftPulses();
});

/** A league's side of the draft: its rookie picks, teams and who has which player. Members only. */
export const getDraftLeagueContextFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    const { draftLeagueContext } = await import("./pro-draft.server");
    return draftLeagueContext(data.leagueId, context.userId);
  });
