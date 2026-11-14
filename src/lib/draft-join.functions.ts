/**
 * Every league you're in, with its draft time and draft status — one call, so the app
 * can pull you into the right league's draft room whatever screen or league you're on.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { LeagueDraftInfo } from "./draft-join";

export const getMyLeagueDrafts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ leagues: LeagueDraftInfo[] }> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { draftBegunFor } = await import("./draft-schedule");
    const { data: mem } = await db.from("league_members").select("league_id").eq("user_id", context.userId).limit(200);
    const ids = [...new Set((mem ?? []).map((m) => m.league_id as string).filter(Boolean))];
    if (!ids.length) return { leagues: [] };
    const [{ data: leagues }, { data: settings }, { data: drafts }, { data: hoops }] = await Promise.all([
      db.from("leagues").select("id, name, sport").in("id", ids),
      db.from("league_settings").select("league_id, draft_json").in("league_id", ids),
      db.from("drafts").select("id, league_id, status, kind, started_at").in("league_id", ids),
      db.from("hoops_leagues").select("league_id, status, paused, draft_kind, season").in("league_id", ids),
    ]);
    const schedBy = new Map((settings ?? []).map((s) => [s.league_id as string, ((s.draft_json ?? {}) as { scheduled_at?: string | null }).scheduled_at ?? null]));
    const draftBy = new Map((drafts ?? []).map((d) => [d.league_id as string, d]));
    const hoopsBy = new Map((hoops ?? []).map((h) => [h.league_id as string, h as { league_id: string; status: string | null; paused: boolean | null; draft_kind: string | null; season: number | null }]));
    return {
      leagues: (leagues ?? []).map((l) => {
        const id = l.id as string;
        const h = hoopsBy.get(id);
        const d = draftBy.get(id);
        let status: string | null = null;
        let draftKey: string | null = null;
        if (h && (l.sport ?? "nfl") !== "nfl") {
          status = h.status === "drafting" ? (h.paused ? "paused" : "live") : null;
          draftKey = status ? `hoops:${h.draft_kind ?? "startup"}:${h.season ?? ""}` : null;
        } else if (d) {
          status = (d.status as string | null) ?? null;
          draftKey = `${d.id as string}:${(d.started_at as string | null) ?? ""}`;
          // An old finished draft from before the new draft time isn't this draft.
          const at = schedBy.get(id);
          if (status === "complete" && at && !draftBegunFor(d as { status?: string | null; kind?: string | null; started_at?: string | null }, at)) { status = null; draftKey = null; }
        }
        return { leagueId: id, name: (l.name as string | null) ?? "Your league", sport: (l.sport as string | null) ?? "nfl", scheduledAt: schedBy.get(id) ?? null, status, draftKey };
      }),
    };
  });

/** Any member at draft time: start the draft if it's set to start by itself and hasn't. */
export const nudgeScheduledDraftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: m } = await db.from("league_members").select("id").eq("league_id", data.leagueId).eq("user_id", context.userId).maybeSingle();
    if (!m) throw new Error("You're not in this league.");
    return (await import("./draft-schedule.server")).nudgeScheduledDraft(data.leagueId);
  });
