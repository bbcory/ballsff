import { createFileRoute } from "@tanstack/react-router";

/** Basketball fantasy feed: tip times + box scores (and the player pool with ?players=1). Public data only. */
export const Route = createFileRoute("/api/public/hooks/refresh-nba")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const url = new URL(request.url);
        const players = url.searchParams.get("players") === "1";
        // Linked ESPN leagues: mirror rosters + daily lineups on the same 5-minute pass.
        const espn = players ? null : await (await import("@/lib/espn-hoops-sync.server")).syncAllEspnHoops().catch((e) => ({ error: String(e) }));
        if (espn && Array.isArray(espn) && espn.length) console.log("espn hoops sync", JSON.stringify(espn));
        if (!players && (await (await import("@/lib/job-idle.server")).sportIdle("nba"))) {
          return new Response(JSON.stringify({ ok: true, skipped: "no games" }), { headers: { "Content-Type": "application/json" } });
        }
        const { refreshNba } = await import("@/lib/hoops.server");
        const result = await refreshNba({ players }).catch((e) => ({ error: String(e) }));
        return new Response(JSON.stringify({ ok: true, result }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
