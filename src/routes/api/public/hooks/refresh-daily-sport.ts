import { createFileRoute } from "@tanstack/react-router";

/**
 * Hockey / baseball fantasy feed: start times + box scores (and the player pool with ?players=1).
 * Skips entirely while no league plays that sport, so idle sports cost nothing. Public data only.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-daily-sport")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const q = new URL(request.url).searchParams;
        const jobName = ["nhl", "mlb", "ncaaf"].includes(q.get("sport") ?? "") ? `refresh-${q.get("sport")}-${q.get("players") === "1" ? "players" : "fantasy"}` : null;
        // The whole run is recorded (job_locks) so Health and the Agent HQ can see when it last ran.
        const { recorded } = await import("@/lib/job-guard.server");
        return recorded(jobName, 4 * 60_000, async () => {
        const url = new URL(request.url);
        const sport = url.searchParams.get("sport");
        if (sport !== "nhl" && sport !== "mlb" && sport !== "ncaaf") return new Response(JSON.stringify({ ok: false, error: "sport must be nhl, mlb or ncaaf" }), { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { count } = await supabaseAdmin.from("leagues").select("id", { count: "exact", head: true }).eq("sport", sport);
        if (!count) return new Response(JSON.stringify({ ok: true, skipped: "no leagues" }), { headers: { "Content-Type": "application/json" } });
        const players = url.searchParams.get("players") === "1";
        // No games around today (offseason/break): skip the live pass; the nightly player pool sync still runs.
        if (!players && sport !== "ncaaf" && (await (await import("@/lib/job-idle.server")).sportIdle(sport))) {
          return new Response(JSON.stringify({ ok: true, skipped: "no games" }), { headers: { "Content-Type": "application/json" } });
        }
        const { refreshDailySport } = await import("@/lib/hoops.server");
        const result = await refreshDailySport(sport, { players }).catch((e) => ({ error: String(e) }));
        return new Response(JSON.stringify({ ok: true, result }), { headers: { "Content-Type": "application/json" } });
        });
      },
    },
  },
});
