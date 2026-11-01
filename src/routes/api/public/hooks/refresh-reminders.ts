import { createFileRoute } from "@tanstack/react-router";

/**
 * Slow fantasy maintenance: lineup problem nudges, expiring trade reminders,
 * and the weekly stats/projections refresh. Runs every 15 minutes — none of
 * this needs to be live-grade, and keeping it off the fast paths is what
 * protects them.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        const outcome = await runJob("refresh-reminders", 300_000, async () => {
          const { currentWeek } = await import("@/lib/lineup.server");
          const { syncWeekStats, syncWeekProjections } = await import("@/lib/sleeper.server");
          const { sweepLineupAlerts } = await import("@/lib/lineup-alerts.server");
          const { sweepTradeExpiry } = await import("@/lib/trade-alerts.server");

          const state = await currentWeek();
          const [stats, projections, lineups, tradesExpiring] = await Promise.all([
            syncWeekStats(state.season, state.week).catch(() => null),
            syncWeekProjections(state.season, state.week).catch(() => null),
            sweepLineupAlerts().catch(() => null),
            sweepTradeExpiry().catch(() => null),
          ]);
          const { refreshPublicLab } = await import("@/lib/public-lab.server");
          const publicLab = await refreshPublicLab().catch(() => null);
          return { season: state.season, week: state.week, stats, projections, lineups, tradesExpiring, publicLab };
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
