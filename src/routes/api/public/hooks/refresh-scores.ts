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
        const passes = Math.min(30, Math.max(1, body.passes ?? 24));
        // Yesterday covers late games still running past midnight ET, tomorrow
        // keeps the next slate's start times fresh.
        const allDates = [easternDayKey(new Date(), -1), easternDayKey(), easternDayKey(new Date(), 1)];

        const started = Date.now();
        const results: Array<unknown> = [];
        let dates = allDates;
        let sports = SPORT_KEYS;
        for (let i = 0; i < passes; i += 1) {
          // Pass one covers everything; the rest only revisit the leagues and
          // days that actually have a game running, which is what keeps each
          // repeat cheap enough to run every couple of seconds.
          const pass = await collectLiveSports(dates, sports, i > 0).catch((err) => {
            console.error("[scores] pass failed", err);
            return null;
          });
          results.push(pass);
          const live = (pass ?? []).filter((p) => p.live > 0);
          // Stop early when nothing is in progress, and never overrun the
          // caller's timeout window.
          if (live.length === 0 || Date.now() - started > 46_000) break;
          sports = live.map((p) => p.sport);
          const liveDates = [...new Set(live.flatMap((p) => p.liveDates))];
          if (liveDates.length > 0) dates = liveDates;
          if (i < passes - 1) await new Promise((r) => setTimeout(r, 1_500));
        }

        const { gradePredictions } = await import("@/lib/predictions.server");
        const graded = await gradePredictions(20).catch(() => ({ graded: 0 }));
        const { gradeLiveProps } = await import("@/lib/live-props.server");
        const gradedLive = await gradeLiveProps(20).catch(() => ({ graded: 0 }));

        // BB Scores, Pick 5 totals and mini game results all follow the games.
        const { harvestSlate } = await import("@/lib/bb-score.server");
        const { scoreSlate } = await import("@/lib/daily-picks.server");
        const { gradeDay } = await import("@/lib/mini-games.server");
        const { hasBBScore } = await import("@/lib/bb-score");
        const scoring: Array<unknown> = [];
        for (const sport of SPORT_KEYS.filter(hasBBScore)) {
          for (const day of allDates) {
            const harvest = await harvestSlate(sport, day).catch(() => ({ games: 0, graded: 0 }));
            if (harvest.graded === 0) continue;
            await scoreSlate(sport, day).catch(() => null);
            await gradeDay(sport, day).catch(() => null);
            scoring.push({ sport, day, ...harvest });
          }
        }

        // Evaluate once after this request's play and box-score ingestion.
        // Upserts are deduplicated, so frequent live refreshes remain safe.
        const { detectSportMoments } = await import("@/lib/sports-moments.server");
        const moments = await Promise.all(
          SPORT_KEYS.map(async (sport) => ({
            sport,
            ...(await detectSportMoments(sport, allDates).catch((error) => {
              console.error(`[moments] ${sport} detection failed`, error);
              return { detected: 0 };
            })),
          })),
        );

        // Fantasy owners get one nudge per problem, per week, before kickoff.
        const { sweepLineupAlerts } = await import("@/lib/lineup-alerts.server");
        const lineups = await sweepLineupAlerts().catch(() => null);
        const { sweepTradeExpiry } = await import("@/lib/trade-alerts.server");
        const tradesExpiring = await sweepTradeExpiry().catch(() => null);
        const { processLiveActivities } = await import("@/lib/live-activities.server");
        const liveActivities = await processLiveActivities(sports.filter((sport) => sport !== "ufc")).catch((err) => {
          console.error("[live-activity] sports refresh failed", err);
          return null;
        });

        return new Response(
          JSON.stringify({ ok: true, dates, ms: Date.now() - started, graded, gradedLive, scoring, moments, lineups, tradesExpiring, liveActivities, results }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
