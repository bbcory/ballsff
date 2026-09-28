import { createFileRoute } from "@tanstack/react-router";

/** Tuesday-morning rebuild of the weekly player rankings. Optional body: { season, week }. */
export const Route = createFileRoute("/api/public/hooks/weekly-rankings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { currentWeek } = await import("@/lib/lineup.server");
        const { buildWeeklyRankings } = await import("@/lib/weekly-rankings.server");
        const body = (await request.json().catch(() => ({}))) as { season?: number; week?: number };
        const state = await currentWeek();
        const season = body.season ?? state.season;
        const week = body.week ?? state.week;
        const out = await runJob("weekly-rankings", 5 * 60_000, () => buildWeeklyRankings(season, week));
        return new Response(JSON.stringify({ ok: true, season, week, ...out }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
