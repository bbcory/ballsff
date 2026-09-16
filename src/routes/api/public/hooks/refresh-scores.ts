import { createFileRoute } from "@tanstack/react-router";

/**
 * Fast score collector for the Live Scores area. It only touches public
 * scoreboard data: every league is pulled in parallel, and play-by-play is
 * fetched only for games that are actually in progress. A cron hit each minute
 * runs several short internal passes so the board stays within ~12 seconds of
 * live, and the response reports what each pass actually wrote.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-scores")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { collectLiveSports } = await import("@/lib/sports-scores.server");
        const { SPORT_KEYS, easternDayKey } = await import("@/lib/sports-config");

        const body = (await request.json().catch(() => ({}))) as { passes?: number };
        const passes = Math.min(10, Math.max(1, body.passes ?? 8));
        // Yesterday covers late games still running past midnight ET, tomorrow
        // keeps the next slate's start times fresh.
        const dates = [easternDayKey(new Date(), -1), easternDayKey(), easternDayKey(new Date(), 1)];

        const started = Date.now();
        const results: Array<unknown> = [];
        for (let i = 0; i < passes; i += 1) {
          const pass = await collectLiveSports(dates, SPORT_KEYS).catch((err) => {
            console.error("[scores] pass failed", err);
            return null;
          });
          results.push(pass);
          const live = (pass ?? []).some((p) => p.live > 0);
          // Stop early when nothing is in progress, and never overrun the
          // caller's timeout window.
          if (!live || Date.now() - started > 42_000) break;
          if (i < passes - 1) await new Promise((r) => setTimeout(r, 5_000));
        }

        const { gradePredictions } = await import("@/lib/predictions.server");
        const graded = await gradePredictions(20).catch(() => ({ graded: 0 }));

        return new Response(JSON.stringify({ ok: true, dates, ms: Date.now() - started, graded, results }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
