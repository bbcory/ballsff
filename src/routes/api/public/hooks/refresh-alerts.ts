import { createFileRoute } from "@tanstack/react-router";

/**
 * Lock-screen live activities for followed games. Runs every 3 minutes,
 * staggered between the score collector and grading job.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        const outcome = await runJob("refresh-alerts", 120_000, async () => {
          const { SPORT_KEYS } = await import("@/lib/sports-config");
          const { isLiveActivitySport } = await import("@/lib/live-activity-contract");
          const { processLiveActivities } = await import("@/lib/live-activities.server");
          const { dispatchGameAlerts } = await import("@/lib/live-alerts.server");
          const liveActivities = await processLiveActivities(
            SPORT_KEYS.filter((sport): sport is Exclude<typeof sport, "ufc"> => sport !== "ufc").filter(isLiveActivitySport),
          ).catch((err) => {
            console.error("[live-activity] sports refresh failed", err);
            return null;
          });
          const gameAlerts = await dispatchGameAlerts().catch((err) => {
            console.error("[game-alerts] refresh failed", err);
            return null;
          });
          return { liveActivities, gameAlerts };
        });

        if (outcome.skipped) {
          return new Response(JSON.stringify({ ok: true, skipped: "already running" }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ ok: true, ...outcome.result, ms: outcome.ms }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
