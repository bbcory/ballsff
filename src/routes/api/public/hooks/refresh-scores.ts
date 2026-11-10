import { createFileRoute } from "@tanstack/react-router";

/**
 * Fast score collector for the Live Scores area. One cron hit per minute runs
 * a single full pass; while games are actually in progress it takes a couple
 * of short live-only follow-ups so the board stays near-live. Everything slow
 * (grading, achievements, alerts, reminders) lives in separate staggered jobs
 * so it can never stall the scoreboard, and a lease prevents overlapping runs.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-scores")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        // Backup trigger for approved X posts (runs after the response, never slows scores).
        const kickX = async () => {
          const { kickXPublisher } = await import("@/lib/content-calendar.server");
          await kickXPublisher().catch((err) => console.error("[x] backup publish", err));
        };
        const { runInBackground } = await import("@/lib/background.server");
        const kickedInBackground = runInBackground(kickX);

        const outcome = await runJob("refresh-scores", 45_000, async () => {
          const { collectLiveSports } = await import("@/lib/sports-scores.server");
          const { SPORT_KEYS, easternDayKey, isEventSport } = await import("@/lib/sports-config");

          // Yesterday covers late games still running past midnight ET,
          // tomorrow keeps the next slate's start times fresh.
          const allDates = [easternDayKey(new Date(), -1), easternDayKey(), easternDayKey(new Date(), 1)];

          const started = Date.now();
          const results: Array<unknown> = [];
          let dates = allDates;
          // NASCAR, F1, golf and tennis are kept fresh by refresh-events.
          let sports: typeof SPORT_KEYS = SPORT_KEYS.filter((k) => !isEventSport(k));
          for (let i = 0; i < 4; i += 1) {
            const pass = await collectLiveSports(dates, sports, i > 0).catch((err) => {
              console.error("[scores] pass failed", err);
              return null;
            });
            results.push(pass);
            const live = (pass ?? []).filter((p) => p.live > 0);
            // Stop as soon as nothing is in progress, and never let a slow
            // provider push this request anywhere near its timeout.
            if (live.length === 0 || Date.now() - started > 18_000) break;
            sports = live.map((p) => p.sport);
            const liveDates = [...new Set(live.flatMap((p) => p.liveDates))];
            if (liveDates.length > 0) dates = liveDates;
            await new Promise((r) => setTimeout(r, 1_000));
          }

          // Live games outside the boards read above (other leagues, divisions, older days).
          const { sweepStaleLive } = await import("@/lib/sports-scores.server");
          const sweep = Date.now() - started < 25_000
            ? await sweepStaleLive().catch((err) => {
                console.error("[scores] stale sweep", err);
                return null;
              })
            : null;

          // Live Picks settle off the scores just written (free calls; pays BB Points only).
          const { settleLivePicks } = await import("@/lib/live-picks.server");
          const picks = await settleLivePicks().catch((err) => {
            console.error("[scores] live picks", err);
            return null;
          });

          return { dates, ms: Date.now() - started, results, sweep, picks };
        });

        // No background slot on this runtime: do the (cheap) X check now, after the scores.
        if (!kickedInBackground) await kickX();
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
