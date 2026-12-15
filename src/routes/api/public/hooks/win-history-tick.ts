import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled reading of every head-to-head win chance. Called every ten minutes;
 * the sweep itself decides whether to keep the point (hourly while the week is
 * quiet, every ten minutes once games are on).
 */
export const Route = createFileRoute("/api/public/hooks/win-history-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        // The whole run is recorded (job_locks) so Health and the Agent HQ can see when it last ran.
        const { recorded } = await import("@/lib/job-guard.server");
        return recorded("win-history-tick", 8 * 60_000, async () => {
        const { sweepWinHistory } = await import("@/lib/win-history.server");
        const result = await sweepWinHistory().catch((err) => {
          console.error("[win-history] tick failed", err);
          return { leagues: 0, gapMinutes: 0, out: [], error: String(err) };
        });
        const { processLiveActivities } = await import("@/lib/live-activities.server");
        const liveActivities = await processLiveActivities(["fantasy"]).catch((err) => {
          console.error("[live-activity] fantasy refresh failed", err);
          return null;
        });
        return new Response(JSON.stringify({ ok: true, ...result, liveActivities }), {
          headers: { "Content-Type": "application/json" },
        });
        });
      },
    },
  },
});
