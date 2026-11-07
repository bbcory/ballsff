import { createFileRoute } from "@tanstack/react-router";

/**
 * Completed-game settlement: predictions, live props, BB Score slates, Pick 5
 * totals, mini games, and live-achievement detection. Runs every 5 minutes,
 * staggered off the score collector, with hard item limits so each run is
 * short and resumes safely on the next one.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-grading")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        const outcome = await runJob("refresh-grading", 240_000, async () => {
          const { SPORT_KEYS, easternDayKey } = await import("@/lib/sports-config");
          const allDates = [easternDayKey(new Date(), -1), easternDayKey(), easternDayKey(new Date(), 1)];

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

          // BB Score v2 upgrade: a short slice per run until every stored grade is re-graded.
          const bbUpgrade = await import("@/lib/bb-upgrade.server").then((m) => m.runUpgradeBatch(15_000)).catch((error) => {
            console.error("[bb-upgrade] slice failed", error);
            return null;
          });

          // Player Cards level up from the BB Scores just stored; Moments drop once a night is final.
          // Both are applied once per card/game and once per sport-night, so frequent runs are safe.
          const cardsJob = await import("@/lib/cards.server");
          const cardXp = await cardsJob.awardCardXp(allDates).catch((error) => {
            console.error("[cards] xp failed", error);
            return {};
          });
          const cardDrops = await cardsJob.dropMoments(allDates.slice(0, 2)).catch((error) => {
            console.error("[cards] drops failed", error);
            return [];
          });

          // Live achievements; upserts are deduplicated so frequent runs are safe.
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

          return { graded, gradedLive, scoring, cardXp, cardDrops, moments, bbUpgrade: bbUpgrade ? { status: bbUpgrade.status, remaining: bbUpgrade.remaining } : null };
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
