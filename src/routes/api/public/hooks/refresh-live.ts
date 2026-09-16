import { createFileRoute } from "@tanstack/react-router";

/**
 * Fantasy-side refresh: NFL game state, weekly stats and projections, plus
 * followed-game alerts. The multi-league Live Scores collector runs separately
 * in `refresh-scores` so a slow fantasy pass can never stall the scoreboard.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-live")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncGames, anyGameLive } = await import("@/lib/nfl-live.server");
        const { syncWeekStats, syncWeekProjections } = await import("@/lib/sleeper.server");
        const { syncLivePlays } = await import("@/lib/live-scores.server");
        const { dispatchGameAlerts } = await import("@/lib/live-alerts.server");

        const body = (await request.json().catch(() => ({}))) as { week?: number; passes?: number };
        const state = await currentWeek();
        const week = body.week ?? state.week;
        const passes = Math.min(4, Math.max(1, body.passes ?? 2));

        const results: Array<Record<string, unknown>> = [];
        for (let i = 0; i < passes; i += 1) {
          const games = await syncGames(state.season, week, 5_000).catch((e: unknown) => ({
            skipped: true,
            error: e instanceof Error ? e.message : "failed",
          }));
          const live = await anyGameLive(state.season, week).catch(() => false);
          if (live || i === 0) {
            await syncLivePlays(state.season, week).catch(() => null);
            await dispatchGameAlerts(state.season, week).catch(() => null);
            await Promise.all([
              syncWeekStats(state.season, week).catch(() => null),
              syncWeekProjections(state.season, week).catch(() => null),
            ]);
          }
          results.push({ pass: i + 1, games, live });
          if (!live) break;
          if (i < passes - 1) await new Promise((r) => setTimeout(r, 15_000));
        }

        return new Response(JSON.stringify({ ok: true, season: state.season, week, results }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
