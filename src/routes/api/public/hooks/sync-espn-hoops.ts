import { createFileRoute } from "@tanstack/react-router";

/** Mirrors linked ESPN basketball leagues (rosters + daily lineups) into BB. */
export const Route = createFileRoute("/api/public/hooks/sync-espn-hoops")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { syncAllEspnHoops } = await import("@/lib/espn-hoops-sync.server");
        const result = await runJob("sync-espn-hoops", 240_000, () => syncAllEspnHoops());
        return new Response(JSON.stringify({ ok: true, result }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
