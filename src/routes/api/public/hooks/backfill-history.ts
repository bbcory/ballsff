import { createFileRoute } from "@tanstack/react-router";

/**
 * Backfill historical weekly stats and rebuild the usage grain our projection
 * engine learns from. Optional body: { seasons: number[], fromWeek, toWeek }.
 */
export const Route = createFileRoute("/api/public/hooks/backfill-history")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncWeekStats } = await import("@/lib/sleeper.server");
        const { buildUsageWeek } = await import("@/lib/usage.server");

        const body = (await request.json().catch(() => ({}))) as {
          seasons?: number[];
          fromWeek?: number;
          toWeek?: number;
          statsOnly?: boolean;
        };
        const state = await currentWeek();
        const seasons = body.seasons?.length ? body.seasons : [state.season - 2, state.season - 1, state.season];

        const results: Array<{ season: number; week: number; usage: number }> = [];
        for (const season of seasons) {
          const from = body.fromWeek ?? 1;
          const to = body.toWeek ?? (season === state.season ? Math.max(1, state.week) : 18);
          for (let week = from; week <= to; week += 1) {
            await syncWeekStats(season, week).catch(() => null);
            const usage = body.statsOnly ? 0 : await buildUsageWeek(season, week).catch(() => 0);
            results.push({ season, week, usage });
          }
        }

        return new Response(JSON.stringify({ ok: true, weeks: results.length, results }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
