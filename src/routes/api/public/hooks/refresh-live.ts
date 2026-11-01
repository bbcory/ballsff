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

        // Between game windows, refresh every 15 minutes instead of every 2.
        {
          const idle = await import("@/lib/job-idle.server");
          const { currentWeek } = await import("@/lib/lineup.server");
          const st = await currentWeek().catch(() => null);
          if (st && !(await idle.nflWindowActive(st.season, st.week)) && (await idle.ranWithin("refresh-live", 14 * 60_000))) {
            return new Response(JSON.stringify({ ok: true, skipped: "no games on" }), { headers: { "Content-Type": "application/json" } });
          }
        }
        const outcome = await runJob("refresh-live", 60_000, async () => {
          const { currentWeek } = await import("@/lib/lineup.server");
          const { syncGames, anyGameLive } = await import("@/lib/nfl-live.server");
          const { syncLivePlays } = await import("@/lib/live-scores.server");

          const body = (await request.json().catch(() => ({}))) as { week?: number };
          const state = await currentWeek();
          const week = body.week ?? state.week;

          const games = await syncGames(state.season, week, 5_000).catch((e: unknown) => ({
            skipped: true,
            error: e instanceof Error ? e.message : "failed",
          }));
          const live = await anyGameLive(state.season, week).catch(() => false);
          let fantasy: unknown = null;
          if (live) {
            const { syncLiveFantasyStats } = await import("@/lib/fantasy-live.server");
            // Plays and fantasy points refresh side by side from the same feed.
            const [, f] = await Promise.all([
              syncLivePlays(state.season, week).catch(() => null),
              syncLiveFantasyStats(state.season, week).catch(() => null),
            ]);
            fantasy = f;
          }

          return { season: state.season, week, games, live, fantasy };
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
