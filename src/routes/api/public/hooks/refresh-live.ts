import { createFileRoute } from "@tanstack/react-router";

/**
 * Background refresh of live NFL game state plus the week's stats and
 * projections. Runs a few passes ~15 seconds apart so a once-a-minute cron
 * keeps the scoreboard close to real time without any screen waiting on it.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-live")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // No private data is read or returned here; it only refreshes public
        // NFL scores. Each pull is throttled so it cannot be abused to hammer
        // the upstream feed.
        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncGames, anyGameLive } = await import("@/lib/nfl-live.server");
        const { syncWeekStats, syncWeekProjections } = await import("@/lib/sleeper.server");
        const { syncLivePlays } = await import("@/lib/live-scores.server");
        const { dispatchGameAlerts } = await import("@/lib/live-alerts.server");
        const { collectAllSports } = await import("@/lib/sports-scores.server");
        const { SPORT_KEYS } = await import("@/lib/sports-config");

        // Eastern calendar day, which is how the scoreboard groups a slate.
        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/New_York",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());

        const body = (await request.json().catch(() => ({}))) as { week?: number; passes?: number };
        const state = await currentWeek();
        const week = body.week ?? state.week;
        const passes = Math.min(4, Math.max(1, body.passes ?? 4));

        const results: Array<Record<string, unknown>> = [];
        for (let i = 0; i < passes; i += 1) {
          const games = await syncGames(state.season, week, 5_000).catch((e: unknown) => ({
            skipped: true,
            error: e instanceof Error ? e.message : "failed",
          }));
          const live = await anyGameLive(state.season, week).catch(() => false);
          if (live || i === 0) {
            // Play-by-play and followed-game alerts ride along with the score pull.
            await syncLivePlays(state.season, week).catch(() => null);
            await dispatchGameAlerts(state.season, week).catch(() => null);
            await Promise.all([
              syncWeekStats(state.season, week).catch(() => null),
              syncWeekProjections(state.season, week).catch(() => null),
            ]);
          }
          // Every league in the Live Scores area rides along with the same job.
          const scores = await collectAllSports(today, SPORT_KEYS).catch(() => null);
          results.push({ pass: i + 1, games, live, scores });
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
