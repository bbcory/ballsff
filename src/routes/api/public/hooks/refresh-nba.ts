import { createFileRoute } from "@tanstack/react-router";

/** Basketball fantasy feed: tip times + box scores (and the player pool with ?players=1). Public data only. */
export const Route = createFileRoute("/api/public/hooks/refresh-nba")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const jobName = new URL(request.url).searchParams.get("players") === "1" ? "refresh-nba-players" : "refresh-nba-fantasy";
        // The whole run is recorded (job_locks) so Health and the Agent HQ can see when it last ran.
        const { recorded } = await import("@/lib/job-guard.server");
        return recorded(jobName, 4 * 60_000, async () => {
        const url = new URL(request.url);
        const players = url.searchParams.get("players") === "1";
        // Linked ESPN leagues: mirror rosters + daily lineups on the same 5-minute pass.
        const espn = players ? null : await (await import("@/lib/espn-hoops-sync.server")).syncAllEspnHoops().catch((e) => ({ error: String(e) }));
        if (espn && Array.isArray(espn) && espn.length) console.log("espn hoops sync", JSON.stringify(espn));
        // ESPN fantasy intel and the full season schedule must exist even on days with no games live.
        if (!players) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { count } = await (supabaseAdmin as any).from("fantasy_players").select("id", { count: "exact", head: true }).eq("sport", "nba").not("intel_at", "is", null);
          if (count === 0) await (await import("@/lib/espn-hoops-intel.server")).syncHoopsIntel().catch((e) => console.error("hoops intel", String(e)));
        }
        if (!players && (await (await import("@/lib/job-idle.server")).sportIdle("nba"))) {
          return new Response(JSON.stringify({ ok: true, skipped: "no games" }), { headers: { "Content-Type": "application/json" } });
        }
        const { refreshNba } = await import("@/lib/hoops.server");
        const result = await refreshNba({ players }).catch((e) => ({ error: String(e) }));
        return new Response(JSON.stringify({ ok: true, result }), { headers: { "Content-Type": "application/json" } });
        });
      },
    },
  },
});
