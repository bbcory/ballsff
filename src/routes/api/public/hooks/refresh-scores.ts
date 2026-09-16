import { createFileRoute } from "@tanstack/react-router";

/**
 * Fast score collector for the Live Scores area. It only touches public
 * scoreboard data: every league is pulled in parallel, and play-by-play is
 * fetched only for games that are actually in progress. A cron hit each minute
 * runs several internal passes so the board stays within ~10 seconds of live.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-scores")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { collectLiveSports } = await import("@/lib/sports-scores.server");
        const { SPORT_KEYS } = await import("@/lib/sports-config");

        const easternDay = (offsetDays: number) => {
          const d = new Date(Date.now() + offsetDays * 86_400_000);
          return new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(d);
        };

        const body = (await request.json().catch(() => ({}))) as { passes?: number };
        const passes = Math.min(6, Math.max(1, body.passes ?? 5));
        // Yesterday covers late games that are still running past midnight ET,
        // tomorrow keeps the next slate's start times fresh.
        const dates = [easternDay(-1), easternDay(0), easternDay(1)];

        const results: Array<unknown> = [];
        for (let i = 0; i < passes; i += 1) {
          const pass = await collectLiveSports(dates, SPORT_KEYS).catch(() => null);
          results.push(pass);
          const live = (pass ?? []).some((p) => p.live > 0);
          if (!live) break;
          if (i < passes - 1) await new Promise((r) => setTimeout(r, 10_000));
        }

        const { gradePredictions } = await import("@/lib/predictions.server");
        const graded = await gradePredictions(20).catch(() => ({ graded: 0 }));

        return new Response(JSON.stringify({ ok: true, dates, graded, results }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
