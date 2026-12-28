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
          const st0 = await currentWeek().catch(() => null);
          // After Week 18, follow the playoff week (playoff-league.server liveNflWeek).
          const st = st0 ? { ...st0, week: await (await import("@/lib/playoff-league.server")).liveNflWeek(st0).catch(() => st0.week) } : null;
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
          const { liveNflWeek } = await import("@/lib/playoff-league.server");
          const week = body.week ?? (await liveNflWeek(state).catch(() => state.week));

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
            fantasy = f && typeof f === "object" ? { ...(f as object), changed: undefined } : f;
            // Rebuild the shared fantasy copies showing players whose stats just changed.
            const changed = (f as { changed?: string[] } | null)?.changed;
            if (changed?.length) (await import("@/lib/fantasy-pulse.server")).afterScheduledPull(changed);
          }

          // No game on: make the copies this week doesn't have yet, a few a minute, so nobody's first open waits on one
          // (fantasy-prebuild.server.ts seedWeekCopies). After the reply, and never beside the live work.
          if (!live) {
            const [{ runInBackground }, { claimRefresh }] = await Promise.all([import("@/lib/background.server"), import("@/lib/shared-refresh.server")]);
            const seed = async () => {
              if (await claimRefresh("fantasy-seed-week", 50_000)) await (await import("@/lib/fantasy-prebuild.server")).seedWeekCopies({ budgetMs: 20_000 }).catch(() => null);
            };
            if (!runInBackground(seed)) void seed().catch(() => null);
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
