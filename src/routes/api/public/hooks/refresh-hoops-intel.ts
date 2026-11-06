import { createFileRoute } from "@tanstack/react-router";

/**
 * ESPN fantasy basketball intel (every 2 hours): true eligible positions,
 * injury status, ownership, ESPN season projections, recent splits and
 * player-rater ranks for every fantasy-level player. Leased so runs never overlap.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-hoops-intel")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { syncHoopsIntel } = await import("@/lib/espn-hoops-intel.server");
        const r = await runJob("refresh-hoops-intel", 110_000, () => syncHoopsIntel());
        return Response.json(r.skipped ? { ok: true, skipped: "running" } : { ok: true, ...r.result, ms: r.ms });
      },
    },
  },
});
