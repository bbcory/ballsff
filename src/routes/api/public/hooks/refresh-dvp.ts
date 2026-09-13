import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled refresh of the defense-vs-position cache that powers matchup
 * grades. Pulls the latest weekly stat lines, then recomputes the table.
 * Optional body: { season, backfillSeason, fromWeek, toWeek }.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-dvp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncDvpWeek, rebuildDvp, backfillDvpSeason } = await import("@/lib/matchup-grade.server");

        const body = (await request.json().catch(() => ({}))) as {
          season?: number;
          backfillSeason?: number;
          fromWeek?: number;
          toWeek?: number;
        };
        const state = await currentWeek();
        const season = body.season ?? state.season;

        let backfilled = 0;
        if (body.backfillSeason) {
          const res = await backfillDvpSeason(body.backfillSeason, body.fromWeek ?? 1, body.toWeek ?? 18);
          backfilled = res.stored;
        }

        const stored = await syncDvpWeek(season, state.week).catch(() => 0);
        const { rebuilt } = await rebuildDvp(season);

        return new Response(JSON.stringify({ ok: true, season, week: state.week, stored, backfilled, rebuilt }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
