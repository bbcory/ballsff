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
        const secret = process.env["SESSION_SECRET"];
        const provided = request.headers.get("x-refresh-key");
        if (secret && provided !== secret) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncGames, anyGameLive } = await import("@/lib/nfl-live.server");
        const { syncWeekStats, syncWeekProjections } = await import("@/lib/sleeper.server");

        const body = (await request.json().catch(() => ({}))) as { week?: number; passes?: number };
        const state = await currentWeek();
        const week = body.week ?? state.week;
        const passes = Math.min(4, Math.max(1, body.passes ?? 4));

        const results: Array<Record<string, unknown>> = [];
        for (let i = 0; i < passes; i += 1) {
          const games = await syncGames(state.season, week, 0).catch((e: unknown) => ({
            skipped: true,
            error: e instanceof Error ? e.message : "failed",
          }));
          const live = await anyGameLive(state.season, week).catch(() => false);
          if (live || i === 0) {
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
