import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled refresh of the defense-vs-position cache that powers matchup
 * grades. Pulls the latest weekly stat lines, then recomputes the table.
 * Optional body: { season, backfillSeason, fromWeek, toWeek }.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-dvp")({
  server: {
    handlers: {
      POST: async ({ request: raw }) => {
        const { guardPublicJob } = await import("@/lib/job-guard.server");
        const gate = await guardPublicJob(raw, "refresh-dvp");
        if (gate.denied) return gate.denied;
        // Backfill options only for callers with the job token.
        const request = gate.trusted ? raw : new Request(raw.url, { method: "POST", body: "{}" });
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

        const completedWeek = Math.max(0, state.week - 1);
        const stored = completedWeek > 0 ? await syncDvpWeek(season, completedWeek).catch(() => 0) : 0;
        const { rebuilt } = await rebuildDvp(season, state.week);

        return new Response(JSON.stringify({ ok: true, season, week: state.week, stored, backfilled, rebuilt }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
