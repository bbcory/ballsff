import { createFileRoute } from "@tanstack/react-router";

/**
 * Backfill historical weekly stats and rebuild the usage grain our projection
 * engine learns from. Optional body: { seasons: number[], fromWeek, toWeek }.
 */
export const Route = createFileRoute("/api/public/hooks/backfill-history")({
  server: {
    handlers: {
      POST: async ({ request: raw }) => {
        const { guardPublicJob } = await import("@/lib/job-guard.server");
        const gate = await guardPublicJob(raw, "backfill-history");
        if (gate.denied) return gate.denied;
        // Season/week options only for callers with the job token.
        const request = gate.trusted ? raw : new Request(raw.url, { method: "POST", body: "{}" });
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
