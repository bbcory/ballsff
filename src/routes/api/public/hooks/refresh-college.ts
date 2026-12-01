import { pagedQuery } from "@/lib/paged-read";
import { createFileRoute } from "@tanstack/react-router";

/**
 * College football fantasy stats: ingests box scores for started games lacking stats
 * (backfill) and re-pulls games from the last 36h (live/corrections). Bounded per call.
 * ?force=1 runs even when no college league exists (used for the initial backfill).
 */
export const Route = createFileRoute("/api/public/hooks/refresh-college")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const url = new URL(request.url);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (url.searchParams.get("force") !== "1") {
          const { count } = await supabaseAdmin.from("leagues").select("id", { count: "exact", head: true }).eq("sport", "ncaaf");
          if (!count) return Response.json({ ok: true, skipped: "no leagues" });
        }
        const now = Date.now();
        const { data: games, error } = await supabaseAdmin.from("weekly_fantasy_games")
          .select("game_id,kickoff").eq("sport", "ncaaf").lt("kickoff", new Date(now).toISOString())
          .order("kickoff", { ascending: false }).limit(1000);
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
        const { data: done } = await pagedQuery(supabaseAdmin.from("weekly_fantasy_stats").select("game_id").eq("sport", "ncaaf"), 20000);
        const have = new Set((done ?? []).map((d) => d.game_id));
        const recent = (games ?? []).filter((g) => g.kickoff && now - Date.parse(g.kickoff) < 36 * 3600e3);
        const missing = (games ?? []).filter((g) => !have.has(g.game_id) && !recent.includes(g));
        const limit = Math.min(40, Number(url.searchParams.get("limit")) || 20);
        const queue = [...recent, ...missing].slice(0, limit);
        const { refreshCollegeGameStats } = await import("@/lib/college-stats.server");
        let updated = 0, failed = 0;
        for (let i = 0; i < queue.length; i += 4) {
          await Promise.all(queue.slice(i, i + 4).map(async (g) => {
            try { updated += (await refreshCollegeGameStats(supabaseAdmin, g.game_id)).updated; } catch { failed++; }
          }));
        }
        return Response.json({ ok: true, processed: queue.length, updated, failed, remaining: Math.max(0, missing.length - queue.length) });
      },
    },
  },
});
