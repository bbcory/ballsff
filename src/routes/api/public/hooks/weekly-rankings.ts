import { createFileRoute } from "@tanstack/react-router";

/** Tuesday-morning rebuild of the weekly player rankings. Optional body: { season, week }. */
export const Route = createFileRoute("/api/public/hooks/weekly-rankings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { buildWeeklyRankings, upcomingNflWeek } = await import("@/lib/weekly-rankings.server");
        const body = (await request.json().catch(() => ({}))) as { season?: number; week?: number };
        const state = await upcomingNflWeek();
        const season = body.season ?? state.season;
        const week = body.week ?? state.week;
        // Refresh public advanced stats (EPA, shares) first so values use them.
        const { importNflAdvanced } = await import("@/lib/nfl-advanced.server");
        const advanced = await importNflAdvanced(season).catch((err) => ({ error: String(err) }));
        const out = await runJob("weekly-rankings", 5 * 60_000, () => buildWeeklyRankings(season, week));
        // Snapshot the admin board's Sleeper/engine ranks so movement arrows have a baseline.
        const { snapshotRankAssist } = await import("@/lib/rank-assist.server");
        await snapshotRankAssist().catch(() => null);
        // Sports where the admin turned on auto-follow get their master board rewritten.
        const { runEnabledAutoRanks } = await import("@/lib/auto-rank.server");
        const autoBoards = await runEnabledAutoRanks().catch((err) => ({ error: String(err) }));
        // Snapshot breakout calls for every sport so the Lab can grade them later.
        const { recordBreakoutCalls } = await import("@/lib/breakout.server");
        const breakouts = await recordBreakoutCalls().catch((err) => ({ error: String(err) }));
        // Save the Lab's Breakout / Buy low / Sell high boards so they're graded in later weeks.
        const { recordForecastCalls } = await import("@/lib/automation.server");
        const forecastCalls = await recordForecastCalls().catch((err) => ({ error: String(err) }));
        return new Response(JSON.stringify({ ok: true, season, week, ...out, autoBoards, advanced, breakouts, forecastCalls }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
