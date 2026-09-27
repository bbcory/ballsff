import { createFileRoute } from "@tanstack/react-router";

/**
 * Fantasy-side refresh: NFL game state, live plays and followed-game alerts.
 * One short pass per run — no internal waiting loop. Weekly stats and
 * projections moved to the slower `refresh-reminders` job, and a lease
 * prevents overlapping runs.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-live")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        const outcome = await runJob("refresh-live", 60_000, async () => {
          const { currentWeek } = await import("@/lib/lineup.server");
          const { syncGames, anyGameLive } = await import("@/lib/nfl-live.server");
          const { syncLivePlays } = await import("@/lib/live-scores.server");
          const { dispatchGameAlerts } = await import("@/lib/live-alerts.server");

          const body = (await request.json().catch(() => ({}))) as { week?: number };
          const state = await currentWeek();
          const week = body.week ?? state.week;

          const games = await syncGames(state.season, week, 5_000).catch((e: unknown) => ({
            skipped: true,
            error: e instanceof Error ? e.message : "failed",
          }));
          const live = await anyGameLive(state.season, week).catch(() => false);
          if (live) {
            await syncLivePlays(state.season, week).catch(() => null);
            await dispatchGameAlerts(state.season, week).catch(() => null);
          }

          return { season: state.season, week, games, live };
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
